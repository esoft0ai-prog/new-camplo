/**
 * How extensions reach the assistant:
 *   - skills: enabled skills whose triggers match the question add their instructions to the system prompt
 *   - MCP servers: when a workspace has connected other platforms' MCP servers, the workspace's own model picks
 *     at most two read-only tool calls that would help; results enter the context as untrusted data
 */
import { and, eq, sql } from 'drizzle-orm';
import type { DB } from '../db/client.js';
import { tenants, workspaceExtensions } from '../db/schema.js';
import type { Plan } from '../domain/rules.js';
import { decrypt } from '../lib/crypto.js';
import { complete, parseJson } from '../ai/router.js';
import { catalog, planAllows, type CatalogItem } from './catalog.js';
import { callRemoteTool, type RemoteTool } from './mcpClient.js';

export interface SkillUse { key: string; name: string; instructions: string }
export interface ToolResult { server: string; tool: string; result: string }

async function enabled(db: DB, tenantId: string, kind: string) {
  const [t] = await db.select({ plan: tenants.plan }).from(tenants).where(eq(tenants.id, tenantId));
  if (!t) return [];
  const rows = await db.select().from(workspaceExtensions).where(and(eq(workspaceExtensions.tenantId, tenantId), eq(workspaceExtensions.kind, kind), eq(workspaceExtensions.enabled, true)));
  if (!rows.length) return [];
  const cat = await catalog(db);
  return rows.map((r) => ({ row: r, item: cat.find((c) => c.key === r.key) })).filter((x): x is { row: typeof x.row; item: CatalogItem } => !!x.item && planAllows(t.plan as Plan, x.item));
}

async function bump(db: DB, id: string) {
  await db.update(workspaceExtensions).set({ usageCount: sql`${workspaceExtensions.usageCount} + 1`, lastUsedAt: new Date() }).where(eq(workspaceExtensions.id, id));
}

/** Skills whose triggers appear in the question (at most two, most specific first). */
export async function skillsFor(db: DB, tenantId: string, question: string): Promise<SkillUse[]> {
  const q = question.toLowerCase();
  const scored = (await enabled(db, tenantId, 'skill')).map(({ row, item }) => {
    const triggers = (Array.isArray(item.config.triggers) ? item.config.triggers : []).filter((x): x is string => typeof x === 'string');
    const hit = triggers.filter((t) => q.includes(t.toLowerCase()));
    return { row, item, score: hit.reduce((n, t) => n + t.length, 0) };
  }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 2);
  for (const s of scored) await bump(db, s.row.id);
  return scored.map((s) => ({ key: s.item.key, name: s.item.name, instructions: String(s.item.config.instructions ?? '').slice(0, 2000) }));
}

/** Let the workspace's model choose up to two read-only MCP tool calls, run them, return the results. */
export async function mcpToolResults(db: DB, tenantId: string, plan: Plan, question: string): Promise<ToolResult[]> {
  const servers = (await enabled(db, tenantId, 'mcp_server')).filter(({ row }) => row.status === 'ok');
  const menu: Array<{ server: string; key: string; url: string; token: string | null; tools: RemoteTool[]; id: string }> = [];
  for (const { row, item } of servers) {
    const tools = ((row.settings.tools as RemoteTool[] | undefined) ?? []).filter((t) => t.readOnly).slice(0, 25);
    const url = String(row.settings.url || item.config.url || '');
    if (!tools.length || !url) continue;
    let token: string | null = null;
    try { token = row.secretsEncrypted ? (JSON.parse(decrypt(row.secretsEncrypted)) as { token?: string }).token ?? null : null; } catch { token = null; }
    menu.push({ server: item.name, key: item.key, url, token, tools, id: row.id });
  }
  if (!menu.length) return [];
  const res = await complete(db, {
    tenantId, plan, workload: 'quick', taskType: 'worker', json: true, maxTokens: 400,
    system: 'You decide whether outside tools would help answer a campaign-operations question. Only pick a tool when the question clearly needs data from that platform. Return JSON only: {"calls":[{"server":"<server key>","tool":"<tool name>","args":{...}}]} with at most 2 calls, or {"calls":[]}.',
    messages: [{ role: 'user', content: `QUESTION: ${question.slice(0, 1500)}\n\nTOOLS:\n${JSON.stringify(menu.map((m) => ({ server: m.key, name: m.server, tools: m.tools.map((t) => ({ name: t.name, description: t.description, input: t.inputSchema })) }))).slice(0, 12000)}` }],
  });
  const calls = (parseJson<{ calls?: Array<{ server?: string; tool?: string; args?: Record<string, unknown> }> }>(res.completion?.text ?? '')?.calls ?? []).slice(0, 2);
  const out: ToolResult[] = [];
  for (const c of calls) {
    const m = menu.find((x) => x.key === c.server);
    if (!m || !c.tool || !m.tools.some((t) => t.name === c.tool)) continue;
    try {
      out.push({ server: m.server, tool: c.tool, result: await callRemoteTool(m.url, m.token, c.tool, c.args ?? {}) });
      await bump(db, m.id);
    } catch (e) {
      out.push({ server: m.server, tool: c.tool, result: `Tool failed: ${(e as Error).message}` });
    }
  }
  return out;
}
