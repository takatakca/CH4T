import { readOnlyMerchants, type Tier } from '../app';
import { allowed, getPolicy } from '../core/access';
import { requireMerchant, type MerchantCtx } from '../core/guard';
import { fail } from '../core/http';
import { sessionFromRequest } from '../core/session';

type Action = 'support.lookup' | 'support.threads' | 'support.templates';

// An action can write an audit entry even on refusal. Live Clover reads may
// also refresh stored credentials. Protected accounts keep local reads only.
export async function requireSupportAction(req: Request, need: Tier, action: Action) {
  const session = sessionFromRequest(req);
  if (session && readOnlyMerchants().has(session.merchantId))
    return fail('Marchand en lecture seule. / Read-only merchant.', 403);
  return requireMerchant(req, need, { action });
}

export async function mayLookup(c: MerchantCtx) {
  return (
    !readOnlyMerchants().has(c.merchantId) && allowed(await getPolicy(c.merchantId), c.role, 'support.lookup')
  );
}
