import { orderActivity, orderIndexGeneration } from './order-activity';
import { cloverGet, mpath } from '../clover/api';

export interface OrderSummary {
  id: string;
  createdTime: number;
  totalCents: number | null;
  state: string | null;
  lastActivityAt?: string;
}
interface CloverOrder {
  id?: string;
  createdTime?: number;
  total?: number;
  state?: string;
  customers?: { elements?: { id?: string }[] };
}
const PAGE_SIZE = 100;
// Match the timestamp accepted for order details and activity. An invalid date
// must not displace the latest usable order in the merchant index.
function isOrderTime(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 && value <= 8.64e15;
}

// Validate the whole page before advancing the offset or mutating the shared index.
// A retry must never inherit a partial result from a rejected page.
function validOrderRow(order: CloverOrder): boolean {
  if (!order || typeof order.id !== 'string' || !order.id.trim()) return false;
  if (order.customers == null) return true;
  const customers = order.customers.elements;
  return Array.isArray(customers) && customers.every((c) => c && typeof c.id === 'string' && !!c.id.trim());
}

async function orderPage(mid: string, offset: number) {
  const r = await cloverGet<{ elements?: CloverOrder[] }>(mid, mpath(mid, '/orders'), {
    expand: 'customers',
    limit: PAGE_SIZE,
    offset,
  });
  const page = r.json?.elements;
  if (!r.ok || !Array.isArray(page) || page.length > PAGE_SIZE || !page.every(validOrderRow))
    throw new Error('Clover order history is unavailable.');
  return page;
}
export async function customerHistoryPage(mid: string, customerId: string, offset: number) {
  const page = await orderPage(mid, offset);
  const orders: OrderSummary[] = [];
  for (const o of page)
    if (o.id && isOrderTime(o.createdTime) && o.customers?.elements?.some((c) => c.id === customerId)) {
      orders.push({
        id: o.id,
        createdTime: o.createdTime,
        totalCents: Number.isSafeInteger(o.total) ? o.total! : null,
        state: typeof o.state === 'string' ? o.state : null,
      });
    }
  const activity = await orderActivity(
    mid,
    orders.map((o) => o.id),
  );
  for (const order of orders) order.lastActivityAt = activity.get(order.id);
  return { orders, nextOffset: page.length === PAGE_SIZE ? offset + PAGE_SIZE : null };
}

// Clover's customer resource does not document an orders expansion. Build a short-lived
// merchant-local index from the orders collection, retaining only the newest reference per customer.
type OrderIndex = {
  generation: string | null;
  latest: Map<string, { id: string; at: number }>;
  offset: number;
  ready: boolean;
  touched: number;
  completedAt: number;
  loading?: Promise<void>;
};
const indexes = new Map<string, OrderIndex>();
// One shared read for the simultaneous customer lookups of an inbox render. A subsequent
// request must observe the database again, even if an earlier request is still scanning Clover.
const generationReads = new Map<string, Promise<string | null>>();
function generationForLookup(mid: string) {
  const pending = generationReads.get(mid);
  if (pending) return pending;
  const read = orderIndexGeneration(mid);
  generationReads.set(mid, read);
  queueMicrotask(() => generationReads.delete(mid));
  return read;
}
const ttl = 300000;
export const clearOrderIndexes = () => indexes.clear();

async function advanceIndex(mid: string, index: OrderIndex) {
  // Bound upstream calls per refresh. Large merchants resume at the next offset.
  for (let i = 0; i < 5; i++) {
    const page = await orderPage(mid, index.offset);
    for (const o of page) {
      if (!o.id || !isOrderTime(o.createdTime)) continue;
      for (const c of o.customers?.elements ?? []) {
        if (!c.id) continue;
        const prev = index.latest.get(c.id);
        if (!prev || o.createdTime > prev.at || (o.createdTime === prev.at && o.id > prev.id))
          index.latest.set(c.id, { id: o.id, at: o.createdTime });
      }
    }
    index.offset += page.length;
    if (page.length < PAGE_SIZE) {
      index.ready = true;
      index.completedAt = Date.now();
      return;
    }
  }
}
export async function latestOrderId(mid: string, customerId: string) {
  const generation = await generationForLookup(mid);
  const now = Date.now();
  for (const [key, entry] of indexes) {
    if (!entry.loading && now - (entry.ready ? entry.completedAt : entry.touched) > ttl) indexes.delete(key);
  }
  let entry = indexes.get(mid);
  if (!entry || entry.generation !== generation) {
    entry = { generation, latest: new Map(), offset: 0, ready: false, touched: now, completedAt: 0 };
    indexes.set(mid, entry);
  }
  entry.touched = now;
  if (!entry.ready || entry.loading) {
    const current = entry;
    current.loading ??= advanceIndex(mid, current)
      .then(async () => {
        if ((await orderIndexGeneration(mid)) !== generation) {
          if (indexes.get(mid) === current) indexes.delete(mid);
          throw new Error('Clover order history changed during lookup. Refresh to retry.');
        }
      })
      .finally(() => {
        current.loading = undefined;
      });
    await current.loading;
  }
  if (!entry.ready) throw new Error('Clover history is still loading. Refresh to continue.');
  return entry.latest.get(customerId)?.id ?? null;
}
