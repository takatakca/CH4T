import { execFile } from 'node:child_process';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const sha = '1234567890abcdef1234567890abcdef12345678';
const healthy = { app: 'ch4t', cloverAppId: 'RGE4PFGC9SR7C', ok: true, storage: 'ok', storageMode: 'postgres', missing: [], commit: sha };
let status: number;
let body: string;
const server = createServer((req, res) => {
  if (req.url === '/redirected') {
    res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(healthy));
    return;
  }
  if (req.method !== 'GET' || req.url !== '/api/health') {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(status, { 'content-type': 'application/json', ...(status === 302 ? { location: '/redirected' } : {}) }).end(body);
});
let port: string;
beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  port = String((server.address() as AddressInfo).port);
});
afterAll(() => new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
beforeEach(() => { status = 200; body = JSON.stringify(healthy); });

function probe(...args: string[]) {
  return new Promise<{code: number | string; output: string}>((resolve, reject) => {
    execFile(process.execPath, ['scripts/check-health.mjs', ...args], { env: { PORT: port, NODE_ENV: 'test' }, encoding: 'utf8' }, (error, stdout, stderr) => {
      if (error && typeof error.code !== 'number') { reject(error); return; }
      resolve({ code: error?.code ?? 0, output: stdout + stderr });
    });
  });
}

describe('CH4T health probe', () => {
  it('accepts a complete response and checks the exact approved release when requested', async () => {
    expect((await probe('--container')).code).toBe(0);
    expect((await probe('--commit', sha)).code).toBe(0);
    expect((await probe('--commit', 'a'.repeat(40))).code).toBe(1);
    body = JSON.stringify({ ...healthy, commit: null });
    expect((await probe('--commit', sha)).code).toBe(1);
  });

  it('permits only the initial Clover verification in container mode', async () => {
    body = JSON.stringify({ ...healthy, missing: ['CLOVER_WEBHOOK_AUTH'] });
    expect((await probe('--container')).code).toBe(0);
    expect((await probe()).code).toBe(1);
    expect((await probe('--commit', sha)).code).toBe(1);
    body = JSON.stringify({ ...healthy, missing: ['CLOVER_WEBHOOK_AUTH', 'APP_BASE_URL'] });
    expect((await probe('--container')).code).toBe(1);
  });

  it.each([
    ['wrong app', {app: 'unrelated'}],
    ['wrong Clover identity', {cloverAppId: 'unrelated'}],
    ['unhealthy application', {ok:false}],
    ['unavailable database', {storage:'down'}],
    ['memory storage', {storageMode:'memory'}],
    ['missing configuration report', {missing:null}],
  ])('rejects HTTP 200 with %s', async (_, change) => {
    body = JSON.stringify({ ...healthy, ...change });
    expect((await probe('--container')).code).toBe(1);
  });

  it('rejects a malformed body, a redirect and a non-200 status without logging the payload', async () => {
    body = '<html>untrusted-response-text</html>';
    const malformed = await probe();
    expect(malformed.code).toBe(1);
    expect(malformed.output).not.toContain('untrusted-response-text');
    body = JSON.stringify(healthy);
    status = 302;
    expect((await probe()).code).toBe(1);
    status = 503;
    expect((await probe()).code).toBe(1);
  });
});
