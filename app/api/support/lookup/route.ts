import { requireSupportAction } from '@/lib/domain/support-access';
import { isCtx } from '@/lib/core/guard';
import { fail, ok, readJson } from '@/lib/core/http';
import { normalizePhone } from '@/lib/core/phone';
import { CustomerLookupError, findCustomer, lastOrder } from '@/lib/domain/support';

export const dynamic = 'force-dynamic';

// The Clover customer behind a phone number and their last order (support.lookup).
// POST { phone } keeps the number out of addresses and logs; GET ?phone= stays for older callers.
async function lookup(req: Request, raw: unknown) {
  const c = await requireSupportAction(req, 'base', 'support.lookup');
  if (!isCtx(c)) return c;
  const phone = normalizePhone(raw);
  if (!phone) return fail('Phone number is not valid.');
  let cust;
  try {
    cust = await findCustomer(c.merchantId, phone);
  } catch (error) {
    if (error instanceof CustomerLookupError) return fail(error.message, error.status);
    return fail('Répertoire Clover indisponible. Réessayez. / Clover directory unavailable. Retry.', 503);
  }
  if (!cust) return ok({ customer: null, lastOrder: null });
  try {
    return ok({ customer: cust, lastOrder: await lastOrder(c.merchantId, cust.id) });
  } catch {
    return fail(
      'Historique Clover indisponible ou en cours de lecture. Réessayez. / Clover history unavailable or loading. Retry.',
      503,
    );
  }
}

export async function POST(req: Request) {
  return lookup(req, (await readJson(req))?.phone);
}

export async function GET(req: Request) {
  return lookup(req, new URL(req.url).searchParams.get('phone'));
}
