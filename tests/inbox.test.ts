import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as inbox } from '@/app/api/support/inbox/route';
import { filters, inboxPage, serviceReport } from '@/lib/domain/inbox';
import { addNote, type Thread } from '@/lib/domain/support';
import { triage } from '@/lib/domain/triage';
import { getStore } from '@/lib/core/store';
import { signSession, sessionCookieName } from '@/lib/core/session';
import { connect, fakeClover, MID } from './helpers';

export function seedThread(id: string, patch: Partial<Thread> = {}): Thread {
  const at = '2026-01-01T00:00:00.000Z';
  return {
    id,
    subject: id,
    status: 'open',
    phone: '+15145550101',
    customerName: null,
    cloverCustomerId: null,
    notes: [],
    createdAt: at,
    updatedAt: at,
    ...patch,
  };
}

describe('merchant support inbox', () => {
  beforeEach(async () => {
    fakeClover([
      (u) =>
        u.pathname === '/v3/merchants/' + MID + '/employees/EMPLOYEE1234'
          ? { id: 'EMPLOYEE1234', role: 'EMPLOYEE', name: 'Agent' }
          : undefined,
    ]);
    await connect();
  });
  afterEach(() => vi.unstubAllGlobals());

  it.each(['(514)\u00a0555\u20110101', '+1 514\u2013555\u20130101'])(
    'finds a pasted phone with typographic separators (%s) without changing literal filters',
    async (text) => {
      const store = getStore();
      await store.put('threads', 'phone', MID, seedThread('phone'));
      await store.put('threads', 'literal', MID, seedThread('literal', {
        subject: 'Reference 555\u201101', phone: '+14165550199',
      }));
      const search = async (term: string, canLookup = true) =>
        (await inboxPage(MID, filters({ text: term }), 1, new Date(), canLookup)).rows.map((t) => t.id);
      expect(await search(text)).toEqual(['phone']);
      expect(await search(text, false)).toEqual([]);
      expect(await search('Reference 555\u201101')).toEqual(['literal']);
      expect(await search('Reference 555-01')).toEqual([]);
      expect(await search('Unknown 555\u201101')).toEqual([]);
    },
  );

  it('matches formatted phone fragments while keeping subject, customer and status filters literal', async () => {
    const store = getStore();
    await store.put('threads', 'phone', MID, seedThread('phone', { priority: 'urgent' }));
    await store.put('threads', 'closed', MID, seedThread('closed', { status: 'closed' }));
    await store.put('threads', 'foreign', 'OTHER', seedThread('foreign'));
    await store.put('threads', 'literal', MID, seedThread('literal', {
      subject: 'Reference (514) 555-0101', customerName: 'Desk 555-01', phone: '+14165550199',
    }));
    const search = async (text: string, priority?: string) =>
      (await inboxPage(MID, filters({ text, priority }))).rows.map((t) => t.id).sort();
    expect(await search('(514) 555-0101')).toEqual(['literal', 'phone']);
    expect(await search('+1 514 555 0101')).toEqual(['phone']);
    expect(await search('555-01', 'urgent')).toEqual(['phone']);
    expect(await search('5550101')).toEqual(['phone']);
    expect(await search('Desk 555-01')).toEqual(['literal']);
    expect(await search('Unknown 555-01')).toEqual([]);
    expect(await search('()-')).toEqual([]);
  });

  const request = (body: unknown, role: 'manager' | null = 'manager', signed = true) =>
    inbox(
      new Request('https://app.example.ca/api/support/inbox', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: signed ? sessionCookieName() + '=' + signSession({ merchantId: MID, role }) : '',
        },
        body: JSON.stringify(body),
      }),
    );
  it('finds records beyond both historical cutoffs and paginates ties without duplicates', async () => {
    const s = getStore();
    for (let i = 0; i < 520; i++) {
      const id = 't' + String(i).padStart(3, '0');
      await s.put('threads', id, MID, seedThread(id));
    }
    await s.put('threads', 'other', 'OTHER', seedThread('other'));
    const a = await inboxPage(MID, filters(), 1);
    const b = await inboxPage(MID, filters(), 2);
    expect(a.total).toBe(520);
    expect(new Set([...a.rows, ...b.rows].map((t) => t.id)).size).toBe(30);
    expect((await inboxPage(MID, filters(), 9999)).rows.at(-1)?.id).toBe('t000');
    expect((await inboxPage(MID, filters({ text: 'T002' }))).rows.map((t) => t.id)).toEqual(['t002']);
    expect((await inboxPage(MID, filters({ text: 'other' }))).total).toBe(0);
  });
  it('keeps colliding appends and rejects a stale dashboard update', async () => {
    await getStore().put('threads', 'case', MID, seedThread('case'));
    await Promise.all(['A', 'B'].map((n) => addNote(MID, 'case', n, 'team')));
    const result = await triage(MID, 'case', { version: 0, status: 'closed' }, 'team', true);
    expect(result).toMatchObject({ ok: false, status: 409 });
    const row = await getStore().get<Thread>('threads', 'case');
    expect(row?.data.notes.map((n) => n.text).sort()).toEqual(['A', 'B']);
    expect(row?.data.version).toBe(2);
  });
  it('requires a confirmed Clover employee and merchant, and preserves ownership', async () => {
    await getStore().put('threads', 'case', MID, seedThread('case'));
    const body = { version: 0, employeeId: 'EMPLOYEE1234' };
    expect(await triage(MID, 'case', body, 'team', false)).toMatchObject({ status: 403 });
    expect(await triage(MID, 'case', { ...body, employeeId: 'OTHEREMP1234' }, 'team', true)).toMatchObject({
      status: 422,
    });
    expect(await triage('OTHER', 'case', { version: 0, status: 'closed' }, 'team', true)).toMatchObject({
      status: 404,
    });
    expect(await triage(MID, 'case', body, 'team', true)).toEqual({ ok: true });
    expect((await inboxPage(MID, filters({ assignee: 'agent' }))).total).toBe(1);
  });
  it('stores explicit reply and resolution events; notes alone never count as replies', async () => {
    const t = seedThread('case');
    await getStore().put('threads', t.id, MID, t, t.createdAt);
    expect((await serviceReport(MID)).response).toBeNull();
    await triage(MID, t.id, { version: 0, note: 'Internal note', workflow: 'follow-up' }, 'team', true);
    expect((await serviceReport(MID)).response).toBeNull();
    expect((await inboxPage(MID, filters({ priority: 'urgent', tag: 'suivi' }))).total).toBe(1);
    await triage(MID, t.id, { version: 1, dueAt: t.createdAt, responseRecorded: true }, 'team', true);
    expect((await serviceReport(MID)).overdue).toBe(1);
    await triage(MID, t.id, { version: 2, status: 'closed' }, 'team', true);
    expect(await serviceReport(MID)).toMatchObject({
      open: 0,
      closed: 1,
      overdue: 0,
      response: expect.any(Number),
      resolution: expect.any(Number),
    });
    await triage(MID, t.id, { version: 3, status: 'open' }, 'team', true);
    expect((await serviceReport(MID)).resolution).toBeNull();
  });
  it('applies the authenticated merchant to saved filters and searches, including deletion', async () => {
    expect((await request({ action: 'search' }, null, false)).status).toBe(401);
    expect(
      (await request({ action: 'saveView', name: 'Urgent', filters: { priority: 'urgent' }, merchantId: 'OTHER' }))
        .status,
    ).toBe(200);
    const data = await (await request({ action: 'search' })).json();
    expect(data.views).toHaveLength(1);
    expect(data.views[0].filters.priority).toBe('urgent');
    const other = await getStore().put('inbox_views', 'other', 'OTHER', { name: 'Other' });
    expect((await request({ action: 'removeView', id: other.id })).status).toBe(404);
    expect((await request({ action: 'removeView', id: data.views[0].id })).status).toBe(200);
  });
});
