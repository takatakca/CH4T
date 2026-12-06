# CH4T — finalisation LIVE — 2026-12-06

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
