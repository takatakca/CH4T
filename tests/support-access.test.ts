import { POST as lookup } from '@/app/api/support/lookup/route';
import { POST as template } from '@/app/api/support/templates/route';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { GET as list, POST as create } from '@/app/api/support/threads/route';
import { POST as inbox } from '@/app/api/support/inbox/route';
import { setPolicy } from '@/lib/core/access';
import { getStore } from '@/lib/core/store';
import { signSession, sessionCookieName } from '@/lib/core/session';
import { inboxScreen, filters } from '@/lib/domain/inbox';
import { connect, fakeClover, MID } from './helpers';

const phone = '+15145550101';
function request(body?: unknown, role: 'employee' | 'manager' = 'employee') {
  return new Request('https://app.example.ca/api/support', {
    method: body ? 'POST' : 'GET',
    headers: {
      'content-type': 'application/json',
      cookie: sessionCookieName() + '=' + signSession({ merchantId: MID, role }),
    },
    body: JSON.stringify(body),
  });
}
beforeEach(async () => {
  fakeClover();
  await connect();
  await setPolicy(MID, { min: { 'support.lookup': 'manager' } });
  const store = getStore();
  await store.put('threads', 'example', MID, {
    id: 'example',
    subject: 'Request',
    phone,
    customerName: 'Customer A',
    cloverCustomerId: 'CUSTOMERA',
    status: 'open',
    notes: [],
    createdAt: new Date().toISOString(),
  });
  await store.put('inbox_views', 'personal', MID, { name: 'Number', filters: filters({ text: phone }) });
  vi.mocked(fetch).mockClear();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it('keeps the internal case readable without disclosing the linked customer via the page or either API', async () => {
  const page = await inboxScreen(MID, filters(), 1, false);
  const api = await (await inbox(request({ action: 'search', canLookup: true }))).json();
  const legacy = await (await list(request())).json();
  for (const t of [page.rows[0], api.rows[0], legacy.threads[0]]) {
    expect(t).toMatchObject({
      subject: 'Request',
      phone: '+1 514 •••-0101',
      customerName: null,
      cloverCustomerId: null,
    });
  }
  expect(api.rows[0].last).toBeNull();
  expect(api.views).toEqual([]);
  expect((await inbox(request({ action: 'removeView', id: 'personal' }))).status).toBe(404);
  for (const text of ['Customer A', phone, '(514) 555-0101']) {
    const result = await (await inbox(request({ action: 'search', filters: { text } }))).json();
    expect(result.total).toBe(0);
  }
  expect((await inbox(request({ action: 'history', id: 'example' }))).status).toBe(403);
  expect(fetch).not.toHaveBeenCalled();
  const manager = await (
    await inbox(request({ action: 'search', filters: { text: phone } }, 'manager'))
  ).json();
  expect(manager.rows[0].customerName).toBe('Customer A');
  expect(manager.views).toHaveLength(1);
  expect(fetch).toHaveBeenCalled();
});

it('honours the separate permission to create internal cases without querying Clover', async () => {
  const res = await create(
    request({ phone, subject: 'Internal request', canLookup: true, cloverCustomerId: 'CUSTOMERA' }),
  );
  const { thread } = await res.json();
  expect(thread).toMatchObject({
    subject: 'Internal request',
    phone: '+1 514 •••-0101',
    cloverCustomerId: null,
  });
  const record = await getStore().get('threads', thread.id);
  expect(record?.data).toMatchObject({ phone, cloverCustomerId: null });
  expect(fetch).not.toHaveBeenCalled();
});

it('keeps explicitly saved subject filters available to restricted roles', async () => {
  await inbox(request({ action: 'saveView', name: 'Requests', filters: { text: 'Request' } }));
  const view = await (await inbox(request({ action: 'search', filters: { text: 'req' } }))).json();
  expect(view.views.map((v: { name: string }) => v.name)).toEqual(['Requests']);
  expect(view.total).toBe(1);
});

it('leaves a protected account untouched, including audits and live credential refreshes', async () => {
  vi.stubEnv('NEVER_WRITE_MERCHANTS', MID);
  const snapshot = await getStore().merchantDocs(MID);
  for (const response of [
    await lookup(request({ phone }, 'manager')),
    await template(request({ title: 'Sample', fr: 'Exemple' }, 'manager')),
    await create(request({ phone, subject: 'No change' }, 'manager')),
    await inbox(request({ action: 'history', id: 'example' }, 'manager')),
    await inbox(request({ action: 'edit', id: 'example', version: 0, note: 'No change' }, 'manager')),
    await inbox(request({ action: 'saveView', name: 'No change' }, 'manager')),
  ])
    expect(response.status).toBe(403);
  const local = await (await inbox(request({ action: 'search' }, 'manager'))).json();
  expect(local.rows[0]).toMatchObject({ id: 'example', last: null, cloverCustomerId: null });
  expect(fetch).not.toHaveBeenCalled();
  expect(await getStore().merchantDocs(MID)).toEqual(snapshot);
});

it('limits a full inbox page to five simultaneous order details and reuses each customer result', async () => {
  const { clearOrderIndexes } = await import('@/lib/domain/orders');
  clearOrderIndexes();
  const orders = Array.from({ length: 14 }, (_, i) => ({
    id: 'order' + i,
    total: i * 100,
    createdTime: i + 1,
    customers: { elements: [{ id: 'client' + i }] },
    lineItems: { elements: [] },
  }));
  let busy = 0,
    peak = 0,
    requests = 0;
  fakeClover([
    async (url) => {
      if (url.pathname.endsWith('/orders')) return { elements: orders };
      const order = orders.find((o) => url.pathname.endsWith('/orders/' + o.id));
      if (!order) return undefined;
      requests++;
      peak = Math.max(peak, ++busy);
      return new Promise((resolve) =>
        setTimeout(() => {
          busy--;
          resolve(order);
        }, 5),
      );
    },
  ]);
  await connect();
  const store = getStore();
  for (let i = 0; i < 15; i++) {
    const id = 'case' + i;
    await store.put('threads', id, MID, {
      id,
      subject: 'Case',
      phone,
      customerName: 'Sample',
      cloverCustomerId: 'client' + (i % 14),
      status: 'open',
      notes: [],
      createdAt: new Date().toISOString(),
    });
  }
  const page = await inboxScreen(MID, filters(), 1, true);
  expect(page.rows.filter((t) => t.last)).toHaveLength(15);
  expect(requests).toEqual(14);
  expect(peak).toBeLessThanOrEqual(5);
  clearOrderIndexes();
});
