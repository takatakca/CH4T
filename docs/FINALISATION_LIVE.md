# CH4T — finalisation LIVE — 2026-12-06

## Revalidation du 12 décembre 2026, vers 11 h 41 à Montréal

- La PR nº 6 est ouverte et sans conflit. La tête applicative réexaminée est `fa98f9956740edff8f681c908c243451dffeb250`. Elle est à neuf commits devant `main` (`6e240e54a08c14cfab0a8b65c92df1aa5630b5a5`) et n’a aucun retard. Le [contrôle CH4T](https://github.com/takatakca/CH4T/actions/runs/48933678032/job/150501790470) a réussi, avec TypeScript, 120/120 tests sur PostgreSQL 16, build Next.js 16.4.6, image Docker saine avec SHA exact et parcours Clover simulé. Le contrôle Cursor est neutre. Son automate n’a pas démarré sur le solde de l’équipe. GitHub indique une PR fusionnable et aucune revue n’est enregistrée. Aucun nouvel échec applicatif à corriger. Nouvelle vérification locale réussie avec TypeScript, 120 tests sur PostgreSQL 16.16 et build de production.
- Google Public DNS a renvoyé `Status=3` (`NXDOMAIN`) pour A, AAAA et CNAME, avec SOA de `on2go.ca` (numéro de série 2026121200) et aucune réponse pour le sous-domaine. Un second accès à l’URL de santé publique a échoué à la résolution avant HTTP. Il n’y a pas de mesure HTTP 503 renouvelée à cette heure. Voir [A](https://dns.google/resolve?name=ch4t.on2go.ca&type=A), [AAAA](https://dns.google/resolve?name=ch4t.on2go.ca&type=AAAA) et [CNAME](https://dns.google/resolve?name=ch4t.on2go.ca&type=CNAME).
- La [liste de vérification de production](RECETTE_PRODUCTION.md) ordonne les opérations réservées à Matt et à l’opérateur. La révision pour la production doit venir de `main` après fusion. PostgreSQL, TLS, OAuth et le traitement effectif d’un événement réel autorisé restent à prouver. Le reçu Clover reste la dernière pièce consignée au journal Drive. Aucun changement de production ni d’accès effectué. Aucun courriel ni reset.

## Reprise du 11 décembre 2026 au soir, heure de Montréal

**PR nº 6 ouverte. Production non certifiée.** À 23 h 42, Google et Cloudflare renvoient NXDOMAIN pour A, AAAA et CNAME de `ch4t.on2go.ca`. La passerelle renvoie 503 sans réponse JSON de CH4T. Coolify présente la page de connexion. La recherche de la décision Clover retrouve le reçu du 10 novembre uniquement.

### Fonctionnement de la branche

- La recherche d’un dossier accepte les téléphones formatés. Lors de la création avec recherche autorisée, un numéro partagé entre deux clients donne 409 et un répertoire incomplet donne 503. Aucun dossier n’est associé sur la base d’une recherche incertaine. Une absence constatée dans le répertoire complet permet d’ouvrir un fil interne.
- Sans droit de recherche, l’équipe peut traiter les dossiers selon ses droits internes. Le nom et l’identifiant du client Clover sont masqués, le téléphone est partiellement caché et la recherche libre porte sur le sujet. Aucune commande ni vue de recherche de client n’est transmise. Les comptes protégés conservent la lecture locale. Les routes de soutien bloquent les actions avant écriture d’audit ou rafraîchissement d’un jeton. Le kit partagé demeure inchangé.
- L’index de dernière commande est invalidé pour le marchand concerné lors des événements de création, modification et suppression. Sans événement reçu, l’index complet expire après cinq minutes. Une page limite à cinq les demandes de détail simultanées, avec réutilisation pour les dossiers du même client.
- Lors d’une collision, la carte indique le conflit. La note en cours reste en mémoire dans la boîte pendant l’actualisation. L’utilisateur relit les champs actuels et confirme lui-même la note. Recharger la page du navigateur ou la quitter efface le brouillon. Une action de suivi qui dépasserait douze étiquettes est refusée en entier.
- Le transfert Premium/VIP conserve le dossier initial. La personne qui transfère a un rôle confirmé. Le serveur vérifie le nouvel employé dans le même établissement, puis consigne ensemble le responsable et la note de transfert. Le destinataire conserve ses propres droits de lecture. Aucune notification externe.
- Le démarrage valide les prérequis PostgreSQL, chiffrement, session et tâches planifiées. La CI utilise la révision de la branche, construit l’image et vérifie le parcours marchand local avec Clover simulé. Les commandes et la distinction avec les contrôles publics figurent dans [DEPLOY.md](../DEPLOY.md).

### Vérifications et dépendances

TypeScript, 120 tests sur 120 avec PostgreSQL 16.16, build de production Next.js 16.4.6 et recette du serveur compilé avec deux sessions simulées. Chromium a reproduit une collision à 390 px en français et à 1 280 px en anglais. Le dossier a conservé les changements du collègue et une seule copie de la note après confirmation. Voir la [PR nº 6](https://github.com/takatakca/CH4T/pull/6) pour les preuves Actions par révision.

Matt conserve la fusion, le choix de la ressource Coolify, la configuration DNS, les secrets et le déploiement. Confirmer PostgreSQL 16 et la sauvegarde, les permissions Clover dont Employees Read, le SHA public, OAuth et un événement réel autorisé. Vérifier aussi la décision de revue et les forfaits existants. La validation des textes par Matt et Pierre, les contrats TR4CKER et fidélité, la coordination des neuf applications pour le kit trilingue et les décisions sur les canaux sortants et l’IA restent nécessaires. Aucun achat, courriel, reset ou déploiement.

## Vérification du 11 décembre 2026

- **Domaine.** À 0 h 54 (Montréal), les résolveurs Google et Cloudflare ont renvoyé NXDOMAIN pour les trois types A, AAAA et CNAME de `ch4t.on2go.ca`. La passerelle HTTPS a répondu 503 sans JSON CH4T. Les onglets Coolify accessibles affichaient la connexion. L’inventaire actuel des applications du contrôleur reste inconnu.
- **Clover.** Le reçu du 10 novembre confirme la soumission. Aucune décision de revue n’est apparue dans la recherche ciblée du 11 décembre. Le [dossier de revue FR/EN](listing/PACKAGE.md) décrit les fonctions vérifiables, les permissions, les paliers consignés, le parcours d’un marchand autorisé et une démonstration bilingue. Matt et Pierre valident les textes avant publication.
- **Commandes.** Les webhooks de création et de mise à jour alimentent la dernière activité de commande dans l’historique interne Premium/VIP. CH4T conserve une seule date par commande et marchand. L’état affiché provient de la commande relue dans Clover. Un événement générique ne prouve pas un changement d’état, et des événements retardés ne peuvent pas faire reculer la date. Le marchand peut actualiser l’historique du dossier.
- **Déploiement.** La sonde du conteneur vérifie l’identité de l’application et PostgreSQL. Elle autorise uniquement l’absence du code webhook lors du raccordement initial à Clover. Le contrôle public de réception exige la configuration Clover complète et, avec `--commit`, le SHA attendu. Il reste à observer séparément l’authentification et le webhook réels. Les préalables et les commandes figurent dans [DEPLOY.md](../DEPLOY.md).
- **Recette locale.** TypeScript, 89 tests sur 89 avec PostgreSQL 16.16 et build Next.js 16.4.6 réussis. Chromium 390/1280 a vérifié le retour OAuth simulé, la réception d’un webhook de commande sur le serveur compilé et la lecture de la date après actualisation du dossier. Le contrôle de santé local a confirmé le SHA de recette.
- **Restes.** La fusion de la PR et l’exploitation de Coolify/DNS sont réservées à Matt. Les données et permissions réelles de Clover, la décision de revue, la validation des textes, les contrats métier de suivi TR4CKER et de soldes LOY4LTY/REW4RDS, les décisions sur les canaux sortants et l’IA ainsi que le kit de navigation trilingue restent ouverts. Les preuves de la CI sur chaque révision sont dans la PR nº 6.

## Vérification du 10 décembre 2026

La PR nº 6 contient maintenant du code applicatif. Dans les sections du 6 décembre ci-dessous, les constats décrivent la version antérieure.

- L’équipe peut parcourir les dossiers ouverts et fermés, chercher par sujet, nom ou téléphone et filtrer par priorité, étiquette, responsable et échéance. Elle peut conserver des vues communes, réouvrir un dossier, fixer une échéance et appliquer un suivi urgent à 24 heures. Ce délai s’applique uniquement lorsque l’utilisateur sélectionne ce suivi.
- L’attribution demande un rôle confirmé pour l’auteur et une lecture réussie de l’employé auprès de Clover pour le marchand connecté. Deux éditions d’une même version donnent un succès et un conflit HTTP 409. Les anciens appels d’ajout de notes sont sérialisés.
- Les rapports comptent les dossiers et échéances du marchand. Les durées moyennes utilisent les premières réponses explicitement consignées et les clôtures horodatées. Les anciennes notes ne constituent pas des preuves de réponse. L’absence d’échantillon s’affiche par un tiret.
- Vérification locale avec installation npm verrouillée, TypeScript, 78 tests dont une intégration PostgreSQL 16.16, build Next.js 16.4.6 et Chromium. Recette sur le serveur compilé avec base temporaire et Clover simulé, 17 dossiers, recherche, attribution, note, suivi urgent et vue enregistrée. Largeurs vérifiées : 390 et 1280 pixels. Après redémarrage des deux services locaux, les 17 dossiers, la note, la priorité et le responsable ont été retrouvés. Les quatre routes légales FR/EN renvoient HTTP 200 dans cette recette. Pierre et Matt doivent valider les textes et le traitement des demandes avant publication.
- Les commandes Clover sont maintenant lues via la collection du marchand avec l’expansion documentée des clients. La dernière commande est identifiée par date, puis son association au client est revérifiée. L’historique Premium/VIP est paginé et limité au client du dossier. Contrat fournisseur : https://docs.clover.com/dev/reference/ordergetorders et https://docs.clover.com/dev/reference/customersgetcustomer . La recette emploie un fournisseur local simulé. Une validation avec les permissions Clover réelles reste nécessaire.
- Le correctif Next.js 16.4.6 remplace la version 16.4.2 signalée au build. Les démarrages par npm et Docker exigent DATABASE_URL. Le contrôle local renvoie HTTP 200, ok=true, storageMode=postgres, missing=[] avec la configuration de recette.
- Le reçu Clover du 10 novembre 2026 confirme la soumission de CH4T. Son approbation, les permissions réelles et la fiche actuellement affichée au portail restent à vérifier. Les brouillons commerciaux et le script vidéo ne constituent pas une preuve des canaux annoncés.
- Contrôle du domaine public : la passerelle a renvoyé HTTP 503 sans réponse JSON de CH4T. L’origine exacte du problème reste inconnue. La fusion, Coolify, le domaine, les secrets, le raccordement PostgreSQL et les observations OAuth/webhooks en production relèvent encore de l’exploitation. L’intégration TR4CKER et des soldes fidélité requiert un contrat fournisseur vérifié. Les notifications externes et les réponses IA restent soumises aux décisions déjà consignées.
- L’interface commune des neuf applications n’a pas été modifiée. La prise en charge de l’espagnol et les éléments communs de navigation nécessitent une intervention coordonnée sur ce kit. Aucun montant de promotion CH4T n’a été identifié.

## Historique du 6 décembre

État : BLOQUÉ pour production, non certifié. Base main 6e240e54a08c14cfab0a8b65c92df1aa5630b5a5 (PR #5 fusionnée). Aucun achat, envoi externe, activation IA, sandbox ou déploiement effectué.

## Preuves de cette session
- Lecture GitHub et dossier Drive CH4T : OK. `components/Panel.tsx` et `lib/domain/index.ts` : fils ouverts/fermés, notes, dernière commande, modèles FR/EN; Premium/VIP annoncés « bientôt ». Ne pas vendre comme livrés.
- `https://ch4t.on2go.ca/api/health` : résolution DNS échouée lors du contrôle direct (HTTP 000 / erreur 6 dans le journal de cette session); ce résultat depuis cet environnement ne prouve pas une panne DNS mondiale. Une nouvelle lecture web live de la même URL échoue aussi en résolution DNS.
- PR #6 est ouverte sur `docs/finalisation-ch4t-2026-12-06`. Le seul check-run observé est le routeur d'approbation Cursor, terminé en `neutral` parce que son agent n'a pas démarré : la validation d'intégration GitHub a signalé que le solde prépayé de l'équipe était épuisé. Ce n'est PAS un échec des tests applicatifs et cela ne constitue PAS une validation. Aucun check CI applicatif n'est publié; typecheck/tests/build restent non vérifiés sur cette branche. Aucun achat/crédit demandé ou effectué.
- Drive: `EN-COPY-DRAFT.md` et `video-script.md` promettent des canaux non implémentés; conserver les originaux historiques, ne pas les publier. Rapport du 30 octobre consigne plans CAD 50/100/150 déjà créés en brouillon, non revérifiés au portail. Aucun essai à activer.
- Issue #2 est fermée, mais sa fermeture ne prouve pas que Pierre a levé sa réserve sur les réponses IA. La règle de fermeture IA reste en vigueur.

## Texte commercial de remplacement — à approuver avant publication
FR : CH4T centralise les dossiers internes de soutien, avec recherche du client par téléphone, contexte de sa dernière commande Clover, notes d'équipe et modèles de réponses bilingues à copier. Aucun envoi client depuis CH4T et aucune réponse IA. Accès marchand Clover requis. Disponibilité de production à confirmer avant publication.

EN: CH4T organizes internal support cases with customer phone lookup, latest Clover order context, team notes and bilingual reply templates for copying. CH4T does not send customer messages or provide AI replies. Clover merchant access required. Production availability must be confirmed before publication.

## Concurrent unique : Help Scout
Contrôle direct de la page officielle Inbox effectué le 2026-12-06 : https://www.helpscout.com/inbox/ . Help Scout présente notamment :
- boîte partagée avec profil client et historique unifiés;
- notes privées et contexte de transfert entre coéquipiers;
- attribution et règles de routage selon équipe, compétence, boîte ou données client;
- réponses enregistrées;
- SLA et vues personnalisées (statut, responsable, tag, canal, segment client);
- workflows pour tags, routage, changements de statut et notifications;
- visibilité de présence/collision pour éviter deux réponses simultanées;
- rapports de volume, temps de réponse et satisfaction;
- canaux natifs email, chat, SMS, Instagram, Messenger et WhatsApp, plus téléphone via intégrations.

État comparatif vérifié dans CH4T : notes et modèles existent déjà; l'app n'a pas d'assignation d'agent, tags, vues filtrées, SLA, workflows, détection de collision, rapports de service, ni canaux sortants. Le panneau ne rend que les 15 premiers fils ouverts. Premium/VIP annoncent des extensions futures non livrées. Help Scout est ici un benchmark de fonctionnalités, pas une recommandation d'achat ni une intégration à installer.

Priorité d'implémentation sans service payant additionnel, sans modifier le kit partagé isolément :
1. pagination, recherche et filtres pour rendre tous les fils accessibles;
2. priorité, tags, réouverture et vues enregistrées;
3. attribution à un employé Clover dont le rôle a été confirmé côté serveur;
4. verrouillage/version atomique PostgreSQL pour empêcher l'écrasement silencieux et signaler les collisions;
5. SLA/temps de première réponse et de résolution, rapports agrégés par marchand;
6. workflows internes sans envoi (tag, assignation, statut, rappel dans le tableau de bord).
Ne pas implémenter les connecteurs SMS/WhatsApp/Messenger avant décision d'architecture, autorisation propriétaire par canal, consentement vérifiable et parcours d'approbation par message. Ne pas activer l'IA sans exception explicite de Pierre. Cloisonnement strict par `merchantId`, permissions serveur, aucun contenu client dans GitHub. Critères : tous les fils accessibles, aucune attribution inter-marchands, aucun écrasement silencieux, métriques issues de données réelles, aucun envoi involontaire. **Aucune de ces nouvelles fonctions concurrentielles n'est déclarée implémentée ou validée LIVE dans cette session** : les vérifications obligatoires de code n'ont pas pu être exécutées. Aucun plugin acheté ou installé.

## Dépendances propriétaire / exploitation
Accès Coolify et DNS; vérifier ressource existante avant création; PostgreSQL 16 uniquement, secrets runtime, pas de fallback mémoire en production; vérifier health HTTP 200, `ok=true`, `storageMode=postgres`, `missing=[]`; vérifier OAuth et webhooks par observation autorisée de flux réels, sans transaction artificielle ni message; confirmer rôles Clover (Employees Read) avant accès employés. Préserver marchand protégé en lecture seule. Ne jamais recréer les plans sans vérifier portail; désactiver essais seulement via accès autorisé, sans affecter abonnements existants. Matt seul fusionne main selon AGENTS.md. Soumission Marketplace et activation des canaux nécessitent autorisation distincte; réserve IA Pierre maintenue. Aucun état 100% tant que preuves LIVE absentes.

Signé : Taktak.
