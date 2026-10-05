/**
 * Calling other platforms' MCP servers on a workspace's behalf (Streamable HTTP).
 *
 * Safety rules, enforced here rather than in the prompt:
 *   - https only, never private-network hosts (no SSRF into Camplo's infrastructure)
 *   - only tools that read data are ever offered to the assistant or called (readOnlyHint, or a read-style
 *     name without destructiveHint); anything that could write is filtered out
 *   - every call has a timeout and its output is truncated and treated as untrusted data
 */
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

export interface RemoteTool { name: string; description: string; inputSchema: Record<string, unknown>; readOnly: boolean }

const PRIVATE = /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.|\[?::1\]?|\[?f[cd][0-9a-f]{2}:)/i;
const READ_NAME = /^(get|list|search|find|read|fetch|query|describe|lookup|retrieve|show|view|count)[_-]/i;

export function checkUrl(raw: string): URL {
  let u: URL;
  try { u = new URL(raw); } catch { throw new Error('Enter a valid https URL.'); }
  const testLocal = process.env.NODE_ENV === 'test' && /^(127\.0\.0\.1|localhost)$/.test(u.hostname);
  if (!testLocal) {
    if (u.protocol !== 'https:') throw new Error('MCP servers must use https.');
    if (PRIVATE.test(u.hostname)) throw new Error('Private network addresses are not allowed.');
  }
  return u;
}

async function withClient<T>(url: string, token: string | null, fn: (c: Client) => Promise<T>): Promise<T> {
  const transport = new StreamableHTTPClientTransport(checkUrl(url), { requestInit: { headers: token ? { Authorization: `Bearer ${token}` } : {} } });
  const client = new Client({ name: 'camplo', version: '1.0.0' });
  const timeout = new Promise<never>((_, rej) => setTimeout(() => rej(new Error('The MCP server did not answer within 10 seconds.')), 10_000));
  try {
    await Promise.race([client.connect(transport), timeout]);
    return await Promise.race([fn(client), timeout]);
  } finally {
    await client.close().catch(() => undefined);
  }
}

export async function listRemoteTools(url: string, token: string | null): Promise<RemoteTool[]> {
  return withClient(url, token, async (c) => {
    const r = await c.listTools();
    return r.tools.map((t) => {
      const ann = (t.annotations ?? {}) as { readOnlyHint?: boolean; destructiveHint?: boolean };
      const readOnly = ann.readOnlyHint === true || (READ_NAME.test(t.name) && ann.destructiveHint !== true);
      return { name: t.name, description: (t.description ?? '').slice(0, 400), inputSchema: (t.inputSchema ?? {}) as Record<string, unknown>, readOnly };
    });
  });
}

export async function callRemoteTool(url: string, token: string | null, name: string, args: Record<string, unknown>): Promise<string> {
  return withClient(url, token, async (c) => {
    const tools = await c.listTools();
    const t = tools.tools.find((x) => x.name === name);
    const ann = (t?.annotations ?? {}) as { readOnlyHint?: boolean; destructiveHint?: boolean };
    if (!t || !(ann.readOnlyHint === true || (READ_NAME.test(name) && ann.destructiveHint !== true))) throw new Error(`Tool "${name}" is not a read-only tool.`);
    const r = await c.callTool({ name, arguments: args });
    const parts = (r.content as Array<{ type: string; text?: string }> | undefined) ?? [];
    return parts.map((p) => (p.type === 'text' ? p.text ?? '' : `[${p.type}]`)).join('\n').slice(0, 6000);
  });
}
