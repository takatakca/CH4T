// Loaded by both production start commands before Next can accept a request.
if (!process.env.DATABASE_URL?.trim()) {
  throw new Error('CH4T requires DATABASE_URL at startup.');
}
