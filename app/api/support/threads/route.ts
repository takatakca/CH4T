import { requireSupportAction, mayLookup } from '@/lib/domain/support-access';
import { isCtx, requireMerchant } from '@/lib/core/guard';
import { fail, ok, readJson } from '@/lib/core/http';
import { addNote, listThreads, openThread, threadForViewer } from '@/lib/domain/support';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const c = await requireMerchant(req);
  if (!isCtx(c)) return c;
  const canLookup = await mayLookup(c);
  return ok({ threads: (await listThreads(c.merchantId)).map((t) => threadForViewer(t, canLookup)) });
}

// Open: { phone, subject, note? } · Note / close: { threadId, note?, close? }. Internal only: nothing is sent.
export async function POST(req: Request) {
  const c = await requireSupportAction(req, 'base', 'support.threads');
  if (!isCtx(c)) return c;
  const b = await readJson(req);
  if (!b) return fail('JSON body required');
  const by = c.actor; // the signed-in person, never a name typed for someone else
  if (b.threadId) { const r = await addNote(c.merchantId, String(b.threadId), b.note, by, b.close === true || b.close === 'true'); return r.ok ? ok() : fail(r.error ?? 'Not saved'); }
  const canLookup = await mayLookup(c);
  const r = await openThread(c.merchantId, { phone: b.phone, subject: b.subject, note: b.note, by }, canLookup);
  return r.ok ? ok({ thread: r.thread }) : fail(r.error, r.status ?? 400);
}
