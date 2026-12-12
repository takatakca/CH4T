import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

// Synthetic bytes producing both punctuation characters in the base64 alphabet.
const key = Buffer.from(Array.from({ length: 32 }, (_, i) => 255 - i));
const config: NodeJS.ProcessEnv = {
  NODE_ENV: 'production',
  DATABASE_URL: 'postgres://localhost/ch4t_startup_fixture',
  TOKEN_ENCRYPTION_KEY: key.toString('hex'),
  SESSION_SECRET: 's'.repeat(32),
  ADMIN_TOKEN: 'a'.repeat(24),
};

function start(overrides: Record<string, string | undefined>) {
  const result = spawnSync(
    process.execPath,
    ['--require', './scripts/require-postgres.cjs', '-e', 'console.log("entry reached")'],
    { encoding: 'utf8', env: { ...config, ...overrides } },
  );
  if (result.error) throw result.error;
  return result;
}

describe('production process startup', () => {
  it.each([
    ['hex', key.toString('hex').toUpperCase()],
    ['base64', key.toString('base64')],
    ['unpadded base64url', key.toString('base64url')],
  ])('starts with a valid %s key before Clover issues its webhook secret', (_, value) => {
    const result = start({ TOKEN_ENCRYPTION_KEY: value });
    expect(result.status).toBe(0);
    expect(result.stdout.trim()).toBe('entry reached');
    expect(result.stderr).toBe('');
  });

  it.each(['DATABASE_URL', 'TOKEN_ENCRYPTION_KEY', 'SESSION_SECRET', 'ADMIN_TOKEN'])(
    'stops before serving when %s is absent',
    (name) => {
      const result = start({ [name]: undefined });
      expect(result.status).toBe(1);
      expect(result.stdout).toBe('');
      expect(result.stderr).toContain(name);
    },
  );

  it.each([
    ['TOKEN_ENCRYPTION_KEY', key.subarray(1).toString('base64')],
    ['TOKEN_ENCRYPTION_KEY', key.toString('base64') + '*'],
    ['SESSION_SECRET', '  ' + 's'.repeat(31) + '  '],
    ['ADMIN_TOKEN', '  ' + 'a'.repeat(23) + '  '],
  ])('rejects an invalid %s without echoing its value', (name, value) => {
    const result = start({ [name]: value });
    expect(result.status).toBe(1);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain(name);
    expect(result.stderr).not.toContain(value.trim());
  });
});
