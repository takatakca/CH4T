import { afterEach, describe, expect, it, vi } from 'vitest';
import { customerHistoryPage, clearOrderIndexes, latestOrderId } from '@/lib/domain/orders';
import { lastOrder } from '@/lib/domain/support';
import { connect, fakeClover, MID } from './helpers';
import { POST } from '@/app/api/support/inbox/route';
import { getStore } from '@/lib/core/store';
import { signSession, sessionCookieName } from '@/lib/core/session';

afterEach(() => {
  clearOrderIndexes();
  vi.unstubAllGlobals();
});
const customer = 'CUSTOMERTEST';
function order(id: string, at: number, owner = customer) {
  return { id, createdTime: at, total: 1200, state: 'open', customers: { elements: [{ id: owner }] } };
}
describe('Clover orders for the customer on a case', () => {
  it('does not retain an order from a failed page when retrying the same offset', async () => {
    const offsets: number[] = [];
    fakeClover([
      (u) => {
        if (!u.pathname.endsWith('/orders')) return;
        offsets.push(Number(u.searchParams.get('offset')));
        if (offsets.length === 1)
          return { elements: Array.from({ length: 100 }, (_, i) => order('first' + i, i + 1, 'OTHER')) };
        if (offsets.length === 2) return { elements: [order('stale', 900), null] };
        return { elements: [order('confirmed', 200)] };
      },
    ]);
    await connect();
    await expect(latestOrderId(MID, customer)).rejects.toThrow();
    expect(await latestOrderId(MID, customer)).toBe('confirmed');
    expect(offsets).toEqual([0, 100, 100]);
    expect(await latestOrderId(MID, 'OTHER')).toBe('first99');
  });

  it.each([
    { ...order('bad', 100), id: 42 },
    { ...order('bad', 100), customers: { elements: [{ id: customer }, null] } },
    { ...order('bad', 100), customers: { elements: [{ id: '  ' }] } },
    { ...order('bad', 100), customers: { elements: 'invalid' } },
  ])('rejects malformed associations or identifiers consistently (case %#)', async (bad) => {
    fakeClover([(u) => u.pathname.endsWith('/orders') ? { elements: [bad] } : undefined]);
    await connect();
    await expect(customerHistoryPage(MID, customer, 0)).rejects.toThrow('Clover order history is unavailable.');
    await expect(latestOrderId(MID, customer)).rejects.toThrow('Clover order history is unavailable.');
  });

  it('keeps anonymous orders unassigned and omits unusable amounts and states', async () => {
    fakeClover([
      (u) => u.pathname.endsWith('/orders') ? {
        elements: [
          { id: 'anonymous', createdTime: 300 },
          { ...order('incomplete', 200), total: 1.5, state: { label: 'unknown' } },
          { ...order('free', 100), total: 0 },
        ],
      } : undefined,
    ]);
    await connect();
    const page = await customerHistoryPage(MID, customer, 0);
    expect(page.orders).toMatchObject([
      { id: 'incomplete', totalCents: null, state: null },
      { id: 'free', totalCents: 0, state: 'open' },
    ]);
    expect(await latestOrderId(MID, customer)).toBe('incomplete');
  });

  it('refuses an oversized history page instead of signalling the end of the history', async () => {
    fakeClover([
      (u) => u.pathname.endsWith('/orders')
        ? { elements: Array.from({ length: 101 }, (_, i) => order('extra' + i, i + 1)) }
        : undefined,
    ]);
    await connect();
    await expect(customerHistoryPage(MID, customer, 0)).rejects.toThrow('Clover order history is unavailable.');
  });

  it('retries the same offset without indexing an oversized page', async () => {
    const offsets: number[] = [];
    fakeClover([
      (u) => {
        if (!u.pathname.endsWith('/orders')) return;
        offsets.push(Number(u.searchParams.get('offset')));
        if (offsets.length === 1)
          return { elements: Array.from({ length: 100 }, (_, i) => order('first' + i, i + 1, 'OTHER')) };
        if (offsets.length === 2)
          return { elements: Array.from({ length: 101 }, (_, i) => order('bad' + i, 1000 + i)) };
        return { elements: [order('valid', 200)] };
      },
    ]);
    await connect();
    await expect(latestOrderId(MID, customer)).rejects.toThrow('Clover order history is unavailable.');
    expect(await latestOrderId(MID, customer)).toBe('valid');
    expect(offsets).toEqual([0, 100, 100]);
    expect(await latestOrderId(MID, 'OTHER')).toBe('first99');
  });

  it('uses only representable positive millisecond timestamps for history and latest order', async () => {
    fakeClover([
      (u) => u.pathname.endsWith('/orders')
        ? { elements: [order('valid', 200), order('outside', 8.64e15 + 1), order('fraction', 201.5), order('zero', 0)] }
        : undefined,
    ]);
    await connect();
    const page = await customerHistoryPage(MID, customer, 0);
    expect(page.orders.map((o) => o.id)).toEqual(['valid']);
    expect(await latestOrderId(MID, customer)).toBe('valid');
  });

  it('pages the documented merchant orders collection and exposes only the requested customer', async () => {
    const calls = fakeClover([
      (u) => {
        if (u.pathname.endsWith('/orders')) {
          expect(u.searchParams.get('expand')).toBe('customers');
          return {
            elements:
              u.searchParams.get('offset') === '0'
                ? Array.from({ length: 100 }, (_, i) => order('a' + i, i, i === 5 ? customer : 'OTHER'))
                : [order('recent', 200), order('foreign', 500, 'OTHER')],
          };
        }
        if (u.pathname.endsWith('/orders/recent'))
          return { ...order('recent', 200), lineItems: { elements: [{ name: 'Test item' }] } };
      },
    ]);
    await connect();
    expect((await customerHistoryPage(MID, customer, 0)).orders.map((x) => x.id)).toEqual(['a5']);
    const page = await customerHistoryPage(MID, customer, 100);
    expect(page.nextOffset).toBeNull();
    expect(page.orders.map((x) => x.id)).toEqual(['recent']);
    expect(await lastOrder(MID, customer)).toMatchObject({ id: 'recent', items: ['Test item'] });
    const count = calls.filter((c) => c.path.endsWith('/orders')).length;
    expect(await latestOrderId(MID, customer)).toBe('recent');
    expect(calls.filter((c) => c.path.endsWith('/orders')).length).toBe(count);
  });
  it('resumes long lists and refuses a detail whose customer association has changed', async () => {
    fakeClover([
      (u) => {
        if (u.pathname.endsWith('/orders')) {
          const offset = Number(u.searchParams.get('offset'));
          return {
            elements:
              offset < 500
                ? Array.from({ length: 100 }, (_, i) => order('a' + (offset + i), offset + i))
                : [order('late', 1000)],
          };
        }
        if (u.pathname.endsWith('/orders/late')) return order('late', 1000, 'DIFFERENT');
      },
    ]);
    await connect();
    await expect(latestOrderId(MID, customer)).rejects.toThrow('loading');
    expect(await lastOrder(MID, customer)).toBeNull();
  });
  it('requires the signed-in merchant and a Premium subscription for history', async () => {
    fakeClover();
    await connect();
    const req = () =>
      new Request('https://app.example.ca/api/support/inbox', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: sessionCookieName() + '=' + signSession({ merchantId: MID, role: 'owner' }),
        },
        body: JSON.stringify({ action: 'history', id: 'foreign' }),
      });
    const store = getStore();
    await store.put('threads', 'foreign', 'OTHER', { cloverCustomerId: customer });
    expect((await POST(req())).status).toBe(404);
    const m = await store.get<any>('_merchants', MID);
    await store.put('_merchants', MID, MID, { ...m!.data, billing: { ...m!.data.billing, plan: 'Base' } });
    expect((await POST(req())).status).toBe(402);
  });
});
