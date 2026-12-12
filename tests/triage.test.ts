import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { getStore } from '@/lib/core/store';
import type { Thread } from '@/lib/domain/support';
import { triage } from '@/lib/domain/triage';

const merchant = 'TRIAGETEST';
const tags = Array.from({ length: 12 }, (_, i) => 'tag-' + i);

async function seed(id: string, initialTags: string[]) {
  const at = '2026-01-01T00:00:00.000Z';
  const thread: Thread = {
    id,
    subject: 'Workflow',
    phone: '+15145550100',
    status: 'open',
    customerName: null,
    cloverCustomerId: null,
    priority: 'normal',
    tags: initialTags,
    notes: [],
    version: 0,
    createdAt: at,
    updatedAt: at,
  };
  await getStore().put('threads', id, merchant, thread, at);
  return thread;
}

describe('support triage', () => {
  beforeAll(() => {
    vi.stubEnv('DATABASE_URL', '');
  });
  afterAll(() => vi.unstubAllEnvs());

  it.each(['stored tags', 'edited tags'])('rejects follow-up atomically at twelve %s', async (source) => {
    const thread = await seed('overflow-' + source, source === 'stored tags' ? tags : []);
    const edit = {
      version: 0,
      workflow: 'follow-up',
      note: 'Pending note',
      dueAt: '2026-08-01',
      ...(source === 'edited tags' ? { tags: tags.join(',') } : {}),
    };
    const reply = await triage(merchant, thread.id, edit, 'Team', true);
    expect(reply).toMatchObject({
      ok: false,
      status: 400,
      error: expect.stringMatching(/12 étiquettes.+12 tags/),
    });
    expect((await getStore().get<Thread>('threads', thread.id))?.data).toEqual(thread);
  });

  it.each([false, true])('fits suivi into twelve tags (already tagged: %s)', async (alreadyTagged) => {
    const expectedTags = [...tags.slice(0, 11), 'suivi'];
    const thread = await seed('at-limit-' + alreadyTagged, alreadyTagged ? expectedTags : tags.slice(0, 11));
    expect(await triage(merchant, thread.id, { version: 0, workflow: 'follow-up' }, 'Team', true)).toEqual({
      ok: true,
    });
    expect((await getStore().get<Thread>('threads', thread.id))?.data).toMatchObject({
      tags: expectedTags,
      priority: 'urgent',
      version: 1,
      dueAt: expect.any(String),
    });
  });

  it('preserves the latest case fields when a pending note is submitted after review', async () => {
    const thread = await seed('review-note', []);
    const edit = (fields: Record<string, unknown>) => triage(merchant, thread.id, fields, 'Team', true);
    expect(await edit({ version: 0, tags: 'new', priority: 'urgent' })).toEqual({ ok: true });
    expect(await edit({ version: 0, priority: 'normal', note: 'Pending note' })).toMatchObject({
      status: 409,
    });
    const latest = await getStore().get<Thread>('threads', thread.id);
    expect(latest?.data.notes).toEqual([]);
    expect(await edit({ version: latest?.data.version, note: 'Pending note' })).toEqual({ ok: true });
    expect((await getStore().get<Thread>('threads', thread.id))?.data).toMatchObject({
      priority: 'urgent',
      tags: ['new'],
      version: 2,
      notes: [{ text: 'Pending note' }],
    });
  });
});
