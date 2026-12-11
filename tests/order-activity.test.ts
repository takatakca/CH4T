import { afterEach, describe, expect, it, vi } from 'vitest';
import { hooks } from '@/lib/domain';
import { getStore } from '@/lib/core/store';
import { dispatchWebhook } from '@/lib/clover/webhook';
import { orderActivity } from '@/lib/domain/order-activity';
import { customerHistoryPage } from '@/lib/domain/orders';
import { connect, fakeClover, MID } from './helpers';

const from = '2026-12-09T18:00:00.000Z';
const newer = Date.parse(from);
const older = newer - 60000;
const event = (order: string, ts: number) => ({ objectId: 'O:' + order, type: 'UPDATE', ts });
afterEach(() => vi.unstubAllGlobals());

describe('internal Clover order activity', () => {
  it('keeps the most recent delivered timestamp and returns it only on the customer’s own orders', async () => {
    fakeClover([
      (url) =>
        url.pathname.endsWith('/orders')
          ? {
              elements: [
                { id: 'first', createdTime: older, state: 'open', customers: { elements: [{ id: 'C1' }] } },
                { id: 'second', createdTime: older, state: 'locked', customers: { elements: [{ id: 'C2' }] } },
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
  it('ignores inactive and read-only merchants, Base installations and non-order events', async () => {
    fakeClover();
    await connect();
    await hooks.onCloverEvent?.({ merchantId: MID, objectId: 'first', prefix: 'P', type: 'UPDATE', ts: newer });
    const store = getStore();
    const row = await store.get<{ billing: { plan: string } }>('_merchants', MID);
    await store.put('_merchants', MID, MID, { ...row!.data, billing: { ...row!.data.billing, plan: 'Base' } });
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
    expect((await orderActivity('UNKNOWN01', ['first'])).size).toBe(0);
    expect((await orderActivity(MID, ['first'])).size).toBe(0);
  });
});
