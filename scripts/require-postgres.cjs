// Loaded by both production start commands before Next can accept a request.
if (!process.env.DATABASE_URL?.trim()) {
  throw new Error('CH4T requires DATABASE_URL at startup.');
}

// Keep the accepted formats in sync with lib/core/crypto.ts. A 32-byte key
// uses 64 hex digits or 43 base64 digits and one optional padding character.
const tokenKey = (process.env.TOKEN_ENCRYPTION_KEY ?? '').trim();
const hexKey = /^[0-9a-f]{64}$/i.test(tokenKey);
const base64Key = /^[a-zA-Z0-9+/_-]{43}=?$/.test(tokenKey.replace(/[\t\n\r ]/g, ''));
if (!hexKey && !base64Key) {
  throw new Error('CH4T requires a 32-byte TOKEN_ENCRYPTION_KEY in hex or base64.');
}

if ((process.env.SESSION_SECRET ?? '').trim().length < 32) {
  throw new Error('CH4T requires a SESSION_SECRET of at least 32 characters.');
}
if ((process.env.ADMIN_TOKEN ?? '').trim().length < 24) {
  throw new Error('CH4T requires an ADMIN_TOKEN of at least 24 characters.');
}
