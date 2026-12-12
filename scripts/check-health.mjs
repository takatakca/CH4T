import { parseArgs } from 'node:util';

// Docker calls the loopback endpoint. Operators can check the public endpoint and
// pin its release to the full GitHub commit they intended to deploy.
async function check() {
  const { values } = parseArgs({
    options: {
      container: { type: 'boolean' },
      live: { type: 'boolean' },
      commit: { type: 'string' },
    },
  });
  if (values.container && (values.live || values.commit !== undefined)) return 'Invalid combination of health checks.';
  if (values.commit !== undefined && !/^[0-9a-f]{40}$/.test(values.commit)) return 'Expected a full Git commit SHA.';

  const port = process.env.PORT || '3000';
  if (!values.live && (!/^\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535)) return 'Invalid local port.';
  const url = values.live ? 'https://ch4t.on2go.ca/api/health' : `http://127.0.0.1:${port}/api/health`;
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(4000) });
  if (response.status !== 200) return 'Health endpoint did not return HTTP 200.';
  const body = await response.json();
  if (body?.app !== 'ch4t' || body.cloverAppId !== 'RGE4PFGC9SR7C') return 'Unexpected application identity.';
  if (body.ok !== true || body.storage !== 'ok' || body.storageMode !== 'postgres') return 'PostgreSQL readiness failed.';
  if (!Array.isArray(body.missing)) return 'Missing configuration report.';
  if (values.container && body.missing.length === 1 && body.missing[0] === 'CLOVER_WEBHOOK_AUTH') {
    // Clover supplies this value after it can reach the public verification callback.
    console.info('CH4T is accepting the initial Clover webhook verification.');
    return;
  }
  if (body.missing.length > 0) return 'Clover configuration is incomplete.';
  if (values.commit !== undefined && body.commit !== values.commit) return 'Deployed commit differs from the expected SHA.';
  if (!values.container) console.info(values.commit ? 'CH4T health and commit verified.' : 'CH4T health verified.');
}

try {
  const failure = await check();
  if (failure) {
    console.error(failure);
    process.exitCode = 1;
  }
} catch {
  // Avoid echoing the response, arguments, or runtime configuration into container logs.
  console.error('CH4T health check could not complete.');
  process.exitCode = 1;
}
