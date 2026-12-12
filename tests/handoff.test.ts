import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { POST } from '@/app/api/support/inbox/route';
import { setPolicy } from '@/lib/core/access';
import { getStore } from '@/lib/core/store';
import { signSession, sessionCookieName } from '@/lib/core/session';
import type { Thread } from '@/lib/domain/support';
import { connect, fakeClover, MID } from './helpers';

const at = '2026-10-01T08:00:00Z';
const thread: Thread = {
  id: 'transfer',
  subject: 'Item missing',
  status: 'open',
  phone: '+15145550101',
  customerName: 'Customer',
  cloverCustomerId: 'FIXTURE',
  priority: 'urgent',
  tags: ['delivery'],
  assignee: { id: 'PREVIOUS01', name: 'Previous' },
  createdAt: at,
  updatedAt: at,
  notes: [{ text: 'Initial note', by: 'Team', at }],
};
const send = (patch: Record<string, unknown> = {}, role: 'employee' | null = 'employee') =>
  POST(
    new Request('https://app.example.ca/api/support/inbox', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: sessionCookieName() + '=' + signSession({ merchantId: MID, name: 'Author', role }),
      },
      body: JSON.stringify({
        action: 'edit',
        id: thread.id,
        version: 0,
        workflow: 'handoff',
        employeeId: 'EMPLOYEE01',
        note: 'Please follow up',
        ...patch,
      }),
    }),
  );
const read = async () => (await getStore().get<Thread>('threads', thread.id))?.data;
beforeEach(async () => {
  fakeClover([
    (url) => {
      if (url.pathname.endsWith('/billing_info'))
        return { status: 'ACTIVE', appSubscription: { name: 'Premium' } };
      if (url.pathname === '/v3/merchants/' + MID + '/employees/EMPLOYEE01')
        return { id: 'EMPLOYEE01', role: 'EMPLOYEE', name: 'Receiver' };
      if (url.pathname === '/v3/merchants/' + MID + '/employees/PREVIOUS01')
        return { id: 'PREVIOUS01', role: 'MANAGER', name: 'Previous' };
    },
  ]);
  await connect();
  await getStore().put('threads', thread.id, MID, thread, at);
});
afterEach(() => vi.unstubAllGlobals());

it('hands off the original case with verified names and an atomic timeline entry', async () => {
  const results = await Promise.all([send({ by: 'Forgery', recipient: 'Forgery' }), send()]);
  expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  expect(await read()).toMatchObject({
    id: thread.id,
    cloverCustomerId: 'FIXTURE',
    priority: 'urgent',
    tags: ['delivery'],
    version: 1,
    assignee: { id: 'EMPLOYEE01', name: 'Receiver' },
    notes: [
      thread.notes[0],
      { by: 'Author', text: 'Please follow up', handoff: { previous: 'Previous', recipient: 'Receiver' } },
    ],
  });
});

it('enforces the actual subscription, write permission and employee identity', async () => {
  expect((await send({}, null)).status).toBe(403);
  expect((await send({ employeeId: 'FOREIGN001' })).status).toBe(422);
  await setPolicy(MID, { min: { 'support.threads': 'manager' } });
  expect((await send()).status).toBe(403);
  const store = getStore();
  const m = await store.get<Record<string, unknown>>('_merchants', MID);
  await store.put('_merchants', MID, MID, { ...m!.data, billing: { plan: 'Base' } });
  expect((await send({ tier: 'vip' })).status).toBe(402);
  expect(await read()).toEqual(thread);
});

it('requires a new assignee, a note and an open case in the same merchant', async () => {
  for (const patch of [
    { employeeId: '' },
    { employeeId: 'PREVIOUS01' },
    { note: '  ' },
    { status: 'closed' },
  ]) {
    expect((await send(patch)).status).toBe(400);
    expect(await read()).toEqual(thread);
  }
  await getStore().put('threads', 'other', 'OTHER', { ...thread, id: 'other' }, at);
  expect((await send({ id: 'other' })).status).toBe(404);
  const closed = { ...thread, status: 'closed' };
  await getStore().put('threads', thread.id, MID, closed, at);
  expect((await send()).status).toBe(400);
  expect(await read()).toEqual(closed);
});
