import { getStore } from '../core/store';
import { supportDatabase } from './thread-store';
import { lastOrder, threadForViewer, type Thread } from './support';

export type Filters = {
  status: 'open' | 'closed';
  text: string;
  tag: string;
  priority: string;
  overdue: boolean;
  assignee: string;
};
export type InboxView = { name: string; filters: Filters; subjectOnly?: boolean };

// A saved free-text search can itself contain a customer's name or number.
export function visibleView(view: InboxView, canLookup: boolean) {
  return canLookup || view.subjectOnly === true || view.filters?.text === '';
}
export function filters(raw: Partial<Record<keyof Filters, unknown>> = {}): Filters {
  const term = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 100).toLowerCase() : '');
  return {
    status: raw.status === 'closed' ? 'closed' : 'open',
    text: term(raw.text),
    tag: term(raw.tag),
    priority: ['normal', 'urgent'].includes(String(raw.priority)) ? String(raw.priority) : '',
    overdue: raw.overdue === true,
    assignee: term(raw.assignee),
  };
}
export const PAGE_SIZE = 15;
export async function inboxPage(mid: string, f: Filters, index = 1, now = new Date(), canLookup = true) {
  const page = Number.isSafeInteger(index) && index > 0 ? Math.min(index, 100000000) : 1;
  // Stored phones use E.164. Keep the literal query for names and subjects, even
  // when it looks like a number, and only strip separators from a phone-only term.
  const compact = f.text.replace(/[\s().\u2010-\u2015\u2212-]/g, '');
  const phoneFragment = compact !== f.text && /^\+?\d+$/.test(compact) ? compact : null;
  const store = getStore();
  if (store.mode === 'memory') {
    const all = await store.list<Thread>('threads', { merchantId: mid, limit: Number.MAX_SAFE_INTEGER });
    const rows = all
      .map((x) => x.data)
      .filter(
        (t) =>
          t.status === f.status &&
          (!f.text ||
            t.subject.toLowerCase().includes(f.text) ||
            (canLookup &&
              (t.customerName?.toLowerCase().includes(f.text) ||
                t.phone.includes(phoneFragment ?? f.text)))) &&
          (!f.tag || t.tags?.includes(f.tag)) &&
          (!f.priority || (t.priority ?? 'normal') === f.priority) &&
          (!f.assignee || t.assignee?.name.toLowerCase().includes(f.assignee)) &&
          (!f.overdue || (t.status === 'open' && t.dueAt && t.dueAt <= now.toISOString())),
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
    const current = Math.min(page, Math.max(1, Math.ceil(rows.length / PAGE_SIZE)));
    return {
      rows: rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE),
      total: rows.length,
      page: current,
    };
  }
  const db = await supportDatabase();
  const query = `WITH matched AS MATERIALIZED (
      SELECT id, at FROM app_docs WHERE collection='threads' AND merchant_id=$1
      AND data->>'status'=$2 AND ($3='' OR strpos(lower(data->>'subject'), $3)>0 OR
        ($12::boolean AND (strpos(lower(data->>'customerName'), $3)>0 OR strpos(data->>'phone',coalesce($11,$3))>0)))
      AND ($4='' OR data->'tags' ? $4) AND ($5='' OR coalesce(data->>'priority','normal')=$5)
      AND ($6='' OR strpos(lower(data->'assignee'->>'name'),$6)>0)
      AND (NOT $7::boolean OR (data->>'status'='open' AND data->>'dueAt' <= $8))),
    counts AS (SELECT count(*)::int AS total FROM matched),
    bounds AS (SELECT total, least($9::int, greatest(1,ceil(total::numeric/$10)::int)) AS page FROM counts)
    SELECT bounds.*, payload.data FROM bounds LEFT JOIN LATERAL (
      SELECT d.data, m.at, m.id FROM (SELECT id, at FROM matched ORDER BY at DESC,id DESC
      LIMIT $10 OFFSET ((bounds.page-1)::bigint*$10)) m JOIN app_docs d
      ON d.collection='threads' AND d.merchant_id=$1 AND d.id=m.id) payload ON true
    ORDER BY payload.at DESC,payload.id DESC`;
  const { rows } = await db.query(query, [
    mid,
    f.status,
    f.text,
    f.tag,
    f.priority,
    f.assignee,
    f.overdue,
    now.toISOString(),
    page,
    PAGE_SIZE,
    phoneFragment,
    canLookup,
  ]);
  return {
    total: Number(rows[0].total),
    page: Number(rows[0].page),
    rows: rows.flatMap((r) => (r.data ? [r.data as Thread] : [])),
  };
}

export async function serviceReport(mid: string, now = new Date()) {
  const db = getStore();
  if (db.mode === 'postgres') {
    const { rows } = await (
      await supportDatabase()
    ).query(
      `SELECT
      count(*) FILTER (WHERE data->>'status'='open')::int AS open,
      count(*) FILTER (WHERE data->>'status'='closed')::int AS closed,
      count(*) FILTER (WHERE data->>'status'='open' AND data->>'dueAt' <= $2)::int AS overdue,
      round(avg(extract(epoch FROM ((data->>'firstResponseAt')::timestamptz-at))/60))::int AS response,
      round(avg(extract(epoch FROM ((data->>'resolvedAt')::timestamptz-at))/60) FILTER (WHERE data->>'status'='closed'))::int AS resolution
      FROM app_docs WHERE collection='threads' AND merchant_id=$1`,
      [mid, now.toISOString()],
    );
    return rows[0] as Report;
  }
  const rows = (await db.list<Thread>('threads', { merchantId: mid, limit: Number.MAX_SAFE_INTEGER })).map(
    (r) => r.data,
  );
  const closed = rows.filter((t) => t.status === 'closed');
  const avg = (values: number[]) =>
    values.length ? Math.round(values.reduce((n, v) => n + v, 0) / values.length / 60000) : null;
  const minutes = (t: Thread, end?: string | null) =>
    end ? [Date.parse(end) - Date.parse(t.createdAt)] : [];
  return {
    open: rows.length - closed.length,
    closed: closed.length,
    overdue: rows.filter((t) => t.status === 'open' && t.dueAt && t.dueAt <= now.toISOString()).length,
    response: avg(rows.flatMap((t) => minutes(t, t.firstResponseAt))),
    resolution: avg(closed.flatMap((t) => minutes(t, t.resolvedAt))),
  };
}
export interface Report {
  open: number;
  closed: number;
  overdue: number;
  response: number | null;
  resolution: number | null;
}

export async function inboxScreen(mid: string, f: Filters, page: number, canLookup: boolean) {
  const [result, report, views] = await Promise.all([
    inboxPage(mid, f, page, new Date(), canLookup),
    serviceReport(mid),
    getStore().list<InboxView>('inbox_views', { merchantId: mid, limit: 100 }),
  ]);
  const customerIds = new Set(
    result.rows
      .filter((t) => canLookup && t.status === 'open')
      .map((t) => t.cloverCustomerId)
      .filter((id): id is string => !!id),
  );
  const contexts = new Map<
    string,
    { last: Awaited<ReturnType<typeof lastOrder>>; orderUnavailable: boolean }
  >();
  // Limit each inbox render to Clover's five concurrent reads per token.
  const ids = [...customerIds];
  for (let start = 0; start < ids.length; start += 5) {
    await Promise.all(
      ids.slice(start, start + 5).map(async (id) => {
        try {
          contexts.set(id, { last: await lastOrder(mid, id), orderUnavailable: false });
        } catch {
          contexts.set(id, { last: null, orderUnavailable: true });
        }
      }),
    );
  }
  const rows = result.rows.map((thread) => ({
    ...threadForViewer(thread, canLookup),
    ...((thread.status === 'open' && thread.cloverCustomerId
      ? contexts.get(thread.cloverCustomerId)
      : undefined) ?? { last: null, orderUnavailable: false }),
  }));
  const visibleViews = views.filter((d) => visibleView(d.data, canLookup));
  return { ...result, rows, report, views: visibleViews.map((d) => ({ id: d.id, ...d.data })) };
}
