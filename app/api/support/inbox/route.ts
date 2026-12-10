import crypto from 'node:crypto';
import { readOnlyMerchants } from '@/lib/app';
import { isCtx, requireMerchant } from '@/lib/core/guard';
import { ok, fail, readJson } from '@/lib/core/http';
import { getStore } from '@/lib/core/store';
import { filters, inboxScreen } from '@/lib/domain/inbox';
import { triage } from '@/lib/domain/triage';

export const dynamic = 'force-dynamic';
export async function POST(req: Request) {
  const input = await readJson(req);
  if (!input) return fail('JSON body required.');
  const read = input.action === 'search';
  const c = await requireMerchant(req, 'base', read ? {} : { action: 'support.threads' });
  if (!isCtx(c)) return c;
  const mid = c.merchantId;
  if (!read && readOnlyMerchants().has(mid)) return fail('Read-only merchant.', 403);
  const f = filters(input.filters ?? {});
  const store = getStore();
  if (read) return ok(await inboxScreen(mid, f, input.page));
  if (input.action === 'saveView') {
    const name = typeof input.name === 'string' ? input.name.trim().slice(0, 60) : '';
    if (!name) return fail('Give the view a name.');
    await store.put('inbox_views', crypto.randomUUID(), mid, { name, filters: f });
    return ok();
  }
  if (input.action === 'removeView') {
    const id = String(input.id);
    const row = await store.get('inbox_views', id);
    if (!row || row.merchantId !== mid) return fail('View not found.', 404);
    await store.remove('inbox_views', id);
    return ok();
  }
  if (input.action !== 'edit' || typeof input.id !== 'string') return fail('Unknown action.');
  const result = await triage(mid, input.id, input, c.actor, c.verified);
  return result.ok ? ok() : fail(result.error, result.status);
}
