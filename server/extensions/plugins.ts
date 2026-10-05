/**
 * Plugins — built-in modules a workspace switches on in Settings → Extensions. Unlike webhooks and the API,
 * plugins run inside Camplo on its own events:
 *
 *   lead.received  phone tidy-up → duplicate guard → round-robin assignment (in that order)
 *   weekly         weekly digest email (Monday mornings, from the sweep)
 *
 * A failing plugin never blocks lead intake: errors are recorded on the plugin and in error monitoring.
 */
import { and, desc, eq, gte, isNull, ne, or, sql } from 'drizzle-orm';
import type { DB } from '../db/client.js';
import { leadAssignmentHistory, leadLifecycleEvents, leads, tenants, users, workspaceExtensions } from '../db/schema.js';
type Tenant = typeof tenants.$inferSelect;
import type { Plan } from '../domain/rules.js';
import { sendMail } from '../lib/mailer.js';
import { captureError } from '../lib/monitor.js';
import { catalog, planAllows } from './catalog.js';

type Lead = typeof leads.$inferSelect;
type Ext = typeof workspaceExtensions.$inferSelect;

async function activePlugins(db: DB, tenant: Tenant): Promise<Ext[]> {
  const rows = await db.select().from(workspaceExtensions).where(and(eq(workspaceExtensions.tenantId, tenant.id), eq(workspaceExtensions.kind, 'plugin'), eq(workspaceExtensions.enabled, true)));
  if (!rows.length) return [];
  const cat = await catalog(db);
  return rows.filter((r) => { const item = cat.find((c) => c.key === r.key); return item && planAllows(tenant.plan as Plan, item); });
}

async function used(db: DB, ext: Ext, error?: string) {
  await db.update(workspaceExtensions).set(error
    ? { status: 'error', lastError: error.slice(0, 500) }
    : { usageCount: sql`${workspaceExtensions.usageCount} + 1`, lastUsedAt: new Date(), status: 'ok', lastError: null }).where(eq(workspaceExtensions.id, ext.id));
}

/** +234 803 123 4567 · 0803… → +234803… · 803… → +234803… */
export function normalizePhone(raw: string, defaultCode: string): string | null {
  const cc = '+' + defaultCode.replace(/\D/g, '');
  let d = raw.replace(/[^\d+]/g, '');
  if (!d) return null;
  if (d.startsWith('00')) d = '+' + d.slice(2);
  if (d.startsWith('+')) return d.length >= 8 ? d : null;
  if (d.startsWith('0')) d = d.slice(1);
  if (cc.length > 1 && d.startsWith(cc.slice(1)) && d.length > 10) return '+' + d;
  return d.length >= 6 ? cc + d : null;
}

const PLUGINS: Record<string, (db: DB, tenant: Tenant, lead: Lead, ext: Ext) => Promise<Partial<Lead> | void>> = {
  async plugin_phone_normalizer(db, _t, lead, ext) {
    if (!lead.phone) return;
    const next = normalizePhone(lead.phone, String(ext.settings.defaultCountryCode ?? '+234'));
    if (!next || next === lead.phone) return;
    await db.update(leads).set({ phone: next }).where(eq(leads.id, lead.id));
    return { phone: next };
  },
  async plugin_duplicate_guard(db, tenant, lead, ext) {
    const days = Math.max(1, Math.min(365, Number(ext.settings.windowDays ?? 30)));
    const keys = [lead.email ? sql`lower(${leads.email}) = ${lead.email.toLowerCase()}` : null, lead.phone ? eq(leads.phone, lead.phone) : null].filter(Boolean);
    if (!keys.length) return;
    const [dup] = await db.select({ id: leads.id, name: leads.fullName, receivedAt: leads.receivedAt }).from(leads)
      .where(and(eq(leads.tenantId, tenant.id), ne(leads.id, lead.id), gte(leads.receivedAt, new Date(Date.now() - days * 86_400_000)), or(...(keys as NonNullable<(typeof keys)[number]>[]))))
      .orderBy(desc(leads.receivedAt)).limit(1);
    if (!dup) return;
    await db.insert(leadLifecycleEvents).values({ tenantId: tenant.id, leadId: lead.id, event: `Possible duplicate of ${dup.name} (received ${dup.receivedAt.toISOString().slice(0, 10)})`, source: 'plugin:duplicate guard', eventTimestamp: new Date() });
  },
  async plugin_round_robin(db, tenant, lead, ext) {
    if (lead.assigneeId) return;
    const ids = (Array.isArray(ext.settings.memberIds) ? ext.settings.memberIds : []).filter((x): x is string => typeof x === 'string');
    if (!ids.length) return;
    const members = await db.select({ id: users.id, name: users.name }).from(users).where(and(eq(users.tenantId, tenant.id), isNull(users.removedAt)));
    const pool = ids.filter((id) => members.some((m) => m.id === id));
    if (!pool.length) return;
    const cursor = Number(ext.settings.cursor ?? 0) % pool.length;
    const to = pool[cursor];
    const [owner] = await db.select({ id: users.id }).from(users).where(and(eq(users.tenantId, tenant.id), eq(users.role, 'owner')));
    const now = new Date();
    await db.update(leads).set({ assigneeId: to, assignmentPath: 'B', assignedAt: now }).where(and(eq(leads.id, lead.id), isNull(leads.assigneeId)));
    await db.insert(leadAssignmentHistory).values({ tenantId: tenant.id, leadId: lead.id, fromAssigneeId: null, toAssigneeId: to, path: 'B', actionedBy: owner?.id ?? to, actionedAt: now });
    const name = members.find((m) => m.id === to)?.name ?? 'teammate';
    await db.insert(leadLifecycleEvents).values({ tenantId: tenant.id, leadId: lead.id, event: `Assigned to ${name} (round-robin)`, source: 'plugin:round-robin', eventTimestamp: now });
    await db.update(workspaceExtensions).set({ settings: { ...ext.settings, cursor: (cursor + 1) % pool.length } }).where(eq(workspaceExtensions.id, ext.id));
    const { notify } = await import('../services/effects.js');
    await notify(db, tenant.id, { userId: to, kind: 'assignment', description: `${lead.fullName} was assigned to you (round-robin)`, link: `/leads/${lead.id}` });
    return { assigneeId: to };
  },
};
const ORDER = ['plugin_phone_normalizer', 'plugin_duplicate_guard', 'plugin_round_robin'];

/** Run lead.received plugins. Returns the lead as the plugins left it. */
export async function runLeadPlugins(db: DB, tenant: Tenant, lead: Lead): Promise<Lead> {
  let current = lead;
  let active: Ext[];
  try { active = await activePlugins(db, tenant); } catch { return lead; }
  for (const key of ORDER) {
    const ext = active.find((a) => a.key === key);
    if (!ext) continue;
    try {
      const patch = await PLUGINS[key](db, tenant, current, ext);
      if (patch) current = { ...current, ...patch };
      await used(db, ext);
    } catch (e) {
      await used(db, ext, (e as Error).message);
      void captureError(e, { source: 'job', route: `plugin:${key}`, tenantId: tenant.id });
    }
  }
  return current;
}

/** Monday 07:00 UTC onward, once per ISO week per workspace. */
export async function runWeeklyDigests(db: DB, now = new Date()): Promise<number> {
  if (now.getUTCDay() !== 1 || now.getUTCHours() < 7) return 0;
  const week = `${now.getUTCFullYear()}-${Math.ceil((((+now - Date.UTC(now.getUTCFullYear(), 0, 1)) / 86_400_000) + new Date(Date.UTC(now.getUTCFullYear(), 0, 1)).getUTCDay() + 1) / 7)}`;
  const rows = await db.select({ e: workspaceExtensions, t: tenants }).from(workspaceExtensions).innerJoin(tenants, eq(tenants.id, workspaceExtensions.tenantId))
    .where(and(eq(workspaceExtensions.key, 'plugin_weekly_digest'), eq(workspaceExtensions.enabled, true), eq(tenants.status, 'active')));
  let sent = 0;
  for (const { e, t } of rows) {
    if (e.settings.lastWeek === week) continue;
    try {
      const n = await sendDigest(db, t, String(e.settings.recipients ?? 'owner'));
      await db.update(workspaceExtensions).set({ settings: { ...e.settings, lastWeek: week }, usageCount: e.usageCount + 1, lastUsedAt: new Date(), status: 'ok', lastError: null }).where(eq(workspaceExtensions.id, e.id));
      sent += n;
    } catch (err) {
      await used(db, e, (err as Error).message);
    }
  }
  return sent;
}

export async function sendDigest(db: DB, t: Tenant, recipients: string): Promise<number> {
  const { workspaceSnapshot } = await import('../ai/tools.js');
  const { briefingFacts } = await import('../services/briefing.js');
  const snap = await workspaceSnapshot(db, t.id);
  const facts = briefingFacts(snap);
  const week = new Date(Date.now() - 7 * 86_400_000);
  const [s] = await db.select({ n: sql<number>`count(*)`, r: sql<number>`count(*) filter (where ${leads.status} = 'responded')` }).from(leads).where(and(eq(leads.tenantId, t.id), gte(leads.receivedAt, week)));
  const lines = [
    `Last 7 days: ${Number(s.n)} leads, ${Number(s.r)} responded.`,
    `Right now: ${facts.overdue} overdue across ${facts.campaigns} campaigns.`,
    ...facts.urgency.map((u) => `• ${u}`), ...facts.anomalies.map((a) => `• ${a}`),
  ];
  const to = await db.select({ email: users.email }).from(users).where(and(eq(users.tenantId, t.id), isNull(users.removedAt), recipients === 'team' ? undefined : eq(users.role, 'owner')));
  for (const u of to) await sendMail({ to: u.email, subject: `Your Camplo week — ${t.businessName}`, text: lines.join('\n') + '\n\nOpen Camplo to act on anything above.' });
  return to.length;
}
