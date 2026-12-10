import { cloverGet, mpath } from '../clover/api';
import { roleFromClover } from '../core/roles';
import { updateThread } from './thread-store';

export async function triage(
  mid: string,
  id: string,
  input: Record<string, unknown>,
  actor: string,
  verified: boolean,
) {
  const version = input.version;
  if (typeof version !== 'number' || !Number.isSafeInteger(version) || version < 0) {
    return { ok: false, status: 400, error: 'A thread version is required.' };
  }
  let assignee: { id: string; name: string } | null | undefined;
  if (input.employeeId !== undefined) {
    if (!verified) return { ok: false, status: 403, error: 'Clover must confirm your role before assignment.' };
    const employeeId = String(input.employeeId).trim();
    if (!employeeId) assignee = null;
    else {
      if (!/^[a-z0-9]{8,20}$/i.test(employeeId)) return { ok: false, status: 400, error: 'Invalid employee ID.' };
      const employee = await cloverGet(mid, mpath(mid, '/employees/' + encodeURIComponent(employeeId)));
      if (!employee.ok || employee.json?.id !== employeeId || !roleFromClover(employee.json)) {
        return { ok: false, status: 422, error: 'Clover did not confirm this employee for this merchant.' };
      }
      assignee = { id: employeeId, name: String(employee.json.name || employeeId).slice(0, 60) };
    }
  }
  return updateThread(mid, id, version, (t) => {
    const now = new Date().toISOString();
    if (typeof input.note === 'string' && input.note.trim()) {
      t.notes.push({ text: input.note.trim().slice(0, 2000), by: actor.slice(0, 60), at: now });
    }
    if (input.priority !== undefined) {
      if (input.priority !== 'normal' && input.priority !== 'urgent') throw new Error('Invalid priority.');
      t.priority = input.priority;
    }
    if (input.tags !== undefined) {
      if (typeof input.tags !== 'string') throw new Error('Invalid tags.');
      const tags = [
        ...new Set(
          input.tags
            .split(',')
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean),
        ),
      ];
      if (tags.length > 12 || tags.some((s) => s.length > 40))
        throw new Error('Maximum 12 tags of 40 characters.');
      t.tags = tags;
    }
    if (assignee !== undefined) t.assignee = assignee;
    if (input.dueAt !== undefined) {
      if (input.dueAt === '') t.dueAt = null;
      else if (typeof input.dueAt === 'string' && Number.isFinite(Date.parse(input.dueAt)))
        t.dueAt = new Date(input.dueAt).toISOString();
      else throw new Error('Invalid deadline.');
    }
    if (input.workflow === 'follow-up') {
      t.priority = 'urgent';
      t.tags = [...new Set([...(t.tags ?? []), 'suivi'])];
      t.dueAt = new Date(Date.now() + 86400000).toISOString();
    } else if (input.workflow && input.workflow !== 'none') throw new Error('Unknown workflow.');
    if (input.responseRecorded === true && !t.firstResponseAt) t.firstResponseAt = now;
    if (input.status !== undefined && input.status !== t.status) {
      if (input.status !== 'open' && input.status !== 'closed') throw new Error('Invalid status.');
      t.status = input.status;
      t.resolvedAt = t.status === 'closed' ? now : null;
    }
  });
}
