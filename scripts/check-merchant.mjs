// CI only. The caller starts the CH4T image against a disposable local PostgreSQL database.
// Both origins are fixed loopback addresses. Never follow an OAuth redirect over the network.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { setTimeout as wait } from 'node:timers/promises';

const app = 'http://127.0.0.1:3106';
const provider = 'http://127.0.0.1:3107';
const webhookAuth = process.env.CLOVER_WEBHOOK_AUTH;
assert.ok(webhookAuth && process.env.CH4T_TEST_DATABASE_URL);
assert.equal(new URL(process.env.CH4T_TEST_DATABASE_URL).hostname, '127.0.0.1');
const mid = 'QA' + randomBytes(6).toString('hex').toUpperCase();
const merchantPath = '/v3/merchants/' + mid;
const phone = '+15145550101';
const customer = {
  id: 'CUSTOMER001',
  firstName: 'Fixture',
  phoneNumbers: { elements: [{ phoneNumber: phone }] },
};
const token = randomBytes(24).toString('hex');
let directory = [customer];
const orders = [
  {
    id: 'ORDER001',
    createdTime: Date.now() - 10000,
    total: 600,
    state: 'locked',
    customers: { elements: [{ id: customer.id }] },
    lineItems: { elements: [{ name: 'Fixture item' }] },
  },
];
const providerServer = createServer((req, res) => {
  const path = new URL(req.url, provider).pathname;
  const send = (body, status = 200) => {
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(body));
  };
  if (path === '/oauth/v2/token' && req.method === 'POST') {
    return send({ access_token: token, access_token_expiration: Math.floor(Date.now() / 1000) + 3600 });
  }
  if (req.method !== 'GET' || req.headers.authorization !== 'Bearer ' + token) return send({}, 401);
  if (path === merchantPath) return send({ id: mid, name: 'CH4T QA' });
  if (path.endsWith('/merchants/' + mid + '/billing_info'))
    return send({ status: 'ACTIVE', appSubscription: { name: 'Premium' } });
  if (path === merchantPath + '/employees/OWNER0001')
    return send({ id: 'OWNER0001', name: 'Owner', isOwner: true });
  if (path === merchantPath + '/employees/EMPLOYEE01')
    return send({ id: 'EMPLOYEE01', name: 'Staff', role: 'EMPLOYEE' });
  if (path === merchantPath + '/customers') return directory ? send({ elements: directory }) : send({}, 503);
  if (path === merchantPath + '/orders') return send({ elements: orders });
  const detail = orders.find((o) => path === merchantPath + '/orders/' + o.id);
  return detail ? send(detail) : send({}, 404);
});
function local(path, init) {
  return fetch(app + path, { ...init, redirect: 'manual', signal: AbortSignal.timeout(6000) });
}
async function login(employee) {
  const start = await local('/api/clover/connect/start');
  assert.equal(start.status, 307);
  const url = new URL(start.headers.get('location'));
  assert.equal(url.origin, provider);
  const callback = '/api/clover/connect/callback';
  assert.equal(url.searchParams.get('redirect_uri'), app + callback);
  const state = url.searchParams.get('state');
  assert.ok(state);
  const params = new URLSearchParams({ merchant_id: mid, employee_id: employee, code: 'fixture', state });
  const result = await local(callback + '?' + params);
  assert.equal(result.status, 307);
  assert.equal(result.headers.get('location'), app + '/app');
  const cookie = result.headers.get('set-cookie');
  assert.ok(cookie?.includes('HttpOnly'));
  return cookie.split(';')[0];
}
async function api(path, body, cookie = '', expected = 200, extra = {}) {
  const response = await local('/api/' + path, {
    method: path === 'account/access' ? 'PUT' : 'POST',
    headers: { 'content-type': 'application/json', cookie, ...extra },
    body: JSON.stringify(body),
  });
  assert.equal(response.status, expected, path + ' expected ' + expected + ', received ' + response.status);
  const data = await response.json();
  assert.equal(data.ok, expected === 200);
  return data;
}

providerServer.listen(3107, '127.0.0.1');
await once(providerServer, 'listening');
try {
  const search = { action: 'search', filters: { text: '(514) 555-0101' } };
  await api('support/inbox', search, '', 401);
  const owner = await login('OWNER0001');
  const employee = await login('EMPLOYEE01');
  const input = { phone, subject: 'CH4T QA' };
  directory = [customer, { ...customer, id: 'CUSTOMER002' }];
  await api('support/threads', input, owner, 409);
  directory = null;
  await api('support/threads', input, owner, 503);
  directory = [customer];
  const { thread } = await api('support/threads', input, owner);
  assert.equal(thread.cloverCustomerId, customer.id);
  const cases = await api('support/inbox', search, owner);
  assert.equal(cases.total, 1);
  assert.equal(cases.rows[0].last.id, 'ORDER001');
  const edit = { action: 'edit', id: thread.id, version: 0, note: 'QA', workflow: 'follow-up' };
  await api('support/inbox', edit, owner);
  await api('support/inbox', edit, employee, 409);
  const ts = Date.now();
  orders.push({ ...orders[0], id: 'ORDER002', createdTime: ts, total: 0 });
  const event = { merchants: { [mid]: [{ objectId: 'O:ORDER002', type: 'CREATE', ts }] } };
  await api('clover/webhooks', event, '', 401);
  await api('clover/webhooks', event, '', 200, { 'x-clover-auth': webhookAuth });
  // Next processes the accepted event after sending its HTTP response.
  const history = { action: 'history', id: thread.id };
  let activity;
  for (let i = 0; i < 25 && !activity; i++) {
    const data = await api('support/inbox', history, owner);
    activity = data.orders.find((o) => o.id === 'ORDER002')?.lastActivityAt;
    if (!activity) await wait(150);
  }
  assert.equal(activity, new Date(ts).toISOString());
  const updated = (await api('support/inbox', search, owner)).rows[0];
  assert.equal(updated.last.id, 'ORDER002');
  assert.equal(updated.last.totalCents, 0);
  assert.equal(updated.priority, 'urgent');
  assert.equal(updated.notes.length, 1);
  await api(
    'support/inbox',
    {
      action: 'edit',
      workflow: 'handoff',
      id: thread.id,
      version: updated.version,
      employeeId: 'EMPLOYEE01',
      note: 'QA handoff',
    },
    owner,
  );
  const received = (await api('support/inbox', search, employee)).rows[0];
  assert.equal(received.assignee.name, 'Staff');
  assert.equal(received.notes.length, 2);
  assert.equal(received.notes[1].handoff.recipient, 'Staff');
  assert.equal(received.last.id, updated.last.id);
  await api('account/access', { min: { 'support.lookup': 'manager' } }, owner);
  await api('support/inbox', history, employee, 403);
  const restricted = (await api('support/inbox', { action: 'search' }, employee)).rows[0];
  assert.equal(restricted.last, null);
  assert.equal(restricted.cloverCustomerId, null);
  assert.equal(restricted.customerName, null);
  assert.notEqual(restricted.phone, phone);
  console.info(
    'CH4T local merchant flow passed: OAuth, ambiguous and unavailable lookups, case edits, Premium handoff, webhook, order refresh and role restrictions.',
  );
} finally {
  providerServer.close();
  providerServer.closeAllConnections();
}
