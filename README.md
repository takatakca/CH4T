# CH4T by TAKATAK

**App ID Clover (production) :** `RGE4PFGC9SR7C`
**Développeur :** TAKATAK (compte développeur Clover 9KJ25ATT15TTW)
**État au portail :** soumission reçue par Clover le 10 novembre 2026. La décision de revue et la disponibilité en production restent à vérifier.
**Dépôt :** takatakca/CH4T

## Ce que fait l'app

Messagerie et soutien client de la suite TAKATAK. L’application gère les dossiers internes du marchand. Les canaux de messagerie sortante restent en spécification. Une exception explicite de Pierre est requise pour les réponses IA. Côté Clover : le contexte client/commande dans la conversation.

## Paliers (doctrine de prix de Matt, 2026-10-28)

Chaque app a SES propres paliers. Base = le nécessaire essentiel · Premium = plus d'avantages · VIP = le full kit, tout ce que Clover offre pour la catégorie.

- **Base 50 $/mois** — fil de soutien par client reconnu par téléphone ; dernière commande du client visible dans la conversation ; réponses modèles humaines (aucune automatisation IA sans exception accordée).
- **Premium 100 $/mois** — + historique complet des commandes du client ; état des commandes et activité reçue par webhook dans le dossier interne ; transfert ticket vers un humain avec contexte complet.
- **VIP 150 $/mois** — full kit : branchement TR4CKER (lien de suivi en direct) et LOY4LTY/REW4RDS (soldes visibles) ; si l'exception est accordée : réponses IA avec garde-fous (jamais de prix/menu inventé — base GitHub seulement).

Prix facturés via les plans d'abonnement du Clover App Market (trois paliers consignés au portail le 30 octobre 2026 — vérifier leur état avant tout changement).

## Permissions Clover visées

Customers R · Orders R · Merchant R · Employees R (rôles et attribution)

## Structure

- `docs/listing/` — dossier de revue et texte commercial FR/EN. Les textes légaux proposés sont dans `docs/legal/`
- `app/api/clover/` — points d’entrée webhook et OAuth Clover
- `lib/clover/config.ts` — configuration par variables d'environnement (aucun secret dans le code)
- `config/app.config.json` — identité de l'app et paliers
- `DEPLOY.md` — ce qui reste à faire, étape par étape, pour la vague portail

## Le système unique TAKATAK

Cette application fait partie de la suite TAKATAK sur Clover : toutes les apps partagent le même dos d'événements (webhooks Clover), le même **client unique reconnu par son numéro de téléphone** (+ courriel), et les mêmes commandes et paiements Clover. Aucune app ne vit en silo : les données qu'elle produit alimentent les autres apps de la suite (voir « Clover API — Main Stuff — Robot Notepad », section 3, déposé au Drive Opérations et dans `~/workspace/clover-apps/`).


## État de la branche de revue (2026-12-11)

La [PR nº 6](https://github.com/takatakca/CH4T/pull/6) se vérifie avec PostgreSQL 16 et Clover simulé. Voir le [suivi des preuves LIVE](docs/FINALISATION_LIVE.md) et les [étapes de mise en ligne](DEPLOY.md).

**Ce qui marche :**
- **Commun (kit Suite TAKATAK, identique dans les 9 apps)** : connexion Clover OAuth v2 (jetons scellés, rafraîchis
  seuls, supprimés à la désinstallation) · webhook Clover (vérification, X-Clover-Auth, chaque événement une fois) ·
  base PostgreSQL (ou mémoire en dev) · session marchand · paliers Base / Premium / VIP lus depuis la facturation
  Clover (`OWN_MERCHANTS` = VIP) · marchand `RNVTBYMCKXEJ1` en lecture seule · lien Suite TAKATAK avec Food Hub ·
  page d'accueil FR/EN, tableau de bord `/app`, pages légales `/legal/*`, `/api/health`, `/api/cron`, clés d'appareils.
- **Tableau de bord premium (2026-10-29, kit commun)** : menu latéral avec sous-menus (les écrans de cette app,
  Suite TAKATAK, Mon compte, Aide) · Mon compte → Profil, Forfait et facturation, Actions autorisées, Appareils,
  Paiements et dépôts, Sécurité et données (export JSON), Journal d'activité · rôle Clover de la personne (propriétaire,
  administrateur, gérant, employé) vérifié par le serveur pour chaque action sensible, et noté au journal · sélecteur
  des 9 apps de la suite (annuaire Food Hub) · version mobile. Comment tout s'emboîte : `docs/SUITE_KIT.md`.
- Fils internes paginés, recherche par sujet, nom ou téléphone selon les droits, vues d’équipe, étiquettes, priorité, attribution, échéances, notes, réouverture et rapports. En cas de conflit, la note reste en mémoire pendant l’actualisation dans la boîte. La personne relit le dossier avant de confirmer.
- Recherche Clover avec contrôle des numéros partagés et des réponses incomplètes. La dernière commande est relue après réception d’un événement concernant le marchand.
- Premium et VIP ajoutent l’historique des commandes, l’activité reçue et le transfert interne avec note à un employé confirmé par Clover. L’équipe continue sur le dossier initial, avec les droits de chaque personne.
- Réponses modèles FR/EN que l'équipe copie dans son propre canal
- **Aucun envoi** : pas de WhatsApp, pas de SMS, pas d'IA (règle du README : exception de Pierre requise) — un test
  vérifie qu'aucun code d'envoi n'existe

**Ce qui reste :**
- Matt conserve la fusion et le déploiement. Vérifier le DNS, PostgreSQL, le SHA servi, les permissions, OAuth, les webhooks et la décision de revue Clover.
- Les contrats de suivi TR4CKER et de soldes LOY4LTY/REW4RDS restent à valider. La navigation trilingue relève du kit commun.
- Les canaux sortants exigent une décision par canal, des consentements vérifiables et une approbation par message. La réserve de Pierre sur les réponses IA demeure en vigueur.

**Développer :** `npm install` · `npm run dev` · `npm run typecheck` · `npm test` · `npm run build`. Règles pour
les agents : `AGENTS.md` ; journal : `WORKLOG.md`.
