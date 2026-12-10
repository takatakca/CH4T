// CH4T — customer support threads for the team, with the customer's Clover context.
// Spec rule (README): NO message is sent to customers from this app, NO WhatsApp, and AI replies stay OFF until an
// exception is granted (Pierre). So this module has no sending code at all: it keeps internal threads (notes, status)
// and human reply templates the staff copy into their own channel.
//  - A thread is keyed by the customer's phone; it shows the Clover customer and their last order.
import { latestOrderId, clearOrderIndexes } from './orders';
import { updateThread } from './thread-store';
import crypto from 'node:crypto';
import { cloverGet, cloverGetAll, mpath } from '../clover/api';
import { normalizePhone } from '../core/phone';
import { getStore } from '../core/store';

export interface Note { text: string; by: string; at: string }
export interface Thread { version?: number; priority?: 'normal' | 'urgent'; tags?: string[]; assignee?: { id: string; name: string } | null; dueAt?: string | null; firstResponseAt?: string; resolvedAt?: string | null; id: string; phone: string; customerName: string | null; cloverCustomerId: string | null; status: 'open' | 'closed'; subject: string; notes: Note[]; createdAt: string; updatedAt: string }
export interface Template { id: string; title: string; fr: string; en: string }
export const THREADS = 'threads';
export const TEMPLATES = 'templates';
export const DEFAULT_TEMPLATES: Template[] = [
  { id: 'delay', title: 'Retard / Delay', fr: 'Bonjour ! Votre commande a un léger retard, elle sera prête dans environ {min} minutes. Merci de votre patience.', en: 'Hi! Your order is running a little late; it will be ready in about {min} minutes. Thank you for your patience.' },
  { id: 'missing', title: 'Article manquant / Missing item', fr: 'Nous sommes désolés pour l’article manquant. Nous vous proposons {offre}.', en: 'We are sorry about the missing item. We would like to offer you {offer}.' },
  { id: 'thanks', title: 'Merci / Thanks', fr: 'Merci de votre message ! Toute l’équipe vous remercie.', en: 'Thank you for your message! The whole team thanks you.' },
];

const cache = new Map<string, { at: number; byPhone: Map<string, any> }>();
/** Clover customer with this phone (customers read once every 5 minutes per merchant). */
export async function findCustomer(mid: string, phone: string): Promise<{ id: string; name: string | null } | null> {
  let c = cache.get(mid);
  if (!c || Date.now() - c.at > 5 * 60_000) {
    const r = await cloverGetAll<any>(mid, mpath(mid, '/customers'), { expand: 'phoneNumbers' }, 50_000);
    const byPhone = new Map<string, any>();
    for (const x of r.items) for (const p of (x.phoneNumbers?.elements ?? []) as any[]) { const n = normalizePhone(p.phoneNumber); if (n && !byPhone.has(n)) byPhone.set(n, x); }
    c = { at: Date.now(), byPhone };
    cache.set(mid, c);
  }
  const x = c.byPhone.get(phone);
  return x ? { id: String(x.id), name: [x.firstName, x.lastName].filter(Boolean).join(' ').trim() || null } : null;
}

/** The customer's last Clover order (number of items, total, date). */
export async function lastOrder(mid: string, customerId: string): Promise<{ id: string; totalCents: number; createdTime: number; items: string[] } | null> {
  const orderId = await latestOrderId(mid, customerId);
  if (!orderId) return null;
  const o = await cloverGet<any>(mid, mpath(mid, `/orders/${encodeURIComponent(orderId)}`), { expand: 'lineItems,customers' });
  if (!o.ok || !o.json) throw new Error('Clover order detail unavailable.');
  if (o.json.id !== orderId || !o.json.customers?.elements?.some((c: {id?:string}) => c.id === customerId)) return null;
  return { id: String(o.json.id), totalCents: Number(o.json.total) || 0, createdTime: Number(o.json.createdTime) || 0, items: ((o.json.lineItems?.elements ?? []) as any[]).map((l) => String(l.name ?? '')).slice(0, 20) };
}

export async function openThread(mid: string, input: { phone?: unknown; subject?: unknown; note?: unknown; by?: string }): Promise<{ ok: true; thread: Thread } | { ok: false; error: string }> {
  const phone = normalizePhone(input.phone);
  if (!phone) return { ok: false, error: 'Phone number is not valid.' };
  const subject = String(input.subject ?? '').trim().slice(0, 100);
  if (!subject) return { ok: false, error: 'Give a subject.' };
  const cust = await findCustomer(mid, phone).catch(() => null);
  const now = new Date().toISOString();
  const t: Thread = { id: crypto.randomUUID(), phone, customerName: cust?.name ?? null, cloverCustomerId: cust?.id ?? null, status: 'open', subject, notes: [], createdAt: now, updatedAt: now };
  if (input.note) t.notes.push({ text: String(input.note).slice(0, 2000), by: (input.by ?? 'Équipe').slice(0, 60), at: now });
  await getStore().put(THREADS, t.id, mid, t, now);
  return { ok: true, thread: t };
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

export function clearCustomerCache() { cache.clear(); clearOrderIndexes(); }
