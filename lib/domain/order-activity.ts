import { createHash, randomUUID } from 'node:crypto';
import { readOnlyMerchants, tierAtLeast } from '../app';
import { getMerchant, merchantTier } from '../clover/oauth';
import { getStore } from '../core/store';
import type { CloverEvent } from '../hooks';
import { supportDatabase } from './thread-store';

// One timestamp per merchant/order. Clover's generic UPDATE does not specify a fulfilment state.
const collection = 'support_order_activity';
const key = (merchant: string, order: string) =>
  createHash('sha256')
    .update(JSON.stringify([merchant, order]))
    .digest('hex');
let memoryWrite = Promise.resolve();

const generationKey = (mid: string) => `m:${mid}:support:order-index-generation`;
export function orderIndexGeneration(mid: string) {
  return getStore().getKv<string>(generationKey(mid));
}

export async function recordOrderActivity(event: CloverEvent) {
  if (
    event.prefix !== 'O' ||
    !['CREATE', 'UPDATE', 'DELETE'].includes(event.type) ||
    !event.objectId ||
    event.ts === null ||
    !Number.isSafeInteger(event.ts) ||
    event.ts <= 0 ||
    event.ts > 8.64e15 ||
    readOnlyMerchants().has(event.merchantId)
  )
    return;

  const merchant = await getMerchant(event.merchantId);
  if (merchant?.status !== 'active') return;
  // Every tier shows the latest order. Use an opaque marker, independent of event timestamps and delivery order.
  const store = getStore();
  await store.setKv(generationKey(event.merchantId), randomUUID());
  if (event.type === 'DELETE' || !tierAtLeast(merchantTier(merchant), 'premium')) return;
  const id = key(event.merchantId, event.objectId);
  const at = new Date(event.ts).toISOString();
  if (store.mode === 'postgres') {
    const db = await supportDatabase();
    await db.query(
      `INSERT INTO app_docs (collection,id,merchant_id,at,data) VALUES ($1,$2,$3,$4,'{}')
       ON CONFLICT (collection,id) DO UPDATE SET at=EXCLUDED.at, updated_at=now()
       WHERE app_docs.merchant_id=EXCLUDED.merchant_id AND app_docs.at < EXCLUDED.at`,
      [collection, id, event.merchantId, at],
    );
    return;
  }
  const write = memoryWrite.then(async () => {
    const existing = await store.get(collection, id);
    if (!existing || (existing.merchantId === event.merchantId && Date.parse(existing.at) < event.ts!)) {
      await store.put(collection, id, event.merchantId, {}, at);
    }
  });
  memoryWrite = write.catch(() => {});
  await write;
}

// The caller obtains these IDs only from orders Clover currently associates with the customer of the authorized case.
export async function orderActivity(merchant: string, orders: string[]): Promise<Map<string, string>> {
  const ids = new Map(orders.map((order) => [key(merchant, order), order]));
  const found = new Map<string, string>();
  if (ids.size === 0) return found;
  const store = getStore();
  if (store.mode === 'postgres') {
    const db = await supportDatabase();
    const result = await db.query<{ id: string; at: Date }>(
      'SELECT id,at FROM app_docs WHERE collection=$1 AND merchant_id=$2 AND id=ANY($3::text[])',
      [collection, merchant, [...ids.keys()]],
    );
    for (const row of result.rows) found.set(ids.get(row.id)!, row.at.toISOString());
  } else {
    for (const [id, order] of ids) {
      const doc = await store.get(collection, id);
      if (doc?.merchantId === merchant) found.set(order, doc.at);
    }
  }
  return found;
}
