import { afterEach, describe, expect, it, vi } from 'vitest';
import { hooks } from '@/lib/domain';
import { getStore } from '@/lib/core/store';
import { dispatchWebhook } from '@/lib/clover/webhook';
import { orderActivity, orderIndexGeneration } from '@/lib/domain/order-activity';
import { clearOrderIndexes, customerHistoryPage, latestOrderId } from '@/lib/domain/orders';
import { connect, fakeClover, MID } from './helpers';

const from = '2026-12-09T18:00:00.000Z';
const newer = Date.parse(from);
const older = newer - 60000;
const event = (order: string, ts: number) => ({ objectId: 'O:' + order, type: 'UPDATE', ts });
afterEach(() => {
  clearOrderIndexes();
  vi.unstubAllGlobals();
});

describe('internal Clover order activity', () => {
  it('keeps the most recent delivered timestamp and returns it only on the customer’s own orders', async () => {
    fakeClover([
      (url) =>
        url.pathname.endsWith('/orders')
          ? {
              elements: [
                { id: 'first', createdTime: older, state: 'open', customers: { elements: [{ id: 'C1' }] } },
                {
                  id: 'second',
                  createdTime: older,
                  state: 'locked',
                  customers: { elements: [{ id: 'C2' }] },
                },
              ],
            }
          : undefined,
    ]);
    await connect();
    const payload = {
      merchants: { [MID]: [event('first', newer), event('first', older), event('second', older)] },
    };
    expect((await dispatchWebhook(payload, hooks)).handled).toBe(3);
    expect((await dispatchWebhook(payload, hooks)).skipped).toBe(3);
    expect((await customerHistoryPage(MID, 'C1', 0)).orders).toEqual([
      { id: 'first', createdTime: older, state: 'open', totalCents: null, lastActivityAt: from },
    ]);
    expect((await orderActivity('OTHERMERCHANT', ['first'])).size).toBe(0);
  });
  it('restricts paid history and leaves protected and inactive merchant generations untouched', async () => {
    fakeClover();
    await connect();
    await hooks.onCloverEvent?.({
      merchantId: MID,
      objectId: 'first',
      prefix: 'P',
      type: 'UPDATE',
      ts: newer,
    });
    expect(await orderIndexGeneration(MID)).toBeNull();
    const store = getStore();
    const row = await store.get<{ billing: { plan: string } }>('_merchants', MID);
    await store.put('_merchants', MID, MID, {
      ...row!.data,
      billing: { ...row!.data.billing, plan: 'Base' },
    });
    await dispatchWebhook({ merchants: { [MID]: [event('first', newer)] } }, hooks);
    await connect('PROTECTED01');
    vi.stubEnv('NEVER_WRITE_MERCHANTS', 'PROTECTED01');
    try {
      await hooks.onCloverEvent?.({
        merchantId: 'PROTECTED01',
        objectId: 'first',
        prefix: 'O',
        type: 'UPDATE',
        ts: newer,
      });
      expect(await orderIndexGeneration('PROTECTED01')).toBeNull();
      expect((await orderActivity('PROTECTED01', ['first'])).size).toBe(0);
    } finally {
      vi.unstubAllEnvs();
    }
    await hooks.onCloverEvent?.({
      merchantId: 'UNKNOWN01',
      objectId: 'first',
      prefix: 'O',
      type: 'UPDATE',
      ts: newer,
    });
    expect(await orderIndexGeneration('UNKNOWN01')).toBeNull();
    expect((await orderActivity('UNKNOWN01', ['first'])).size).toBe(0);
    expect((await orderActivity(MID, ['first'])).size).toBe(0);
  });

  it('refreshes Base order context on create, update and delete without recording paid history or expiring another merchant', async () => {
    let ids = ['initial'];
    const other = 'OTHERSTORE01';
    fakeClover([
      (url) =>
        url.pathname.endsWith('/billing_info')
          ? { status: 'ACTIVE', appSubscription: { name: 'Base' } }
          : undefined,
      (url) =>
        url.pathname.endsWith('/orders')
          ? {
              elements: ids.map((id, i) => ({
                id,
                createdTime: i + 1,
                customers: { elements: [{ id: 'C1' }] },
              })),
            }
          : undefined,
    ]);
    await connect();
    await connect(other);
    expect(await latestOrderId(MID, 'C1')).toBe('initial');
    expect(await latestOrderId(other, 'C1')).toBe('initial');
    for (const [type, orderId, available] of [
      ['CREATE', 'second', ['initial', 'second']],
      ['UPDATE', 'second', ['initial']],
      ['DELETE', 'initial', []],
    ] as const) {
      ids = [...available];
      await dispatchWebhook({ merchants: { [MID]: [{ type, objectId: 'O:' + orderId, ts: newer }] } }, hooks);
      expect(await latestOrderId(MID, 'C1')).toBe(ids.at(-1) ?? null);
      expect(await latestOrderId(other, 'C1')).toBe('initial');
    }
    expect(await orderIndexGeneration(MID)).toEqual(expect.any(String));
    expect(await orderIndexGeneration(other)).toBeNull();
    expect((await orderActivity(MID, ['initial', 'second'])).size).toBe(0);
  });

  it('discards a slow pre-event scan even when a fresh lookup completes first', async () => {
    let id = 'old';
    fakeClover([
      (url) =>
        url.pathname.endsWith('/orders')
          ? { elements: [{ id, createdTime: 1, customers: { elements: [{ id: 'C1' }] } }] }
          : undefined,
    ]);
    await connect();
    const upstream = globalThis.fetch;
    let holdNext = true;
    let started!: () => void;
    let release!: () => void;
    const scanning = new Promise<void>((resolve) => {
      started = resolve;
    });
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
      const response = await upstream(input, init);
      if (holdNext && new URL(String(input)).pathname.endsWith('/orders')) {
        holdNext = false;
        started();
        await held;
      }
      return response;
    });
    const old = latestOrderId(MID, 'C1');
    await scanning;
    id = 'fresh';
    await dispatchWebhook({ merchants: { [MID]: [event(id, newer)] } }, hooks);
    try {
      expect(await latestOrderId(MID, 'C1')).toBe('fresh');
    } finally {
      release();
    }
    await expect(old).rejects.toThrow('changed');
    expect(await latestOrderId(MID, 'C1')).toBe('fresh');
  });
});
