import { requireSupportAction, mayLookup } from '@/lib/domain/support-access';
import crypto from 'node:crypto';
import { isCtx, requireMerchant } from '@/lib/core/guard';
import { ok, fail, readJson } from '@/lib/core/http';
import { getStore } from '@/lib/core/store';
import { filters, inboxScreen, visibleView, type InboxView } from '@/lib/domain/inbox';
import { customerHistoryPage } from '@/lib/domain/orders';
import type { Thread } from '@/lib/domain/support';
import { triage } from '@/lib/domain/triage';

export const dynamic = 'force-dynamic';
export async function POST(req: Request) {
  const input = await readJson(req);
  if (!input) return fail('JSON body required.');
  if (input.action === 'history') {
    const c = await requireSupportAction(req, 'premium', 'support.lookup');
    if (!isCtx(c)) return c;
    const thread = await getStore().get<Thread>('threads', String(input.id));
    if (!thread || thread.merchantId !== c.merchantId || !thread.data.cloverCustomerId)
      return fail('Thread not found.', 404);
    const offset = input.offset ?? 0;
    if (!Number.isSafeInteger(offset) || offset < 0 || offset > 2147483500) return fail('Invalid offset.');
    try {
      return ok(await customerHistoryPage(c.merchantId, thread.data.cloverCustomerId, offset));
    } catch {
      return fail('Historique Clover indisponible / Clover history unavailable.', 503);
    }
  }
  const read = input.action === 'search';
  const handoff = input.action === 'edit' && input.workflow === 'handoff';
  const c = read
    ? await requireMerchant(req)
    : await requireSupportAction(req, handoff ? 'premium' : 'base', 'support.threads');
  if (!isCtx(c)) return c;
  const mid = c.merchantId;
  const f = filters(input.filters ?? {});
  const store = getStore();
  if (read) return ok(await inboxScreen(mid, f, input.page, await mayLookup(c)));
  if (input.action === 'saveView') {
    const name = typeof input.name === 'string' ? input.name.trim().slice(0, 60) : '';
    if (!name) return fail('Give the view a name.');
    await store.put('inbox_views', crypto.randomUUID(), mid, {
      name,
      filters: f,
      subjectOnly: !(await mayLookup(c)),
    });
    return ok();
  }
  if (input.action === 'removeView') {
    const id = String(input.id);
    const row = await store.get<InboxView>('inbox_views', id);
    if (!row || row.merchantId !== mid || !visibleView(row.data, await mayLookup(c)))
      return fail('View not found.', 404);
    await store.remove('inbox_views', id);
    return ok();
  }
  if (input.action !== 'edit' || typeof input.id !== 'string') return fail('Unknown action.');
  const result = await triage(mid, input.id, input, c.actor, c.verified);
  return result.ok ? ok() : fail(result.error, result.status);
}
