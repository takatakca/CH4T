// CH4T — customer support threads for the team, with the customer's Clover context.
// Spec rule (README): NO message is sent to customers from this app, NO WhatsApp, and AI replies stay OFF until an
// exception is granted (Pierre). So this module has no sending code at all: it keeps internal threads (notes, status)
// and human reply templates the staff copy into their own channel.
//  - A thread is keyed by the customer's phone; it shows the Clover customer and their last order.
import { latestOrderId, clearOrderIndexes } from './orders';
import { updateThread } from './thread-store';
import crypto from 'node:crypto';
import { cloverGet, mpath } from '../clover/api';
import { maskPhone, normalizePhone } from '../core/phone';
import { getStore } from '../core/store';

export interface Note {
  text: string;
  by: string;
  at: string;
  handoff?: { previous: string | null; recipient: string };
}
export interface Thread { version?: number; priority?: 'normal' | 'urgent'; tags?: string[]; assignee?: { id: string; name: string } | null; dueAt?: string | null; firstResponseAt?: string; resolvedAt?: string | null; id: string; phone: string; customerName: string | null; cloverCustomerId: string | null; status: 'open' | 'closed'; subject: string; notes: Note[]; createdAt: string; updatedAt: string }
export interface Template { id: string; title: string; fr: string; en: string }
export const THREADS = 'threads';
export const TEMPLATES = 'templates';
export const DEFAULT_TEMPLATES: Template[] = [
  { id: 'delay', title: 'Retard / Delay', fr: 'Bonjour ! Votre commande a un léger retard, elle sera prête dans environ {min} minutes. Merci de votre patience.', en: 'Hi! Your order is running a little late; it will be ready in about {min} minutes. Thank you for your patience.' },
  { id: 'missing', title: 'Article manquant / Missing item', fr: 'Nous sommes désolés pour l’article manquant. Nous vous proposons {offre}.', en: 'We are sorry about the missing item. We would like to offer you {offer}.' },
  { id: 'thanks', title: 'Merci / Thanks', fr: 'Merci de votre message ! Toute l’équipe vous remercie.', en: 'Thank you for your message! The whole team thanks you.' },
];

type Customer = { id: string; name: string | null };
type CustomerRow = { id: string; firstName?: string; lastName?: string; phoneNumbers?: { elements?: {phoneNumber?: string}[] } };

const directoryUnavailable = 'Répertoire Clover indisponible. Réessayez. / Clover directory unavailable. Retry.';
export class CustomerLookupError extends Error {
  constructor(readonly status: 409 | 503, message: string) { super(message); }
}

/** Read current merchant records, retaining only the matching customer. A complete scan proves uniqueness. */
export async function findCustomer(mid: string, phone: string): Promise<Customer | null> {
  const pageSize = 1000;
  let match: Customer | null = null;
  const fullPageStarts = new Set<string>();
  for (let offset = 0; ; offset += pageSize) {
    const result = await cloverGet<{elements?: CustomerRow[]}>(mid, mpath(mid, '/customers'), {
      expand: 'phoneNumbers', limit: pageSize, offset,
    });
    const rows = result.json?.elements;
    if (!result.ok || !Array.isArray(rows) || rows.length > pageSize) throw new CustomerLookupError(503, directoryUnavailable);
    for (const row of rows) {
      if (!row || typeof row.id !== 'string' || !row.id.trim()) throw new CustomerLookupError(503, directoryUnavailable);
      if (row.phoneNumbers == null) continue;
      const numbers = row.phoneNumbers.elements;
      if (!Array.isArray(numbers) || numbers.some(entry => !entry || typeof entry.phoneNumber !== 'string')) {
        throw new CustomerLookupError(503, directoryUnavailable);
      }
      if (!numbers.some(entry => normalizePhone(entry.phoneNumber) === phone)) continue;
      if (match && match.id !== row.id) {
        throw new CustomerLookupError(409, 'Plusieurs clients Clover partagent ce numéro. / Multiple Clover customers share this number.');
      }
      const name = [row.firstName,row.lastName].filter(v => typeof v === 'string' && v.trim()).join(' ').trim();
      match = { id: row.id, name: name || null };
    }
    if (rows.length < pageSize) return match;
    const first = rows[0].id;
    if (fullPageStarts.has(first)) throw new CustomerLookupError(503, directoryUnavailable);
    fullPageStarts.add(first);
  }
}

/** Only present amounts, dates and line items supplied by Clover for this customer's order. */
export async function lastOrder(mid: string, customerId: string): Promise<{ id: string; totalCents: number; createdTime: number; items: string[] } | null> {
  const orderId = await latestOrderId(mid, customerId);
  if (!orderId) return null;
  type Detail = {id: string; total: number; createdTime: number; customers?: {elements?: {id:string}[]}; lineItems?: {elements?: {name:string}[]}};
  const response = await cloverGet<Detail>(mid, mpath(mid, `/orders/${encodeURIComponent(orderId)}`), { expand: 'lineItems,customers' });
  const d = response.json;
  const customers = d?.customers?.elements;
  if (!response.ok || !d || d.id !== orderId || !Array.isArray(customers) || customers.some(c => !c || typeof c.id !== 'string' || !c.id.trim())) {
    throw new Error('Clover order detail unavailable.');
  }
  if (!customers.some(c => c.id === customerId)) return null;
  const items = d.lineItems?.elements;
  if (!Number.isSafeInteger(d.total) || !Number.isSafeInteger(d.createdTime) || d.createdTime <= 0 ||
      !Number.isFinite(new Date(d.createdTime).getTime()) || !Array.isArray(items) ||
      items.some(item => !item || typeof item.name !== 'string' || !item.name.trim())) {
    throw new Error('Incomplete Clover order detail.');
  }
  return { id: orderId, totalCents: d.total, createdTime: d.createdTime, items: items.map(item=>item.name) };
}

export function threadForViewer(thread: Thread, canLookup: boolean): Thread {
  if (canLookup) return thread;
  return { ...thread, phone: maskPhone(thread.phone), customerName: null, cloverCustomerId: null };
}

export async function openThread(mid: string, input: { phone?: unknown; subject?: unknown; note?: unknown; by?: string }, canLookup = true): Promise<{ ok: true; thread: Thread } | { ok: false; error: string; status?: number }> {
  const phone = normalizePhone(input.phone);
  if (!phone) return { ok: false, error: 'Phone number is not valid.' };
  const subject = String(input.subject ?? '').trim().slice(0, 100);
  if (!subject) return { ok: false, error: 'Give a subject.' };
  let cust: Customer | null;
  try { cust = canLookup ? await findCustomer(mid, phone) : null; }
  catch (error) {
    if (error instanceof CustomerLookupError) return { ok: false, status: error.status, error: error.message };
    return { ok: false, status: 503, error: directoryUnavailable };
  }
  const now = new Date().toISOString();
  const t: Thread = { id: crypto.randomUUID(), phone, customerName: cust?.name ?? null, cloverCustomerId: cust?.id ?? null, status: 'open', subject, notes: [], createdAt: now, updatedAt: now };
  if (input.note) t.notes.push({ text: String(input.note).slice(0, 2000), by: (input.by ?? 'Équipe').slice(0, 60), at: now });
  await getStore().put(THREADS, t.id, mid, t, now);
  return { ok: true, thread: threadForViewer(t, canLookup) };
}

export async function addNote(mid: string, id: string, text: unknown, by: string, close = false): Promise<{ ok: boolean; error?: string }> {
  return updateThread(mid, id, undefined, (t) => {
    const body = String(text ?? '').trim().slice(0, 2000);
    if (!body && !close) throw new Error('Write a note.');
    const now = new Date().toISOString();
    if (body) t.notes.push({ text: body, by: by.slice(0, 60), at: now });
    if (close && t.status !== 'closed') { t.status = 'closed'; t.resolvedAt = now; }
  });
}

export async function listThreads(mid: string, status?: 'open' | 'closed'): Promise<Thread[]> {
  return (await getStore().list<Thread>(THREADS, { merchantId: mid, limit: 500 })).map((d) => d.data).filter((t) => !status || t.status === status);
}

export async function templates(mid: string): Promise<Template[]> {
  return [...DEFAULT_TEMPLATES, ...(await getStore().list<Template>(TEMPLATES, { merchantId: mid, limit: 100 })).map((d) => d.data)];
}

export async function addTemplate(mid: string, input: Record<string, unknown>): Promise<{ ok: boolean; error?: string }> {
  const t: Template = { id: crypto.randomUUID(), title: String(input.title ?? '').trim().slice(0, 60), fr: String(input.fr ?? '').trim().slice(0, 600), en: String(input.en ?? '').trim().slice(0, 600) };
  if (!t.title || (!t.fr && !t.en)) return { ok: false, error: 'Title and at least one language.' };
  await getStore().put(TEMPLATES, t.id, mid, t);
  return { ok: true };
}

export function clearCustomerCache() { clearOrderIndexes(); }
