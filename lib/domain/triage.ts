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
  const handoff = input.workflow === 'handoff';
  const note = typeof input.note === 'string' ? input.note.trim() : '';
  if (
    handoff &&
    (!note || note.length > 2000 || typeof input.employeeId !== 'string' || !input.employeeId.trim())
  ) {
    return {
      ok: false,
      status: 400,
      error:
        'Indiquez le destinataire et une note de transfert de 1 à 2 000 caractères. / Enter a recipient and a handoff note of 1 to 2,000 characters.',
    };
  }
  let assignee: { id: string; name: string } | null | undefined;
  if (input.employeeId !== undefined) {
    if (!verified)
      return {
        ok: false,
        status: 403,
        error:
          'Faites confirmer votre rôle par Clover avant l’assignation. / Verify your role with Clover before assignment.',
      };
    const employeeId = String(input.employeeId).trim();
    if (!employeeId) assignee = null;
    else {
      if (!/^[a-z0-9]{8,20}$/i.test(employeeId))
        return {
          ok: false,
          status: 400,
          error:
            'Utilisez un identifiant employé Clover de 8 à 20 lettres ou chiffres. / Enter a Clover employee ID with 8 to 20 letters or digits.',
        };
      const employee = await cloverGet(mid, mpath(mid, '/employees/' + encodeURIComponent(employeeId)));
      if (!employee.ok || employee.json?.id !== employeeId || !roleFromClover(employee.json)) {
        return {
          ok: false,
          status: 422,
          error:
            'Vérifiez l’identifiant de l’employé chez ce marchand. / Check the employee ID for this merchant.',
        };
      }
      assignee = { id: employeeId, name: String(employee.json.name || employeeId).slice(0, 60) };
    }
  }
  return updateThread(mid, id, version, (t) => {
    const now = new Date().toISOString();
    if (handoff) {
      if (t.status !== 'open' || (input.status !== undefined && input.status !== 'open'))
        throw new Error(
          'Le dossier doit rester ouvert pendant le transfert. / Keep the case open during a handoff.',
        );
      if (!assignee || assignee.id === t.assignee?.id)
        throw new Error('Choisissez un nouveau responsable. / Choose a new assignee.');
      // Keep the existing case and its access controls. Never copy the customer or order into a note.
      t.notes.push({
        text: note,
        by: actor.slice(0, 60),
        at: now,
        handoff: { previous: t.assignee?.name ?? null, recipient: assignee.name },
      });
    } else if (note) {
      t.notes.push({ text: note.slice(0, 2000), by: actor.slice(0, 60), at: now });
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
        throw new Error(
          'Utilisez au plus 12 étiquettes de 40 caractères chacune. / Use up to 12 tags of 40 characters each.',
        );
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
      const tags = [...new Set([...(t.tags ?? []), 'suivi'])];
      if (tags.length > 12) {
        throw new Error(
          'Libérez une des 12 étiquettes pour ajouter « suivi ». / Free one of the 12 tags to add “suivi”.',
        );
      }
      t.priority = 'urgent';
      t.tags = tags;
      t.dueAt = new Date(Date.now() + 86400000).toISOString();
    } else if (!handoff && input.workflow && input.workflow !== 'none') throw new Error('Unknown workflow.');
    if (input.responseRecorded === true && !t.firstResponseAt) t.firstResponseAt = now;
    if (input.status !== undefined && input.status !== t.status) {
      if (input.status !== 'open' && input.status !== 'closed') throw new Error('Invalid status.');
      t.status = input.status;
      t.resolvedAt = t.status === 'closed' ? now : null;
    }
  });
}
