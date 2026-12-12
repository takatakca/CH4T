# DEPLOY — CH4T by TAKATAK (`RGE4PFGC9SR7C`)

Le reçu Clover du 10 novembre 2026 confirme la soumission de CH4T. Matt vérifie le résultat de la revue et la configuration existante avant tout changement au portail.

Pour l’ordre des opérations, les points d’arrêt et les preuves à recueillir, suivre la [recette de mise en production](docs/RECETTE_PRODUCTION.md).

## 1. Developer Dashboard (portail développeur Clover, compte 9KJ25ATT15TTW)

- [ ] Ouvrir l'app `RGE4PFGC9SR7C` → vérifier nom, pays (Canada), type d'app.
- [ ] **Permissions** : vérifier Customers Read, Orders Read, Merchant Read et Employees Read. Les justifications sont dans [le dossier de revue](docs/listing/PACKAGE.md).
- [ ] **OAuth** : régler l'URL de redirection à `{APP_BASE_URL}/api/clover/connect/callback`.
- [ ] **Webhooks** : régler l'URL à `{APP_BASE_URL}/api/clover/webhooks`, abonner les événements : O, C, A ; coller le `verificationCode` reçu au premier POST ; noter le code d'auth du webhook → variable `CLOVER_WEBHOOK_AUTH` (coffre/serveur, jamais ici).
- [ ] **Facturation App Market** : vérifier les trois paliers existants consignés le 30 octobre 2026 — **Base 50 $/mois · Premium 100 $/mois · VIP 150 $/mois** (CAD) et comparer la fiche courante au périmètre du dossier de revue.
- [ ] **Fiche marketplace** : comparer le brouillon FR/EN de `docs/listing/PACKAGE.md`, les légaux de `docs/legal/` et les visuels déjà consignés à la fiche actuelle. Matt valide toute modification au portail.

## 2. Variables d'environnement (serveur de l'app — noms seulement)

`CLOVER_APP_ID` (= `RGE4PFGC9SR7C`) · `CLOVER_CLIENT_ID` · `CLOVER_CLIENT_SECRET` · `CLOVER_WEBHOOK_AUTH` · `CLOVER_API_BASE` · `APP_BASE_URL` · `DATABASE_URL` · `TOKEN_ENCRYPTION_KEY` · `SESSION_SECRET` · `ADMIN_TOKEN` · `SOURCE_COMMIT`

Les lancements par npm et Docker lisent les variables du processus avant le chargement de Next.js. Injecter les valeurs existantes au démarrage. CH4T refuse de démarrer sans adresse PostgreSQL, sans clé de chiffrement de 32 octets en hexadécimal ou Base64, sans secret de session d’au moins 32 caractères ou sans jeton opérateur d’au moins 24 caractères. Conserver la clé de chiffrement déjà utilisée pour les installations. Les exemples de génération de la section 5.1 concernent uniquement des valeurs jamais créées.

## 3. Vérifications

La [CI de la branche](.github/workflows/ch4t.yml) compare la révision extraite au SHA attendu avant de construire l’image. Elle emploie une base PostgreSQL 16 éphémère, des secrets aléatoires et un simulateur Clover local. Le [parcours marchand isolé](scripts/check-merchant.mjs) crée deux sessions sur un marchand fictif, exerce la création de dossier, un conflit concurrent, la réception du webhook, le transfert et la révocation du droit de recherche. Ce script est destiné exclusivement à cette CI isolée. Pour le domaine réel, utiliser uniquement le contrôle public de la section 5.1 et les observations autorisées de la section 5.4.


- [ ] Vérifier l’ouverture de CH4T depuis un marchand de revue déjà autorisé et le retour OAuth sur le domaine prévu.
- [ ] Observer les événements Clover autorisés qui arrivent naturellement. Rattacher chaque observation au bon marchand et à la version déployée, avec statut HTTP et preuve de traitement applicatif.
- [ ] Suivre les instructions de test du package (`docs/listing/PACKAGE.md`) pour la revue Clover.

## 4. Soumission

- [ ] Vérifier la décision sur la soumission existante. Toute nouvelle soumission exige une autorisation distincte.

## 5. Mise en ligne de l’app (Coolify) — ajouté 2026-10-28

Le code est maintenant une vraie application Next.js 16 (OAuth Clover, webhooks, base de données, tableau de bord).
Domaine public prévu : `https://ch4t.on2go.ca`. Matt vérifie dans Coolify le routage et la ressource cible avant toute modification DNS.

### 5.1 Coolify (propriétaire)

1. Rechercher d’abord dans Coolify la ressource associée à `takatakca/CH4T` et le domaine `ch4t.on2go.ca`. Après fusion de la PR par Matt, déployer la révision voulue de `main` avec le Dockerfile sur le port 3000. Si aucune ressource n’existe, Matt choisit la cible d’hébergement avant sa création.
2. Identifier la base PostgreSQL 16 dédiée à CH4T, ou la base et le rôle isolés au sein d’une instance existante. Matt configure son adresse interne dans `DATABASE_URL`. Confirmer les sauvegardes avant le raccordement. Les tables sont initialisées au premier accès.
3. Variables d'environnement (Runtime) — **noms seulement ici, valeurs dans Coolify** :

| Variable | Valeur |
|---|---|
| `CLOVER_APP_ID` | `RGE4PFGC9SR7C` |
| `CLOVER_CLIENT_SECRET` | App Secret (Developer Dashboard → app `RGE4PFGC9SR7C` → App Settings) |
| `CLOVER_WEBHOOK_AUTH` | code d'auth du webhook (après la vérification, étape 5.2) |
| `CLOVER_API_BASE` | `https://api.clover.com` (sandbox : `https://apisandbox.dev.clover.com`) |
| `APP_BASE_URL` | `https://ch4t.on2go.ca` |
| `DATABASE_URL` | URL PostgreSQL de Coolify |
| `TOKEN_ENCRYPTION_KEY` | `openssl rand -hex 32` (scelle les jetons Clover des marchands — ne jamais la changer après) |
| `SESSION_SECRET` | `openssl rand -hex 32` |
| `ADMIN_TOKEN` | `openssl rand -hex 24` |
| `OWN_MERCHANTS` | `YJ4W50YPJQSQ1` (On2GO.CA) et nos autres marchands : forfait VIP, jamais facturés |
| `NEVER_WRITE_MERCHANTS` | `RNVTBYMCKXEJ1` (On2GO.ca dormant — lecture seule) |
| `FOODHUB_URL` / `FOODHUB_SUITE_SECRET` | facultatif — lien Suite TAKATAK (voir 5.3) |

4. Exposer le SHA Git complet de la livraison dans `SOURCE_COMMIT` au démarrage. La sonde Docker vérifie l’identité de CH4T et la réponse de PostgreSQL. Pendant l’amorçage, elle accepte que `CLOVER_WEBHOOK_AUTH` soit la seule configuration manquante, pour que Clover puisse joindre l’URL de vérification (§ 5.2).
   Après la configuration Clover, définir `EXPECTED_SHA` au SHA Git approuvé et lancer depuis le dépôt `node scripts/check-health.mjs --live --commit "$EXPECTED_SHA"`. La commande exige HTTP 200 sur le domaine public, les identifiants de CH4T, `ok=true`, `storage=ok`, `storageMode=postgres`, `missing=[]` et le SHA attendu. Vérifier ensuite les flux réels selon le § 5.4.
5. Tâche planifiée Coolify (toutes les 5 min) : `curl -fsS -H "Authorization: Bearer $ADMIN_TOKEN" https://ch4t.on2go.ca/api/cron`.

### 5.2 Developer Dashboard Clover (app `RGE4PFGC9SR7C`)

- **App Settings → Site URL** : `https://ch4t.on2go.ca` · **Alternate Launch Path** : `/api/clover/connect/callback`
- **REST Configuration → Default OAuth Response** : `Code`
- **Webhooks → URL** : `https://ch4t.on2go.ca/api/clover/webhooks` → Clover envoie un `verificationCode` : il apparaît dans les
  journaux Coolify (`[ch4t] Clover webhook verification code: …`) et ici :
  `curl -H "Authorization: Bearer $ADMIN_TOKEN" https://ch4t.on2go.ca/api/clover/webhooks` → le coller dans le Dashboard →
  copier le code d'auth affiché dans `CLOVER_WEBHOOK_AUTH` → redeploy.
- Événements : O, C, A.
- Plans de facturation : les noms doivent contenir **Base**, **Premium** ou **VIP** (l'app lit le palier depuis le nom du plan).
- Légaux : `https://ch4t.on2go.ca/legal/privacy`, `/legal/terms`, `/legal/confidentialite`, `/legal/conditions` (si présents dans `docs/legal/`).

### 5.3 Suite TAKATAK (facultatif, avec Food Hub)

Food Hub (Coolify) : `FOODHUB_SUITE_CH4T_URL=https://ch4t.on2go.ca/api/suite/events` et
`FOODHUB_SUITE_CH4T_SECRET=<openssl rand -hex 32>` ; ici : `FOODHUB_URL=https://foodhub.on2go.ca` et
`FOODHUB_SUITE_SECRET=<la même valeur>`. Contrat : `takatakca/foodhubca` → `docs/TAKATAK_SUITE.md`.

### 5.4 Vérification Clover sur le domaine déployé

Ouvrir CH4T dans une session marchande autorisée et consigner la révision servie et le retour OAuth. Utiliser une commande déjà présente pour la lecture du contexte. Pour les webhooks, observer un événement réel autorisé puis sa réception et son résultat applicatif. Un achat, une commande artificielle ou un paiement ne font pas partie de cette vérification.

### 5.5 Ce qui reste (code)

Voir `README.md` › « État du code ».

## 6. Tableau de bord premium, rôles et suite — ajouté 2026-10-29

1. **Clover Developer Dashboard → l'app → Permissions : cocher « Employees : Read »** (si ce n'est pas déjà fait). Sans
   elle, Clover ne dit pas le rôle de la personne qui ouvre l'app : tout le monde est traité comme propriétaire (bannière
   dans Compte → Actions autorisées). Après le changement, rouvrir l'app depuis Clover.
2. Rien d'autre à régler pour le menu, le compte, les actions autorisées et le journal : tout est dans l'app.
3. Optionnel : `SUPPORT_URL` (adresse https de la page de soutien TAKATAK) ajoute le bouton « Écrire au soutien » dans
   Aide.
4. Suite TAKATAK : avec `FOODHUB_URL` + `FOODHUB_SUITE_SECRET` réglés, l'app annonce à Food Hub chaque restaurant qui
   l'installe ou la retire, et lit l'annuaire pour son sélecteur d'apps. Il faut la version de Food Hub qui a
   `/api/suite/v1/directory` (PR Food Hub #102). La tâche planifiée `/api/cron` renvoie les annonces manquées et vide le
   journal d'activité de plus de 180 jours.
5. Vérifier après déploiement : ouvrir l'app depuis Clover → le menu de gauche, Compte → Profil (votre nom et votre rôle
   « confirmé »), Compte → Actions autorisées, TAKATAK Suite (les apps installées s'affichent « Installée »).
