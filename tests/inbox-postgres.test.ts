import crypto from 'node:crypto';
import { describe, it, expect } from 'vitest';
import { getStore } from '@/lib/core/store';
import { filters, inboxPage, serviceReport } from '@/lib/domain/inbox';
import { recordOrderActivity, orderActivity } from '@/lib/domain/order-activity';
import { triage } from '@/lib/domain/triage';
import { addNote, type Thread } from '@/lib/domain/support';

// Opt-in dedicated test database. Only records with the generated merchant IDs are removed.
describe.skipIf(!process.env.CH4T_TEST_DATABASE_URL)('PostgreSQL support inbox', () => {
  it('pages tied timestamps, isolates tenants and serializes competing writes on legacy records', async () => {
    const previous = process.env.DATABASE_URL;
    process.env.DATABASE_URL = process.env.CH4T_TEST_DATABASE_URL;
    const mid = 'test-' + crypto.randomUUID(),
      other = 'test-' + crypto.randomUUID(),
      store = getStore();
    const at = '2026-01-01T00:00:00.000Z';
    const t: Thread = {
      id: crypto.randomUUID(),
      status: 'open',
      customerName: null,
      cloverCustomerId: null,
      phone: '+15145550101',
      subject: 'Delivery',
      notes: [],
      createdAt: at,
      updatedAt: at,
    };
    try {
      await store.put('_merchants', mid, mid, { merchantId: mid, status: 'active', billing: { plan: 'Premium' } });
      const times = [3, 1, 2, 3].map((seconds) => Date.parse(at) + 1000 * seconds);
      await Promise.all(
        times.map((ts) =>
          recordOrderActivity({ merchantId: mid, objectId: 'order', prefix: 'O', type: 'UPDATE', ts }),
        ),
      );
      expect((await orderActivity(mid, ['order'])).get('order')).toBe(new Date(Math.max(...times)).toISOString());
      expect((await orderActivity(other, ['order'])).size).toBe(0);
      for (let i = 0; i < 32; i++) {
        const id = crypto.randomUUID();
        await store.put('threads', id, mid, { ...t, id, phone: '+14165550199' }, at);
      }
      await store.put('threads', t.id, mid, t, at);
      const foreign = crypto.randomUUID();
      await store.put('threads', foreign, other, { ...t, id: foreign }, at);
      const pages = await Promise.all([1, 2, 3].map((p) => inboxPage(mid, filters(), p)));
      expect(new Set(pages.flatMap((p) => p.rows.map((t) => t.id))).size).toBe(33);
      expect(pages[0].total).toBe(33);
      expect((await inboxPage(mid, filters({ text: 'unknown' }))).total).toBe(0);
      expect((await inboxPage(mid, filters({ text: 'DELIVERY' }), 100)).page).toBe(3);
      for (const text of ['(514) 555-0101', '+1 514 555 0101', '514.555', '5550101', '(514)\u00a0555\u20110101', '+1 514\u2013555\u20130101']) {
        const found = await inboxPage(mid, filters({ text }));
        expect(found.rows.map((row) => row.id)).toEqual([t.id]);
        expect((await inboxPage(mid, filters({ text }), 1, new Date(), false)).total).toBe(0);
      }
      expect((await inboxPage(mid, filters({ text: 'unknown 514-555' }))).total).toBe(0);
      const results = await Promise.all(
        [1, 2].map((i) =>
          triage(mid, t.id, { version: 0, note: String(i), workflow: 'follow-up' }, 'agent', true),
        ),
      );
      expect(results.filter((r) => r.ok)).toHaveLength(1);
      expect(results).toContainEqual(expect.objectContaining({ status: 409 }));
      await Promise.all(['a', 'b'].map((n) => addNote(mid, t.id, n, 'agent')));
      expect((await store.get<Thread>('threads', t.id))?.data.notes).toHaveLength(3);
      expect(await triage(other, t.id, { version: 3, status: 'closed' }, 'agent', true)).toMatchObject({
        status: 404,
      });
      expect((await inboxPage(mid, filters({ tag: 'suivi', priority: 'urgent' }))).total).toBe(1);
      await triage(mid, t.id, { version: 3, dueAt: at, responseRecorded: true }, 'agent', true);
      expect((await inboxPage(mid, filters({ overdue: true }))).total).toBe(1);
      await triage(mid, t.id, { version: 4, status: 'closed' }, 'agent', true);
      expect(await serviceReport(mid)).toMatchObject({
        open: 32,
        closed: 1,
        overdue: 0,
        response: expect.any(Number),
        resolution: expect.any(Number),
      });
    } finally {
      await store.purgeMerchant(mid);
      await store.purgeMerchant(other);
      if (previous === undefined) delete process.env.DATABASE_URL;
      else process.env.DATABASE_URL = previous;
    }
  });
});
