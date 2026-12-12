// CH4T: threads keyed by phone with the Clover customer, notes, closing, templates — and no sending at all.
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addNote, addTemplate, clearCustomerCache, findCustomer, lastOrder, listThreads, openThread, templates } from '@/lib/domain/support';
import { GET as lookupGet, POST as lookupPost } from '@/app/api/support/lookup/route';
import { sessionCookieName, signSession } from '@/lib/core/session';
import { connect, fakeClover, json, MID } from './helpers';

beforeEach(async () => {
  clearCustomerCache();
  fakeClover([(u) => {
    if (u.pathname.endsWith('/customers')) return { elements: [{ id: 'CUSTANA00001', firstName: 'Ana', lastName: 'B', phoneNumbers: { elements: [{ phoneNumber: '+1 514 555 0101' }] } }] };
    if (u.pathname.endsWith('/orders')) return { elements: [1,9].map((at)=>({ id: at===1?'ORDOLD000001':'ORDNEW000001', createdTime:at, customers:{elements:[{id:'CUSTANA00001'}]} })) };
    if (u.pathname.endsWith('/orders/ORDNEW000001')) return { id: 'ORDNEW000001', total: 2300, createdTime: 9, customers:{elements:[{id:'CUSTANA00001'}]}, lineItems: { elements: [{ name: 'Poutine' }] } };
    return undefined;
  }]);
  await connect();
});
afterEach(() => vi.unstubAllGlobals());

describe('support', () => {
  it('finds the Clover customer by phone and their last order', async () => {
    expect(await findCustomer(MID, '+15145550101')).toEqual({ id: 'CUSTANA00001', name: 'Ana B' });
    expect(await findCustomer(MID, '+15145550000')).toBeNull();
    expect(await lastOrder(MID, 'CUSTANA00001')).toEqual({ id: 'ORDNEW000001', totalCents: 2300, createdTime: 9, items: ['Poutine'] });
  });

  it('opens a thread, adds notes, closes it', async () => {
    expect(await openThread(MID, { phone: '12', subject: 'x' })).toMatchObject({ ok: false });
    const r = await openThread(MID, { phone: '514 555 0101', subject: 'Frites froides', note: 'Client a appelé' });
    if (!r.ok) throw new Error(r.error);
    expect(r.thread).toMatchObject({ customerName: 'Ana B', cloverCustomerId: 'CUSTANA00001', status: 'open' });
    expect(await addNote(MID, r.thread.id, '', 'Lee')).toMatchObject({ ok: false });
    expect(await addNote(MID, r.thread.id, 'Rabais offert', 'Lee', true)).toEqual({ ok: true });
    expect(await listThreads(MID, 'open')).toHaveLength(0);
    expect((await listThreads(MID, 'closed'))[0].notes.map((n) => n.text)).toEqual(['Client a appelé', 'Rabais offert']);
    expect(await addNote('OTHERMERCHANT', r.thread.id, 'x', 'y')).toMatchObject({ ok: false });
  });

  const phone = '+15145550101';
  const customer = (id: string) => ({ id, phoneNumbers: { elements: [{ phoneNumber: phone }] } });
  const lookup = (method: 'GET' | 'POST') => {
    const url = new URL('https://app.example.ca/api/support/lookup');
    const headers = { cookie: sessionCookieName() + '=' + signSession({ merchantId: MID, role: 'owner' }), 'content-type': 'application/json' };
    if (method === 'GET') {
      url.searchParams.set('phone', phone);
      return lookupGet(new Request(url, { headers }));
    }
    return lookupPost(new Request(url, { method, headers, body: JSON.stringify({ phone }) }));
  };

  it('reports a failed second page without caching a partial customer or writing a thread', async () => {
    const full = [customer('MATCH'), ...Array.from({ length: 999 }, (_, i) => ({ id: 'other-' + i }))];
    let failNext = true;
    fakeClover([u => {
      if (!u.pathname.endsWith('/customers')) return undefined;
      if (u.searchParams.get('offset') === '0') return { elements: full };
      return failNext ? json({ error: 'provider detail' }, 502) : { elements: [] };
    }]);
    await connect();
    const response = await lookup('POST');
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain('provider detail');
    expect(await openThread(MID, { phone, subject: 'QA' })).toMatchObject({ ok: false, status: 503 });
    expect(await listThreads(MID)).toEqual([]);
    failNext = false;
    expect(await findCustomer(MID, phone)).toEqual({ id: 'MATCH', name: null });
  });

  it('refuses ambiguous records, re-reads a reassigned number and treats a complete miss as a valid unlinked case', async () => {
    let ids = ['one', 'two'];
    fakeClover([u => u.pathname.endsWith('/customers') ? { elements: ids.map(customer) } : undefined]);
    await connect();
    expect((await lookup('GET')).status).toBe(409);
    expect(await openThread(MID, { phone, subject: 'QA' })).toMatchObject({ ok: false, status: 409 });
    ids = ['one'];
    expect(await findCustomer(MID, phone)).toMatchObject({ id:'one' });
    ids = ['two'];
    expect(await findCustomer(MID, phone)).toMatchObject({ id:'two' });
    ids = [];
    expect(await (await lookup('POST')).json()).toMatchObject({ok:true, customer:null, lastOrder:null});
    expect(await openThread(MID, {phone, subject:'QA'})).toMatchObject({ok:true,thread:{cloverCustomerId:null}});
    expect(await listThreads(MID)).toHaveLength(1);
  });

  it('rejects a malformed successful directory response', async () => {
    fakeClover([u => u.pathname.endsWith('/customers') ? {unexpected:[]} : undefined]);
    await connect();
    expect((await lookup('GET')).status).toBe(503);
  });

  it('refuses incomplete order facts, preserves a genuine zero total and returns every expanded line item', async () => {
    const items = Array.from({ length: 21 }, (_, i) => ({name:'Item '+i}));
    const complete = {id:'latest',customers:{elements:[{id:'match'}]},total:0,createdTime:200,lineItems:{elements:items}};
    let detail: Record<string, unknown> = complete;
    fakeClover([u => {
      if (u.pathname.endsWith('/customers')) return {elements:[customer('match')]};
      if (u.pathname.endsWith('/orders')) return {elements:[complete]};
      if (u.pathname.endsWith('/orders/latest')) return detail;
    }]);
    await connect();
    for (const patch of [{total:null},{createdTime:null},{customers:{}},{lineItems:null},{id:'different'},{lineItems:{elements:[{name:null}]}}]) {
      detail={...complete,...patch};
      expect((await lookup('POST')).status).toBe(503);
    }
    detail = complete;
    const response = await lookup('GET');
    expect(response.status).toBe(200);
    expect((await response.json()).lastOrder).toEqual({id:'latest',createdTime:200,totalCents:0,items:items.map(i=>i.name)});
  });

  it('templates: defaults + the merchant’s own', async () => {
    expect(await addTemplate(MID, { title: '' })).toMatchObject({ ok: false });
    await addTemplate(MID, { title: 'Fermé', fr: 'Nous sommes fermés.' });
    expect((await templates(MID)).map((t) => t.title)).toContain('Fermé');
  });

  it('has no code that sends messages (spec: no outbound until Pierre grants an exception)', () => {
    const src = ['lib/domain/support.ts', 'lib/domain/index.ts'].map((f) => fs.readFileSync(path.join(process.cwd(), f), 'utf8')).join('\n');
    expect(src).not.toMatch(/twilio|whatsapp\.com|graph\.facebook|sendSms|sendMessage|api\.anthropic|openai/i);
  });
});
