'use client';

import styles from './Inbox.module.css';
import { useState, type FormEvent } from 'react';
import type { OrderSummary } from '@/lib/domain/orders';
import type { Filters, inboxScreen } from '@/lib/domain/inbox';

type Screen = Awaited<ReturnType<typeof inboxScreen>>;
type Row = Screen['rows'][number];
type Lang = 'fr' | 'en';
type Payload = Record<string, unknown>;
type CaseDraft = { note?: string; conflictVersion?: number; savedVersion?: number; error?: string };

class InboxRequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request(payload: Payload) {
  const response = await fetch('/api/support/inbox', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok) throw new InboxRequestError(response.status, data.error || 'HTTP ' + response.status);
  return data;
}

export function Inbox({
  canLookup,
  premium,
  initial,
  lang,
  closed,
  canEdit,
  verified,
}: {
  premium: boolean;
  initial: Screen;
  canLookup: boolean;
  lang: Lang;
  closed: boolean;
  canEdit: boolean;
  verified: boolean;
}) {
  const l = (fr: string, en: string) => (lang === 'fr' ? fr : en);
  const defaults: Filters = {
    status: closed ? 'closed' : 'open',
    text: '',
    tag: '',
    priority: '',
    assignee: '',
    overdue: false,
  };
  const [result, setResult] = useState(initial);
  const [draft, setDraft] = useState(defaults);
  const [active, setActive] = useState(defaults);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [viewName, setViewName] = useState('');
  const [selected, setSelected] = useState('');
  const [caseDrafts, setCaseDrafts] = useState<Record<string, CaseDraft>>({});
  async function run(filters: Filters, page: number, mutation?: Payload) {
    setBusy(true);
    setMessage('');
    try {
      if (mutation) await request(mutation);
      const next = (await request({ action: 'search', filters, page })) as Screen;
      setResult(next);
      setActive(filters);
      if (mutation) setMessage(l('Enregistré.', 'Saved.'));
      return true;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : l('Échec de la requête.', 'Request failed.'));
      return false;
    } finally {
      setBusy(false);
    }
  }
  function updateDraft(id: string, patch: CaseDraft) {
    setCaseDrafts((previous) => ({ ...previous, [id]: { ...previous[id], ...patch } }));
  }
  async function saveThread(t: Row, fields: Payload) {
    setBusy(true);
    setMessage('');
    const version = t.version ?? 0;
    try {
      await request({ action: 'edit', id: t.id, version, ...fields });
    } catch (error) {
      if (error instanceof InboxRequestError && error.status === 409) {
        updateDraft(t.id, { conflictVersion: version, error: undefined });
      } else {
        const [fr, en] = error instanceof InboxRequestError ? error.message.split(' / ') : [];
        const feedback =
          fr && en
            ? l(fr, en)
            : l(
                'La modification n’a pas pu être confirmée. Actualisez le dossier et vérifiez vos champs.',
                'The edit could not be confirmed. Refresh the case and review your entries.',
              );
        updateDraft(t.id, { conflictVersion: undefined, error: feedback });
      }
      setBusy(false);
      return;
    }
    setCaseDrafts((previous) => {
      const next = { ...previous };
      delete next[t.id];
      return next;
    });
    if (await run(active, result.page)) setMessage(l('Enregistré.', 'Saved.'));
    else updateDraft(t.id, { savedVersion: version });
  }
  function field(key: 'text' | 'tag' | 'assignee', label: string) {
    return (
      <label>
        {label}
        <input
          value={draft[key]}
          maxLength={100}
          onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
        />
      </label>
    );
  }
  const r = result.report;
  const duration = (n: number | null) => (n === null ? '—' : n + ' min');
  return (
    <section className={styles.inbox} aria-busy={busy}>
      <p>
        {l(
          'Dossiers internes. Les réponses aux clients se font dans votre canal habituel.',
          'Internal cases. Reply to customers through your usual channel.',
        )}
      </p>
      <div className="card">
        <h2>{l('Activité du marchand', 'Merchant activity')}</h2>
        <p>
          {l('Ouverts', 'Open')} {r.open} · {l('Fermés', 'Closed')} {r.closed} · {l('En retard', 'Overdue')}{' '}
          {r.overdue}
        </p>
        <p>
          {l('Délai moyen de première réponse consignée', 'Average time to first recorded reply')}{' '}
          {duration(r.response)} · {l('Résolution moyenne', 'Average resolution time')}{' '}
          {duration(r.resolution)}
        </p>
      </div>
      <fieldset disabled={busy}>
        <legend>{l('Rechercher des dossiers', 'Find cases')}</legend>
        <form
          className="api-form"
          onSubmit={(e) => {
            e.preventDefault();
            setSelected('');
            void run(draft, 1);
          }}
        >
          <div className="row">
            {field(
              'text',
              canLookup ? l('Sujet, nom ou téléphone', 'Subject, name or phone') : l('Sujet', 'Subject'),
            )}
            {field('tag', l('Étiquette', 'Tag'))}
            {field('assignee', l('Responsable', 'Assignee'))}
            <label>
              {l('État', 'Status')}
              <select
                value={draft.status}
                onChange={(e) => setDraft({ ...draft, status: e.target.value as Filters['status'] })}
              >
                <option value="open">{l('Ouverts', 'Open')}</option>
                <option value="closed">{l('Fermés', 'Closed')}</option>
              </select>
            </label>
            <label>
              {l('Priorité', 'Priority')}
              <select
                value={draft.priority}
                onChange={(e) => setDraft({ ...draft, priority: e.target.value })}
              >
                <option value="">{l('Toutes', 'All')}</option>
                <option value="normal">{l('Normale', 'Normal')}</option>
                <option value="urgent">{l('Urgente', 'Urgent')}</option>
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={draft.overdue}
                onChange={(e) => setDraft({ ...draft, overdue: e.target.checked })}
              />
              {l('Échéance dépassée', 'Overdue')}
            </label>
            <button>{l('Rechercher', 'Search')}</button>
          </div>
        </form>
        <div className="row">
          <label>
            {l('Vues de l’équipe', 'Team views')}
            <select
              value={selected}
              onChange={(e) => {
                const view = result.views.find((v) => v.id === e.target.value);
                setSelected(e.target.value);
                if (view) {
                  setDraft(view.filters);
                  void run(view.filters, 1);
                }
              }}
            >
              <option value="">{l('Choisir une vue', 'Select a view')}</option>
              {result.views.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </label>
          {canEdit && (
            <>
              <label>
                {l('Nom de la vue', 'View name')}
                <input maxLength={60} value={viewName} onChange={(e) => setViewName(e.target.value)} />
              </label>
              <button
                disabled={!viewName.trim()}
                onClick={async () => {
                  if (await run(draft, 1, { action: 'saveView', name: viewName, filters: draft }))
                    setViewName('');
                }}
              >
                {l('Enregistrer ces filtres', 'Save these filters')}
              </button>
              {selected && (
                <button
                  onClick={async () => {
                    if (await run(active, result.page, { action: 'removeView', id: selected }))
                      setSelected('');
                  }}
                >
                  {l('Retirer cette vue', 'Remove this view')}
                </button>
              )}
            </>
          )}
        </div>
      </fieldset>
      <p role="status">{message}</p>
      <nav className="row" aria-label={l('Pages des résultats', 'Result pages')}>
        <button disabled={busy || result.page <= 1} onClick={() => void run(active, result.page - 1)}>
          {l('Précédente', 'Previous')}
        </button>
        <span>
          {result.total} {l('dossiers', 'cases')} · {result.page} /{' '}
          {Math.max(1, Math.ceil(result.total / 15))}
        </span>
        <button
          disabled={busy || result.page * 15 >= result.total}
          onClick={() => void run(active, result.page + 1)}
        >
          {l('Suivante', 'Next')}
        </button>
        <button disabled={busy} onClick={() => void run(active, result.page)}>
          {l('Actualiser', 'Refresh')}
        </button>
      </nav>
      {result.rows.map((t) => (
        <ThreadEntry
          key={t.id + '-' + (t.version ?? 0)}
          history={premium && canLookup}
          canHandoff={premium && verified && t.status === 'open'}
          thread={t}
          lang={lang}
          verified={verified}
          editable={canEdit}
          busy={busy}
          draft={caseDrafts[t.id]}
          changeNote={(note) => updateDraft(t.id, { note })}
          refresh={() => void run(active, result.page)}
          save={(fields) => saveThread(t, fields)}
        />
      ))}
    </section>
  );
}

function ThreadEntry({
  history,
  canHandoff,
  thread: t,
  lang,
  verified,
  editable,
  busy,
  draft,
  changeNote,
  refresh,
  save,
}: {
  history: boolean;
  canHandoff: boolean;
  thread: Row;
  lang: Lang;
  verified: boolean;
  editable: boolean;
  busy: boolean;
  draft?: CaseDraft;
  changeNote: (note: string) => void;
  refresh: () => void;
  save: (fields: Payload) => Promise<void>;
}) {
  const l = (fr: string, en: string) => (lang === 'fr' ? fr : en);
  const date = (s: string | number) => new Date(s).toLocaleString(lang + '-CA');
  const version = t.version ?? 0;
  const stale = draft?.conflictVersion === version;
  const saved = draft?.savedVersion === version;
  const review = draft?.conflictVersion !== undefined && !stale;
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || stale || saved) return;
    const form = new FormData(e.currentTarget);
    const data: Payload = Object.fromEntries(form);
    data.responseRecorded = form.has('responseRecorded');
    if (data.deadline) data.dueAt = new Date(String(data.deadline)).toISOString();
    else if (form.has('clearDue')) data.dueAt = '';
    delete data.deadline;
    delete data.clearDue;
    if (data.status === t.status) delete data.status;
    if (data.priority === (t.priority ?? 'normal')) delete data.priority;
    if (data.tags === (t.tags?.join(', ') ?? '')) delete data.tags;
    if (data.employeeId === (t.assignee?.id ?? '')) delete data.employeeId;
    await save(data);
  }
  return (
    <article className="card">
      <h3>{t.subject}</h3>
      <p>
        {t.customerName ?? t.phone.replace(/^(\+1)(\d{3})(\d{3})(\d{4})$/, '$1 $2 •••-$4')} ·{' '}
        {date(t.createdAt)} · {t.assignee?.name ?? l('Sans responsable', 'Unassigned')} ·{' '}
        {t.priority === 'urgent' ? l('Urgente', 'Urgent') : l('Normale', 'Normal')}
      </p>
      {t.tags?.length ? <p>{t.tags.join(' · ')}</p> : null}
      {t.dueAt && (
        <p>
          {l('Échéance', 'Deadline')} {date(t.dueAt)}
        </p>
      )}
      {t.orderUnavailable && (
        <p>
          {l(
            'Dernière commande en cours de lecture ou indisponible. Actualisez pour réessayer.',
            'Latest order loading or unavailable. Refresh to retry.',
          )}
        </p>
      )}
      {t.last && (
        <p>
          {l('Dernière commande Clover', 'Latest Clover order')} ·{' '}
          {new Intl.NumberFormat(lang + '-CA', { style: 'currency', currency: 'CAD' }).format(
            t.last.totalCents / 100,
          )}{' '}
          · {date(t.last.createdTime)} · {t.last.items.join(', ')}
        </p>
      )}
      {history && t.cloverCustomerId && <OrderHistory id={t.id} lang={lang} />}
      {t.notes.length > 0 && (
        <ol className="notes">
          {t.notes.map((n, i) => (
            <li key={i}>
              <strong>{n.by}</strong> · {date(n.at)}
              {n.handoff && (
                <p>
                  {l('Transfert interne', 'Internal handoff')} ·{' '}
                  {n.handoff.previous ?? l('Sans responsable', 'Unassigned')} → {n.handoff.recipient}
                </p>
              )}
              <p>{n.text}</p>
            </li>
          ))}
        </ol>
      )}
      {editable && (
        <details open={stale || saved || review || !!draft?.error || undefined}>
          <summary>{l('Modifier le dossier', 'Edit case')}</summary>
          {stale && (
            <p role="alert">
              {l(
                'Ce dossier a été modifié. Actualisez-le pour voir les changements. Votre note reste dans le formulaire.',
                'This case has changed. Refresh it to see the changes. Your note will stay in the form.',
              )}
            </p>
          )}
          {saved && (
            <p role="alert">
              {l(
                'Modifications enregistrées. Actualisez pour afficher le dossier à jour.',
                'Changes saved. Refresh to load the updated case.',
              )}
            </p>
          )}
          {review && (
            <p role="status">
              {l(
                'Dossier actualisé. Vérifiez les champs et votre note avant d’enregistrer.',
                'Case refreshed. Review the fields and your note before saving.',
              )}
            </p>
          )}
          {draft?.error && <p role="alert">{draft.error}</p>}
          {(stale || saved) && (
            <button type="button" disabled={busy} onClick={refresh}>
              {l('Actualiser le dossier', 'Refresh case')}
            </button>
          )}
          <form onSubmit={submit}>
            <fieldset disabled={busy}>
              <label>
                {l('Note interne', 'Internal note')}
                <textarea
                  name="note"
                  maxLength={2000}
                  value={draft?.note ?? ''}
                  onChange={(e) => changeNote(e.target.value)}
                />
              </label>
              <label>
                {l('État', 'Status')}
                <select name="status" defaultValue={t.status}>
                  <option value="open">{l('Ouvert', 'Open')}</option>
                  <option value="closed">{l('Fermé', 'Closed')}</option>
                </select>
              </label>
              <label>
                {l('Priorité', 'Priority')}
                <select name="priority" defaultValue={t.priority ?? 'normal'}>
                  <option value="normal">{l('Normale', 'Normal')}</option>
                  <option value="urgent">{l('Urgente', 'Urgent')}</option>
                </select>
              </label>
              <label>
                {l('Étiquettes, séparées par des virgules', 'Tags, separated by commas')}
                <input name="tags" defaultValue={t.tags?.join(', ') ?? ''} />
              </label>
              {verified && (
                <label>
                  {l('Identifiant employé Clover', 'Clover employee ID')}
                  <input name="employeeId" defaultValue={t.assignee?.id ?? ''} />
                </label>
              )}
              <label>
                {l('Nouvelle échéance (heure locale)', 'New deadline (local time)')}
                <input type="datetime-local" name="deadline" />
              </label>
              {t.dueAt && (
                <label>
                  <input type="checkbox" name="clearDue" />
                  {l('Retirer l’échéance', 'Clear deadline')}
                </label>
              )}
              <label>
                {l('Action d’équipe', 'Team workflow')}
                <select name="workflow">
                  <option value="none">—</option>
                  {canHandoff && (
                    <option value="handoff">
                      {l('Transférer avec note et nouvel employé', 'Hand off with a note and a new assignee')}
                    </option>
                  )}
                  <option value="follow-up">
                    {l(
                      'Suivi urgent dans 24 h (étiquette « suivi »)',
                      'Urgent follow-up in 24 hours (tag “suivi”)',
                    )}
                  </option>
                </select>
              </label>
              {t.firstResponseAt ? (
                <p>
                  {l('Première réponse consignée', 'First reply recorded')} {date(t.firstResponseAt)}
                </p>
              ) : (
                <label>
                  <input type="checkbox" name="responseRecorded" />
                  {l(
                    'Je viens de répondre au client dans notre canal habituel',
                    'I just replied through our usual channel',
                  )}
                </label>
              )}
              <button disabled={stale || saved}>{l('Enregistrer', 'Save')}</button>
            </fieldset>
          </form>
        </details>
      )}
    </article>
  );
}

function OrderHistory({ id, lang }: { id: string; lang: Lang }) {
  const l = (fr: string, en: string) => (lang === 'fr' ? fr : en);
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [offset, setOffset] = useState<number | null>(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function load(reload = false) {
    setBusy(true);
    setError('');
    try {
      const page = await request({ action: 'history', id, offset: reload ? 0 : offset });
      setOrders((previous) =>
        Array.from(
          new Map(
            [...(reload ? [] : previous), ...(page.orders as OrderSummary[])].map((o) => [o.id, o]),
          ).values(),
        ).sort((a, b) => b.createdTime - a.createdTime),
      );
      setOffset(page.nextOffset);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Clover');
    } finally {
      setBusy(false);
    }
  }
  return (
    <details>
      <summary>{l('Historique des commandes Clover', 'Clover order history')}</summary>
      {orders.length > 0 && (
        <ul>
          {orders.map((o) => (
            <li key={o.id}>
              {new Date(o.createdTime).toLocaleString(lang + '-CA')} · {o.id}
              {o.totalCents !== null &&
                ' · ' +
                  new Intl.NumberFormat(lang + '-CA', { style: 'currency', currency: 'CAD' }).format(
                    o.totalCents / 100,
                  )}{' '}
              {o.state}
              {o.lastActivityAt && (
                <small>
                  {' '}
                  · {l('Dernière activité Clover', 'Latest Clover activity')}{' '}
                  {new Date(o.lastActivityAt).toLocaleString(lang + '-CA')}
                </small>
              )}
            </li>
          ))}
        </ul>
      )}
      {offset !== null ? (
        <button disabled={busy} onClick={() => void load()}>
          {offset === 0
            ? l('Lire les commandes', 'Load orders')
            : l('Lire la page suivante', 'Read next page')}
        </button>
      ) : (
        <p>{l('Fin des commandes accessibles.', 'End of available orders.')}</p>
      )}
      {offset !== 0 && (
        <button type="button" disabled={busy} onClick={() => void load(true)}>
          {l('Actualiser l’historique', 'Refresh history')}
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
