/**
 * Settings → Extensions (workspace) and Super Admin → Extensions (master backend).
 * The master backend decides what exists and on which plan; a workspace activates and configures it.
 */
import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import type { DB } from '../db/client.js';
import { mcpTokens, users, workspaceExtensions } from '../db/schema.js';
import { planAtLeast, type Plan } from '../domain/rules.js';
import { config } from '../lib/config.js';
import { decrypt, encrypt, mask, randomToken, sha256 } from '../lib/crypto.js';
import { assertPerm, fail, type AuthedContext } from '../lib/orpc.js';
import { catalog, catalogItem, deleteCustomItem, planAllows, saveCatalogItem, type CatalogItem, type ExtensionKind, type SettingField } from '../extensions/catalog.js';
import { checkUrl, listRemoteTools, type RemoteTool } from '../extensions/mcpClient.js';
import { logWorkspace as log } from './effects.js';

type Row = typeof workspaceExtensions.$inferSelect;

function secretsOf(row?: Row): Record<string, string> {
  if (!row?.secretsEncrypted) return {};
  try { return JSON.parse(decrypt(row.secretsEncrypted)) as Record<string, string>; } catch { return {}; }
}

function view(item: CatalogItem, row: Row | undefined, plan: Plan) {
  const locked = !planAtLeast(plan, item.minPlan);
  const secrets = secretsOf(row);
  const fields = (item.config.fields as SettingField[] | undefined) ?? [];
  const safeConfig = item.kind === 'skill' ? { triggers: item.config.triggers, instructions: item.config.instructions } : item.kind === 'mcp_server'
    ? { url: item.config.url, auth: item.config.auth, tokenLabel: item.config.tokenLabel, docsUrl: item.config.docsUrl, urlEditable: item.config.urlEditable } : { ownerOnly: item.config.ownerOnly };
  const settings = row ? { ...row.settings } : {};
  delete (settings as Record<string, unknown>).cursor; delete (settings as Record<string, unknown>).lastWeek;
  return {
    key: item.key, kind: item.kind, name: item.name, description: item.description, minPlan: item.minPlan, locked, custom: item.custom, fields, config: safeConfig,
    active: !!row?.enabled, status: row?.status ?? null, lastError: row?.lastError ?? null, usageCount: row?.usageCount ?? 0, lastUsedAt: row?.lastUsedAt ?? null, activatedAt: row?.createdAt ?? null,
    settings, secrets: Object.fromEntries(Object.entries(secrets).map(([k, v]) => [k, mask(v)])),
    tools: item.kind === 'mcp_server' && row ? ((row.settings.tools as RemoteTool[] | undefined) ?? []).map((t) => ({ name: t.name, description: t.description, readOnly: t.readOnly })) : undefined,
  };
}

export async function listExtensions(ctx: AuthedContext) {
  assertPerm(ctx, 'extensions.manage');
  const [items, rows] = await Promise.all([catalog(ctx.db), ctx.db.select().from(workspaceExtensions).where(eq(workspaceExtensions.tenantId, ctx.tenantId))]);
  const available = items.filter((i) => i.available);
  const views = available.map((i) => view(i, rows.find((r) => r.key === i.key), ctx.plan));
  const camploMcp = views.find((v) => v.kind === 'camplo_mcp');
  return {
    items: views,
    summary: { active: views.filter((v) => v.active).length, calls: views.reduce((n, v) => n + (v.active ? v.usageCount : 0), 0), errors: views.filter((v) => v.active && v.status === 'error').length },
    camploMcp: camploMcp ? { endpoint: `${config.appUrl}/api/mcp`, tokens: await listTokens(ctx) } : null,
  };
}

async function getRow(ctx: AuthedContext, key: string) {
  const [r] = await ctx.db.select().from(workspaceExtensions).where(and(eq(workspaceExtensions.tenantId, ctx.tenantId), eq(workspaceExtensions.key, key)));
  return r;
}

async function usable(ctx: AuthedContext, key: string): Promise<CatalogItem> {
  const item = await catalogItem(ctx.db, key);
  if (!item || !item.available) throw fail.notFound('That extension is not available.');
  if (!planAllows(ctx.plan, item)) throw fail.forbidden(`${item.name} is available on the ${item.minPlan[0].toUpperCase() + item.minPlan.slice(1)} plan and above.`, 'plan_required');
  if (item.config.ownerOnly && ctx.role !== 'owner') throw fail.forbidden(`Only the workspace owner can switch on ${item.name}.`, 'owner_only');
  return item;
}

function cleanSettings(item: CatalogItem, input: Record<string, unknown>, prev: Record<string, unknown>, ctxMembers: string[]) {
  const out: Record<string, unknown> = { ...prev };
  for (const f of (item.config.fields as SettingField[] | undefined) ?? []) {
    if (f.type === 'secret') continue;
    const v = input[f.key];
    if (v === undefined) { if (out[f.key] === undefined && f.default !== undefined) out[f.key] = f.default; continue; }
    if (f.type === 'number') { const n = Number(v); if (!Number.isFinite(n)) throw fail.bad(`${f.label} must be a number.`); out[f.key] = n; }
    else if (f.type === 'members') { const ids = (Array.isArray(v) ? v : []).filter((x): x is string => typeof x === 'string' && ctxMembers.includes(x)); out[f.key] = ids; }
    else if (f.type === 'select') { if (f.options && !f.options.includes(String(v))) throw fail.bad(`Choose a valid ${f.label}.`); out[f.key] = String(v); }
    else out[f.key] = String(v).trim().slice(0, 500);
    if (f.required && (out[f.key] === '' || (Array.isArray(out[f.key]) && !(out[f.key] as unknown[]).length))) throw fail.bad(`${f.label} is required.`);
  }
  return out;
}

/** Activate or update an extension. MCP servers are tested on save; their read-only tools are cached. */
export async function saveExtension(ctx: AuthedContext, key: string, input: { enabled?: boolean; settings?: Record<string, unknown>; token?: string | null }) {
  assertPerm(ctx, 'extensions.manage');
  const item = await usable(ctx, key);
  const prev = await getRow(ctx, key);
  const members = (await ctx.db.select({ id: users.id }).from(users).where(and(eq(users.tenantId, ctx.tenantId), isNull(users.removedAt)))).map((m) => m.id);
  let settings = cleanSettings(item, input.settings ?? {}, prev?.settings ?? {}, members);
  const secrets = secretsOf(prev);
  if (input.token !== undefined) { if (input.token) secrets.token = input.token.trim(); else delete secrets.token; }
  let status = 'ok', lastError: string | null = null;
  if (item.kind === 'mcp_server') {
    const url = String(item.config.urlEditable ? (input.settings?.url ?? prev?.settings.url ?? '') : item.config.url);
    try { checkUrl(url); } catch (e) { throw fail.bad((e as Error).message); }
    if (item.config.auth === 'bearer' && !secrets.token) throw fail.bad(`${item.config.tokenLabel ?? 'A token'} is required.`);
    settings = { ...settings, url };
    try {
      const tools = await listRemoteTools(url, secrets.token ?? null);
      settings.tools = tools;
      if (!tools.some((t) => t.readOnly)) { status = 'error'; lastError = 'Connected, but this server offers no read-only tools Camplo can use.'; }
    } catch (e) { status = 'error'; lastError = (e as Error).message.slice(0, 300); }
  }
  const values = {
    tenantId: ctx.tenantId, key, kind: item.kind, enabled: input.enabled ?? prev?.enabled ?? true, settings,
    secretsEncrypted: Object.keys(secrets).length ? encrypt(JSON.stringify(secrets), 'integration') : null, status, lastError, activatedBy: prev?.activatedBy ?? ctx.user.id,
  };
  await ctx.db.insert(workspaceExtensions).values(values).onConflictDoUpdate({ target: [workspaceExtensions.tenantId, workspaceExtensions.key], set: values });
  await log(ctx.db, ctx.tenantId, ctx.user.id, `${prev ? 'Updated' : 'Switched on'} extension: ${item.name}`);
  return view(item, await getRow(ctx, key), ctx.plan);
}

export async function removeExtension(ctx: AuthedContext, key: string) {
  assertPerm(ctx, 'extensions.manage');
  const item = await catalogItem(ctx.db, key);
  if (item?.config.ownerOnly && ctx.role !== 'owner') throw fail.forbidden(`Only the workspace owner can switch off ${item.name}.`, 'owner_only');
  const r = await ctx.db.delete(workspaceExtensions).where(and(eq(workspaceExtensions.tenantId, ctx.tenantId), eq(workspaceExtensions.key, key))).returning();
  if (!r.length) throw fail.notFound('That extension is not active.');
  await log(ctx.db, ctx.tenantId, ctx.user.id, `Switched off extension: ${item?.name ?? key}`);
  return { ok: true };
}

// ---------------------------------------------------------------- Camplo MCP server tokens

export async function listTokens(ctx: AuthedContext) {
  const rows = await ctx.db.select({ t: mcpTokens, by: users.name }).from(mcpTokens).leftJoin(users, eq(users.id, mcpTokens.createdBy))
    .where(and(eq(mcpTokens.tenantId, ctx.tenantId), isNull(mcpTokens.revokedAt))).orderBy(desc(mcpTokens.createdAt));
  return rows.map((r) => ({ id: r.t.id, name: r.t.name, prefix: r.t.prefix, createdBy: r.by, createdAt: r.t.createdAt, lastUsedAt: r.t.lastUsedAt }));
}

export async function createToken(ctx: AuthedContext, name: string) {
  assertPerm(ctx, 'extensions.manage');
  await usable(ctx, 'camplo_mcp');
  const [{ n }] = await ctx.db.select({ n: sql<number>`count(*)::int` }).from(mcpTokens).where(and(eq(mcpTokens.tenantId, ctx.tenantId), isNull(mcpTokens.revokedAt)));
  if (Number(n) >= 20) throw fail.conflict('Revoke an old token first (20 at most).');
  const token = `cmcp_${randomToken()}`;
  const [row] = await ctx.db.insert(mcpTokens).values({ tenantId: ctx.tenantId, createdBy: ctx.user.id, name: name.trim().slice(0, 100) || 'MCP client', tokenHash: sha256(token), prefix: token.slice(0, 12) }).returning();
  await log(ctx.db, ctx.tenantId, ctx.user.id, `Created MCP token "${row.name}"`);
  return { id: row.id, name: row.name, prefix: row.prefix, token, endpoint: `${config.appUrl}/api/mcp` };
}

export async function revokeToken(ctx: AuthedContext, id: string) {
  assertPerm(ctx, 'extensions.manage');
  const r = await ctx.db.update(mcpTokens).set({ revokedAt: new Date() }).where(and(eq(mcpTokens.tenantId, ctx.tenantId), eq(mcpTokens.id, id), isNull(mcpTokens.revokedAt))).returning();
  if (!r.length) throw fail.notFound('Token not found.');
  await log(ctx.db, ctx.tenantId, ctx.user.id, `Revoked MCP token "${r[0].name}"`);
  return { ok: true };
}

// ---------------------------------------------------------------- master backend

export async function adminCatalog(db: DB) {
  const [items, counts] = await Promise.all([
    catalog(db),
    db.select({ key: workspaceExtensions.key, n: sql<number>`count(*)::int`, calls: sql<number>`coalesce(sum(${workspaceExtensions.usageCount}), 0)::int` }).from(workspaceExtensions).where(eq(workspaceExtensions.enabled, true)).groupBy(workspaceExtensions.key),
  ]);
  return items.map((i) => ({ ...i, workspaces: Number(counts.find((c) => c.key === i.key)?.n ?? 0), calls: Number(counts.find((c) => c.key === i.key)?.calls ?? 0) }));
}

const KEY = /^[a-z][a-z0-9_]{2,60}$/;
export async function adminSaveItem(db: DB, input: { key: string; kind: ExtensionKind; name: string; description: string; available: boolean; minPlan: Plan; config?: Record<string, unknown> }) {
  if (!KEY.test(input.key)) throw fail.bad('Key must be lower-case letters, numbers and underscores.');
  const existing = await catalogItem(db, input.key);
  if (!existing && (input.kind === 'camplo_mcp' || input.kind === 'plugin')) throw fail.bad('Plugins and the Camplo MCP server are built in; you can only change their availability and plan.');
  const cfg = { ...(existing?.config ?? {}), ...(input.config ?? {}) };
  if ((existing?.kind ?? input.kind) === 'skill') {
    if (!String(cfg.instructions ?? '').trim()) throw fail.bad('A skill needs instructions.');
    cfg.triggers = (Array.isArray(cfg.triggers) ? cfg.triggers : String(cfg.triggers ?? '').split(',')).map((t) => String(t).trim().toLowerCase()).filter(Boolean).slice(0, 20);
    if (!(cfg.triggers as string[]).length) throw fail.bad('Add at least one trigger phrase.');
  }
  if ((existing?.kind ?? input.kind) === 'mcp_server' && !cfg.urlEditable) {
    try { checkUrl(String(cfg.url ?? '')); } catch (e) { throw fail.bad((e as Error).message); }
  }
  return saveCatalogItem(db, { ...input, kind: existing?.kind ?? input.kind, config: cfg });
}

export async function adminDeleteItem(db: DB, key: string) {
  if (!(await deleteCustomItem(db, key))) throw fail.bad('Built-in extensions cannot be deleted — make them unavailable instead.');
  await db.delete(workspaceExtensions).where(eq(workspaceExtensions.key, key));
  return { ok: true };
}
