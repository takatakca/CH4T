import { readOnlyMerchants } from '@/lib/app';
import { pick } from '@/lib/core/i18n';
import { filters, inboxScreen } from '@/lib/domain/inbox';
import { Inbox } from './Inbox';
import type { PageCtx } from '@/lib/core/page';
import { templates } from '@/lib/domain/support';
import { ApiForm } from './ApiForm';
import { Badge, Banner, Card, Empty, Stat } from './ui';

// CH4T screens (lib/domain `sections`): open threads, new thread, find a customer, closed threads, reply templates.
// Nothing is sent to customers: staff reply with their usual channel.
export async function Panel({ ctx, section }: { ctx: PageCtx; section: string; query?: Record<string, string> }) {
  const { lang } = ctx;
  const protectedAccount = readOnlyMerchants().has(ctx.merchantId!);
  const canLookup = !protectedAccount && ctx.can('support.lookup');
  if (protectedAccount && (section === 'new' || section === 'lookup')) {
    return <p>{pick(lang, 'Marchand en lecture seule. Consultez les dossiers existants.', 'Read-only merchant. You can review existing cases.')}</p>;
  }
  switch (section) {
    case '':
    case 'closed': return (
      <Inbox
        key={JSON.stringify([ctx.merchantId, ctx.session?.employeeId, section, canLookup, ctx.tier, ctx.can('support.threads')])}
        canLookup={canLookup}
        premium={ctx.tier !== 'base'}
        initial={await inboxScreen(ctx.merchantId!, filters({status:section || 'open'}), 1, canLookup)}
        lang={lang}
        closed={section === 'closed'}
        canEdit={!protectedAccount && ctx.can('support.threads')}
        verified={ctx.roleVerified}
      />
    );
    case 'new': return (
      <Card title={pick(lang, 'Nouveau fil', 'New thread')} icon="plus" sub={canLookup
        ? pick(lang, 'Le client est retrouvé dans Clover par son téléphone.', 'The customer is found in Clover by phone.')
        : pick(lang, 'Votre rôle permet d’ouvrir un fil interne sans rechercher de client dans Clover.', 'Your role can open an internal thread without a Clover customer lookup.')}>
        <ApiForm action="/api/support/threads" fields={[
          { name: 'phone', label: pick(lang, 'Téléphone du client', 'Customer phone'), type: 'tel', required: true },
          { name: 'subject', label: pick(lang, 'Sujet', 'Subject'), required: true },
          { name: 'note', label: pick(lang, 'Note', 'Note'), type: 'textarea' },
        ]} submit={pick(lang, 'Ouvrir', 'Open')} done={pick(lang, 'Fil ouvert : voyez-le dans Fils ouverts.', 'Thread opened: see it in Open threads.')} />
      </Card>
    );
    case 'lookup': return (
      <Card title={pick(lang, 'Trouver un client', 'Find a customer')} icon="search" sub={pick(lang, 'Le numéro n’est jamais mis dans l’adresse de la page.', 'The number never goes into the page address.')}>
        <ApiForm action="/api/support/lookup" lang={lang} fields={[{ name: 'phone', label: pick(lang, 'Téléphone', 'Phone'), type: 'tel', required: true }]} submit={pick(lang, 'Chercher', 'Search')}
          result={pick(lang, '{customer?Client Clover : {customer.name}. Dernière commande : {lastOrder.totalCents|money}, {lastOrder.items}.|Aucun client Clover pour ce numéro.}', '{customer?Clover customer: {customer.name}. Last order: {lastOrder.totalCents|money}, {lastOrder.items}.|No Clover customer for this number.}')} />
      </Card>
    );
    case 'templates': return <Templates ctx={ctx} />;
    default: return null;
  }
}

async function Templates({ ctx }: { ctx: PageCtx }) {
  const { lang, merchantId } = ctx;
  const tpl = await templates(merchantId!);
  return (
    <>
      <Card title={pick(lang, 'Réponses modèles', 'Reply templates')} icon="template" right={<Badge>{tpl.length}</Badge>}>
        {tpl.length === 0 ? <Empty icon="template">{pick(lang, 'Aucune réponse modèle.', 'No reply template.')}</Empty>
          : tpl.map((x) => <details key={x.id} className="tpl"><summary>{x.title}</summary><p>{x.fr}</p>{x.en && <p className="muted">{x.en}</p>}</details>)}
      </Card>
      {!readOnlyMerchants().has(merchantId!) && ctx.can('support.templates') && (
        <Card title={pick(lang, 'Nouvelle réponse', 'New reply')} icon="plus">
          <ApiForm action="/api/support/templates" fields={[{ name: 'title', label: pick(lang, 'Titre', 'Title'), required: true }, { name: 'fr', label: 'Français', type: 'textarea' }, { name: 'en', label: 'English', type: 'textarea' }]} submit={pick(lang, 'Ajouter', 'Add')} done={pick(lang, 'Ajoutée.', 'Added.')} />
        </Card>
      )}
    </>
  );
}
