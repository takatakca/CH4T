# CH4T — finalisation LIVE — 2026-12-06

État : BLOQUÉ pour production, non certifié. Base main 6e240e54a08c14cfab0a8b65c92df1aa5630b5a5 (PR #5 fusionnée). Aucun achat, envoi externe, activation IA, sandbox ou déploiement effectué.

## Preuves de cette session
- Lecture GitHub et dossier Drive CH4T : OK. `components/Panel.tsx` et `lib/domain/index.ts` : fils ouverts/fermés, notes, dernière commande, modèles FR/EN; Premium/VIP annoncés « bientôt ». Ne pas vendre comme livrés.
- curl https://ch4t.on2go.ca/api/health : erreur 6 (résolution DNS), HTTP 000 depuis cet environnement; cela ne prouve pas une panne DNS mondiale. Lecture web de cette URL également inaccessible. Git HTTPS : erreur de résolution github.com; navigateur : contexte d'origine requis. Build/typecheck/tests non réexécutables ici.
- Drive: EN-COPY-DRAFT.md et video-script.md promettent des canaux non implémentés; conserver les originaux historiques, ne pas les publier. Rapport du 30 octobre consigne plans CAD 50/100/150 déjà créés en brouillon, non revérifiés au portail. Aucun essai à activer.

## Texte commercial de remplacement — à approuver avant publication
FR : CH4T centralise les dossiers internes de soutien, avec recherche du client par téléphone, contexte de sa dernière commande Clover, notes d'équipe et modèles de réponses bilingues à copier. Aucun envoi client depuis CH4T et aucune réponse IA. Accès marchand Clover requis. Disponibilité de production à confirmer avant publication.

EN: CH4T organizes internal support cases with customer phone lookup, latest Clover order context, team notes and bilingual reply templates for copying. CH4T does not send customer messages or provide AI replies. Clover merchant access required. Production availability must be confirmed before publication.

## Concurrent unique : Help Scout
Sources consultées 2026-12-06 : https://www.helpscout.com/inbox/ et https://docs.helpscout.com/article/1759-onboarding-checklist . Le concurrent documente attribution, tags, vues filtrées, détection de collision, workflows et boîte multicanal. CH4T a notes et modèles, mais le panneau actuel ne fournit pas ces outils de collaboration; il limite aussi l'affichage à 15 fils ouverts.

Ordre d'implémentation interne sans dépendance payante : 1) pagination/recherche et filtres; 2) priorité, tags et réouverture; 3) attribution à un employé marchand confirmé; 4) contrôle de concurrence par version atomique PostgreSQL; 5) métriques de délai et résolution. Cloisonnement par merchantId, autorisations serveur, aucun envoi externe, aucune IA, aucune donnée client dans GitHub. Ne pas modifier le kit commun isolément. Critères : tous les fils accessibles, aucune attribution inter-marchands, aucun écrasement silencieux, métriques sans données fictives. **Non implémenté/non validé LIVE dans cette session** : impossibilité de respecter les vérifications obligatoires avant push de code. Aucun plugin acheté ou installé.

## Dépendances propriétaire / exploitation
Accès Coolify et DNS; vérifier ressource existante avant création; PostgreSQL 16 uniquement, secrets runtime, pas de fallback mémoire en production; vérifier health HTTP 200, ok=true, storageMode=postgres, missing=[]; vérifier OAuth et webhooks par observation autorisée de flux réels, sans transaction artificielle ni message; confirmer rôles Clover (Employees Read) avant accès employés. Préserver marchand protégé en lecture seule. Ne jamais recréer les plans sans vérifier portail; désactiver essais seulement via accès autorisé, sans affecter abonnements existants. Matt seul fusionne main selon AGENTS.md. Soumission Marketplace et activation des canaux nécessitent autorisation distincte; réserve IA Pierre maintenue. Aucun état 100% tant que preuves LIVE absentes.

Signé : Taktak.
