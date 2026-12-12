import { Pool } from 'pg';
import { getStore } from '../core/store';
import type { Thread } from './support';

let pool: Pool | undefined;
let connection: string | undefined;

export async function supportDatabase() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) throw new Error('PostgreSQL connection required.');
  if (!pool || connection !== url) {
    if (pool) await pool.end();
    pool = new Pool({ connectionString: url, max: 4, allowExitOnIdle: true });
    connection = url;
  }
  // The kit owns app_docs and initializes it lazily.
  await getStore().getKv('health');
  return pool;
}

type EditResult = { ok: true } | { ok: false; error: string; status: number };
const memoryQueues = new Map<string, Promise<unknown>>();

/** Existing callers can append without a version. Edits from the dashboard must match the displayed revision. */
export async function updateThread(
  mid: string,
  id: string,
  version: number | undefined,
  edit: (t: Thread) => void,
): Promise<EditResult> {
  const conflict = {
    ok: false,
    status: 409,
    error: 'Dossier modifié. Rechargez-le. / Thread changed. Reload it.',
  } as const;
  const missing = { ok: false, status: 404, error: 'Thread not found.' } as const;
  const store = getStore();
  const apply = (t: Thread): EditResult => {
    const current = t.version ?? 0;
    if (version !== undefined && current !== version) return conflict;
    try {
      edit(t);
    } catch (error) {
      return { ok: false, status: 400, error: error instanceof Error ? error.message : 'Invalid edit.' };
    }
    t.version = current + 1;
    t.updatedAt = new Date().toISOString();
    return { ok: true };
  };
  if (store.mode === 'memory') {
    const key = JSON.stringify([mid, id]);
    const work = (memoryQueues.get(key) ?? Promise.resolve())
      .catch(() => {})
      .then(async () => {
        const row = await store.get<Thread>('threads', id);
        if (!row || row.merchantId !== mid) return missing;
        const result = apply(row.data);
        if (result.ok) await store.put('threads', id, mid, row.data, row.at);
        return result;
      });
    memoryQueues.set(key, work);
    try {
      return await work;
    } finally {
      if (memoryQueues.get(key) === work) memoryQueues.delete(key);
    }
  }
  const db = await supportDatabase();
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query<{ data: Thread }>(
      "SELECT data FROM app_docs WHERE collection='threads' AND merchant_id=$1 AND id=$2 FOR UPDATE",
      [mid, id],
    );
    const row = rows[0];
    const result = row ? apply(row.data) : missing;
    if (row && result.ok)
      await client.query(
        "UPDATE app_docs SET data=$3, updated_at=now() WHERE collection='threads' AND merchant_id=$1 AND id=$2",
        [mid, id, JSON.stringify(row.data)],
      );
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
