/**
 * Extensions: master-backend catalog control, plan gating, Camplo's own MCP server (spoken to with the
 * official MCP client), connecting another MCP server, skills reaching the assistant, and plugins on intake.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.AUTO_ACTIVATE = 'true';
  process.env.APP_URL = 'http://localhost:4173';
  process.env.SUPER_ADMIN_EMAIL = 'root@camplo.test';
  process.env.SUPER_ADMIN_PASSWORD = 'correct horse battery';
  process.env.ADMIN_TOTP_SECRET = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';
});
import request from 'supertest';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createHmac } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import type { Express } from 'express';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { createApp } from '../server/app.js';
import { getDatabase, type DB } from '../server/db/client.js';
import * as s from '../server/db/schema.js';
import { DEMO_EMAIL, DEMO_PASSWORD } from '../server/db/seed.js';
import { totp } from '../server/services/admin.js';
import { normalizePhone } from '../server/extensions/plugins.js';

let app: Express;
let db: DB;
let owner: request.Agent;
let server: Server;
let base: string;
let admin: string;
let tenantId: string;
const asAdmin = (r: request.Test) => r.set('Authorization', `Bearer ${admin}`);

beforeAll(async () => {
  db = (await getDatabase()).db;
  app = createApp();
  server = app.listen(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  owner = request.agent(app);
  expect((await owner.post('/api/auth/login').send({ email: DEMO_EMAIL, password: DEMO_PASSWORD })).status).toBe(200);
  tenantId = (await db.select().from(s.tenants).where(eq(s.tenants.ownerEmail, DEMO_EMAIL)))[0].id;
  admin = (await request(app).post('/api/admin/api/login').send({ email: 'root@camplo.test', password: 'correct horse battery', code: totp(process.env.ADMIN_TOTP_SECRET!) })).body.token;
});
afterAll(() => { server.close(); });

const mcpClient = async (token: string) => {
  const c = new Client({ name: 'test', version: '1.0.0' });
  await c.connect(new StreamableHTTPClientTransport(new URL(`${base}/api/mcp`), { requestInit: { headers: { Authorization: `Bearer ${token}` } } }));
  return c;
};

describe('workspace extensions dashboard', () => {
  it('lists all four kinds; teammates need the extensions permission', async () => {
    const r = await owner.get('/api/extensions');
    expect(r.status).toBe(200);
    const kinds = new Set(r.body.items.map((i: { kind: string }) => i.kind));
    expect([...kinds].sort()).toEqual(['camplo_mcp', 'mcp_server', 'plugin', 'skill']);
    const [adminUser] = await db.select().from(s.users).where(and(eq(s.users.tenantId, tenantId), eq(s.users.role, 'admin')));
    const a = request.agent(app);
    await a.post('/api/auth/login').send({ email: adminUser.email, password: DEMO_PASSWORD });
    expect((await a.get('/api/extensions')).status).toBe(403);
  });

  it('plans gate what a workspace can switch on', async () => {
    const email = `ext-${Date.now()}@example.com`;
    await request(app).post('/api/auth/signup').send({ name: 'Sam', email, password: 'longenough1', workspaceName: 'Starter Co', plan: 'starter' });
    const st = request.agent(app);
    await st.post('/api/auth/login').send({ email, password: 'longenough1' });
    const list = (await st.get('/api/extensions')).body.items;
    expect(list.find((i: { key: string }) => i.key === 'camplo_mcp').locked).toBe(true);
    const denied = await st.patch('/api/extensions/camplo_mcp').send({});
    expect(denied.status).toBe(403);
    expect(denied.body.reason).toBe('plan_required');
    expect((await st.patch('/api/extensions/plugin_duplicate_guard').send({ settings: { windowDays: 14 } })).status).toBe(200);
  });
});

describe('Camplo MCP server', () => {
  let token: string;
  it('serves read-only tools to an MCP client with a workspace token', async () => {
    expect((await owner.patch('/api/extensions/camplo_mcp').send({})).status).toBe(200);
    const t = await owner.post('/api/extensions/mcp-tokens').send({ name: 'Claude Desktop' });
    expect(t.status, JSON.stringify(t.body)).toBe(200);
    token = t.body.token;
    expect(token).toMatch(/^cmcp_/);
    const c = await mcpClient(token);
    const tools = (await c.listTools()).tools;
    expect(tools.map((x) => x.name)).toEqual(expect.arrayContaining(['list_campaigns', 'list_overdue_leads', 'sla_status', 'priority_flags', 'morning_brief', 'team_patterns']));
    expect(tools.every((x) => x.annotations?.readOnlyHint === true)).toBe(true);
    const res = await c.callTool({ name: 'get_campaign', arguments: { campaign: 'black friday' } });
    const body = JSON.parse((res.content as Array<{ text: string }>)[0].text);
    expect(body.metrics).toBeTruthy();
    await c.close();
    const listed = (await owner.get('/api/extensions')).body;
    expect(listed.camploMcp.tokens[0].prefix).toBe(token.slice(0, 12));
    expect(listed.items.find((i: { key: string }) => i.key === 'camplo_mcp').usageCount).toBeGreaterThan(0);
  });

  it('refuses bad, revoked and switched-off tokens', async () => {
    const init = { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'x', version: '1' } } };
    expect((await request(app).post('/api/mcp').set('Authorization', 'Bearer cmcp_nope').set('Accept', 'application/json, text/event-stream').send(init)).status).toBe(401);
    await owner.patch('/api/extensions/camplo_mcp').send({ enabled: false });
    expect((await request(app).post('/api/mcp').set('Authorization', `Bearer ${token}`).set('Accept', 'application/json, text/event-stream').send(init)).status).toBe(403);
    await owner.patch('/api/extensions/camplo_mcp').send({ enabled: true });
    const id = (await owner.get('/api/extensions')).body.camploMcp.tokens[0].id;
    expect((await owner.delete(`/api/extensions/mcp-tokens/${id}`)).status).toBe(200);
    expect((await request(app).post('/api/mcp').set('Authorization', `Bearer ${token}`).set('Accept', 'application/json, text/event-stream').send(init)).status).toBe(401);
  });
});

describe('other platforms\' MCP servers', () => {
  it('connects a custom server, caches its read-only tools and reports errors', async () => {
    const t = (await owner.post('/api/extensions/mcp-tokens').send({ name: 'loopback' })).body.token;
    const r = await owner.patch('/api/extensions/mcp_custom').send({ settings: { url: `${base}/api/mcp` }, token: t });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(r.body.status).toBe('ok');
    expect(r.body.tools.some((x: { name: string; readOnly: boolean }) => x.name === 'list_campaigns' && x.readOnly)).toBe(true);
    expect(r.body.secrets.token).not.toContain(t.slice(12));
    const bad = await owner.patch('/api/extensions/mcp_custom').send({ settings: { url: `${base}/api/mcp` }, token: 'cmcp_wrong' });
    expect(bad.body.status).toBe('error');
    expect((await owner.patch('/api/extensions/mcp_custom').send({ settings: { url: 'http://10.0.0.5/mcp' } })).status).toBe(400);
  });
});

describe('skills', () => {
  it('a matching skill is used for the answer and named in its sources', async () => {
    expect((await owner.patch('/api/extensions/skill_cpl_diagnostician').send({})).status).toBe(200);
    const r = await owner.post('/api/chat/message').send({ content: 'Why is the cost per lead so high on Lekki?' });
    expect(r.body.sources).toContain('skill: CPL diagnostician');
  });

  it('the master backend can add a custom skill or withdraw one', async () => {
    const add = await asAdmin(request(app).patch('/api/admin/api/extensions/skill_objection_handler').send({ kind: 'skill', name: 'Objection handler', description: 'Answers price objections.', available: true, minPlan: 'growth', config: { instructions: 'Answer price objections with value, not discounts.', triggers: 'objection, too expensive' } }));
    expect(add.status, JSON.stringify(add.body)).toBe(200);
    expect((await owner.get('/api/extensions')).body.items.some((i: { key: string }) => i.key === 'skill_objection_handler')).toBe(true);
    await asAdmin(request(app).patch('/api/admin/api/extensions/skill_cpl_diagnostician').send({ kind: 'skill', name: 'CPL diagnostician', description: '', available: false, minPlan: 'growth' }));
    expect((await owner.get('/api/extensions')).body.items.some((i: { key: string }) => i.key === 'skill_cpl_diagnostician')).toBe(false);
    const r = await owner.post('/api/chat/message').send({ content: 'Why is the cost per lead so high on Lekki?' });
    expect(r.body.sources).not.toContain('skill: CPL diagnostician');
    expect((await asAdmin(request(app).delete('/api/admin/api/extensions/camplo_mcp'))).status).toBe(400);
    const cat = (await asAdmin(request(app).get('/api/admin/api/extensions'))).body;
    expect(cat.find((c: { key: string }) => c.key === 'camplo_mcp').workspaces).toBeGreaterThan(0);
  });
});

describe('plugins', () => {
  it('normalises phones', () => {
    expect(normalizePhone('0803 123 4567', '+234')).toBe('+2348031234567');
    expect(normalizePhone('+44 20 7946 0958', '+234')).toBe('+442079460958');
    expect(normalizePhone('2348031234567', '+234')).toBe('+2348031234567');
  });

  it('tidy phones, flag duplicates and assign round-robin on intake; round-robin is owner-only', async () => {
    const members = (await owner.get('/api/team/members?limit=100')).body.data.filter((m: { role: string }) => m.role !== 'owner').map((m: { id: string }) => m.id);
    await owner.patch('/api/extensions/plugin_phone_normalizer').send({ settings: { defaultCountryCode: '+234' } });
    await owner.patch('/api/extensions/plugin_duplicate_guard').send({ settings: { windowDays: 30 } });
    expect((await owner.patch('/api/extensions/plugin_round_robin').send({ settings: { memberIds: members.slice(0, 2) } })).status).toBe(200);
    const hook = (await owner.post('/api/webhooks/inbound').send({ sourceLabel: 'Plugin test' })).body;
    const send = async (body: object) => {
      const raw = JSON.stringify(body);
      const sig = createHmac('sha256', hook.secret).update(raw).digest('hex');
      const r = await request(app).post(new URL(hook.url).pathname).set('content-type', 'application/json').set('X-Camplo-Signature', `sha256=${sig}`).send(raw);
      expect(r.status, JSON.stringify(r.body)).toBe(201);
      return r.body.lead_id as string;
    };
    const a = await send({ name: 'Plugin Person', email: 'plugin.person@example.com', phone: '0803 555 0101' });
    const b = await send({ name: 'Plugin Person again', email: 'Plugin.Person@example.com' });
    const [la] = await db.select().from(s.leads).where(eq(s.leads.id, a));
    const [lb] = await db.select().from(s.leads).where(eq(s.leads.id, b));
    expect(la.phone).toBe('+2348035550101');
    expect(la.assigneeId).toBe(members[0]);
    expect(lb.assigneeId).toBe(members[1]);
    const events = await db.select().from(s.leadLifecycleEvents).where(eq(s.leadLifecycleEvents.leadId, b));
    expect(events.some((e) => /Possible duplicate of Plugin Person/.test(e.event))).toBe(true);

    const [adminUser] = await db.select().from(s.users).where(and(eq(s.users.tenantId, tenantId), eq(s.users.role, 'admin')));
    await owner.patch(`/api/team/members/${adminUser.id}/permissions`).send({ permissions: { 'extensions.manage': true } });
    const ad = request.agent(app);
    await ad.post('/api/auth/login').send({ email: adminUser.email, password: DEMO_PASSWORD });
    expect((await ad.get('/api/extensions')).status).toBe(200);
    const denied = await ad.delete('/api/extensions/plugin_round_robin');
    expect(denied.status).toBe(403);
    expect(denied.body.reason).toBe('owner_only');
  });
});
