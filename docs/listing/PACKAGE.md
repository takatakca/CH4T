# CH4T by TAKATAK · Dossier Clover / Clover review package

**Brouillon pour la revue.** Le reçu du 10 novembre 2026 confirme la soumission. Matt doit vérifier la décision de Clover, l’URL de production et les forfaits actifs avant d’utiliser ce dossier au portail. La recette du 10 décembre portait sur PostgreSQL local et un service Clover simulé. [Suivi de finalisation](../FINALISATION_LIVE.md)

**Review draft.** Clover acknowledged the submission on November 10, 2026. Matt must verify Clover’s decision, the production URL and the active plans before using this package in the portal. The December 10 checks used local PostgreSQL and a simulated Clover service. [Verification record](../FINALISATION_LIVE.md)

## Fiche française

**Slogan**

Retrouvez vos dossiers de soutien et leur contexte Clover.

**Avantages**

- Retrouvez un dossier par sujet, téléphone ou nom du client.
- Attribuez le dossier à un employé et fixez une échéance de suivi.
- Consultez la dernière commande du client et les notes de votre équipe.

**Description**

Quand un client appelle au sujet de sa commande, votre équipe ouvre un dossier dans CH4T. Son numéro de téléphone permet de retrouver sa fiche Clover et sa dernière commande associée. L’équipe peut ajouter des notes, classer le dossier par priorité ou étiquette, enregistrer des filtres et suivre les échéances. Un employé dont le rôle est confirmé peut attribuer le dossier à un collègue reconnu par Clover. Des modèles français et anglais sont disponibles à copier. Le personnel répond dans son canal habituel.

## English listing

**Tagline**

Find your support cases and their Clover order details.

**Benefits**

- Find a case by subject, phone number or customer name.
- Assign a case to a staff member and set a follow-up deadline.
- See the customer’s latest order alongside your team’s case notes.

**Description**

When a customer calls about an order, staff can open a support case in CH4T. The phone number links the case to the matching Clover customer and their latest associated order. Staff can add internal notes, set priorities and tags, save filters and track deadlines. A staff member with a confirmed role can assign a case to a colleague verified by Clover. Staff can copy French or English reply templates and respond through their usual channel.

## Forfaits à confirmer au portail / Plans to verify in the portal

| Forfait et prix consigné / Recorded monthly price | Périmètre démontrable / Demonstrable scope |
| --- | --- |
| Base · 50 CAD/mois | Dossiers internes, dernière commande et modèles FR/EN. / Internal cases, latest order and FR/EN templates. |
| Premium · 100 CAD/mois | Base, transfert interne avec note, historique paginé, état lu dans Clover et date du dernier événement reçu quand disponible. / Base plus internal handoff with a note, paginated order history, current Clover state and the time of the latest received order event when available. |
| VIP · 150 CAD/mois | Inclut l’historique Premium. Le suivi TR4CKER et les soldes de fidélité restent à valider avant toute annonce. / Includes Premium order history. Tracking and loyalty balances require validation before listing. |

Les notifications d’état de commande, les canaux sortants et les réponses IA ne figurent pas dans la démonstration. Les canaux exigent une décision de Matt et les réponses IA une exception explicite de Pierre. Le rapport portail d’octobre consigne déjà trois forfaits. / Order-status notifications, outbound channels and AI replies are outside the demonstration. Channels require Matt’s decision and AI replies require Pierre’s explicit exception. The October portal report records three existing plans.

## Permissions Clover / Clover permissions

| Lecture / Read | Justification FR | Review rationale EN |
| --- | --- | --- |
| Merchant | Vérifier l’identité de l’établissement lors de la connexion et lire son profil. | Confirm the establishment’s identity on connection and read its profile. |
| Customers | Retrouver le client du marchand à partir du numéro saisi dans le dossier. | Find the merchant’s matching customer using the phone number on the case. |
| Orders | Lire les commandes du marchand associées à ce client, puis les articles de sa dernière commande. | Read this customer’s associated merchant orders and the line items on the latest one. |
| Employees | Vérifier le rôle de la personne connectée et l’employé proposé pour l’attribution. | Verify the signed-in staff member’s role and the proposed assignee. |

Le rapport portail du 30 octobre consigne les trois premières lectures. Matt doit confirmer **Employees Read** sur l’installation de revue avant de démontrer l’attribution. / The October 30 portal report records the first three read permissions. Matt must confirm **Employees Read** on the review installation before demonstrating assignment.

## Recette du réviseur / Reviewer walkthrough

**Préparation.** Une fois l’application déployée et son adresse vérifiée, utiliser un établissement de revue déjà autorisé, un employé habilité et un client de démonstration ayant une commande Clover existante. Utiliser seulement les dossiers de revue désignés. Les identifiants d’accès relèvent du canal privé du propriétaire. / Once deployment and the address have been verified, use an already authorized review establishment, a permitted staff member and a demonstration customer with an existing Clover order. Use designated review cases. The owner handles credentials privately.

| Étape | Action et résultat attendu | Action and expected result |
| --- | --- | --- |
| Ouvrir / Launch | Depuis le tableau Clover du marchand de revue, ouvrir CH4T. Dans **Mon compte → Profil**, vérifier l’établissement et le rôle confirmé. | Launch CH4T from the review merchant’s Clover dashboard. Under **My account → Profile**, check the establishment and confirmed role. |
| Rechercher / Look up | Dans **Trouver un client**, saisir le téléphone de la fiche de démonstration. Comparer les articles et le montant avec sa dernière commande existante. | In **Find a customer**, enter the demonstration customer’s phone. Compare the items and amount with their latest existing order. |
| Ouvrir un dossier / Create a case | Dans **Nouveau fil**, utiliser cette fiche et un sujet de revue. Ouvrir le dossier. Le trouver dans **Fils ouverts**, puis vérifier sa dernière commande. | In **New thread**, use that same customer and a review subject. Open the case. Find it under **Open threads** and check the latest order. |
| Suivre / Follow up | Dans **Modifier le dossier**, consigner une note interne et choisir le suivi urgent à 24 h. Enregistrer, actualiser et vérifier la note, la priorité et l’échéance. Si les rôles sont confirmés, attribuer le dossier à l’employé de revue autorisé et vérifier son nom. | Under **Edit case**, add an internal note and select urgent follow-up in 24 hours. Save, refresh and verify the note, priority and deadline. If roles are confirmed, assign the case to the authorized review employee and verify the displayed name. |
| Transférer / Hand off | Avec Premium ou VIP, ouvrir un dossier de revue, saisir la note interne et l’identifiant d’un autre employé de revue confirmé. Dans **Action d’équipe**, choisir le transfert puis enregistrer. Vérifier le nom du destinataire, la note et les éléments antérieurs sur le même dossier. | On Premium or VIP, edit an open review case. Enter a note and the ID of another verified review employee. In **Team workflow**, select the handoff and save. Check that the recipient, note and previous history appear on the same case. |
| Historique / History | Avec un forfait Premium ou VIP déjà actif et le droit de consultation, ouvrir **Historique des commandes Clover** et **Lire les commandes**. Parcourir les pages disponibles et vérifier chaque commande affichée contre la fiche choisie. | With an existing Premium or VIP plan and lookup permission, open **Clover order history** and select **Load orders**. Page through available results and match each displayed order to the selected customer. |
| Fermer / Close | Choisir **Fermé** et enregistrer. Retrouver le dossier dans **Fils fermés**. Les modèles FR/EN sont consultables dans **Réponses modèles**. | Select **Closed** and save. Find the case under **Closed threads**. French and English templates are available under **Reply templates**. |

## Scénario vidéo / Demo storyboard

Filmer l’interface réellement déployée après autorisation, avec uniquement les données du marchand de revue prévues pour la capture. Garder hors champ la connexion, les identifiants et les renseignements personnels. / Record the deployed interface after authorization, using only the review merchant’s designated capture data. Keep sign-in, identifiers and personal information off screen.

| Temps | À l’écran / On screen | Narration FR | English narration |
| --- | --- | --- | --- |
| 0–15 s | Ouvrir le dossier de revue depuis les fils ouverts. / Open the review case from Open threads. | « Une cliente appelle au sujet de sa commande. L’équipe retrouve son dossier dans CH4T. » | “A customer calls about an order. Staff find the case in CH4T.” |
| 15–30 s | Montrer les articles et le montant de la dernière commande associée. / Show the items and amount on the associated latest order. | « La dernière commande Clover donne les détails utiles pour traiter sa demande. » | “The latest Clover order gives staff the details they need to handle the request.” |
| 30–50 s | Saisir une note interne et appliquer le suivi urgent à 24 h. / Add an internal note and apply urgent follow-up in 24 hours. | « Le collègue qui reprend le dossier voit la note de l’équipe et l’échéance. » | “The colleague who picks up the case can see the team’s note and the deadline.” |
| 50–65 s | Fermer le dossier de revue et le retrouver dans les fils fermés. / Close the review case and find it in Closed threads. | « Quand le suivi est terminé, le dossier reste accessible dans les fils fermés. » | “When the follow-up is complete, staff can find the case under Closed threads.” |

## Vérification du dossier / Review evidence

Matt vérifie le statut de la soumission existante, le texte actuellement affiché, les prix et les permissions. Pierre et Matt valident les textes légaux et le traitement des demandes avant publication. Les pages françaises sont `/legal/confidentialite` et `/legal/conditions`. Les pages anglaises sont `/legal/privacy` et `/legal/terms`. Sur le domaine déployé, consigner pour chaque étape la date, la révision, le forfait et le résultat. La publication ou la resoumission au portail relève d’une autorisation distincte. [Textes légaux proposés](../legal/)

Matt verifies the existing submission status, current portal copy, prices and permissions. Pierre and Matt validate the legal text and request handling before publication. Verify each legal page at the deployed address. Record the date, deployed revision, review plan and outcome of each walkthrough step. The owner separately verifies OAuth, webhook receipt and PostgreSQL in production. Any portal publication or resubmission requires separate approval. [Deployment and Clover configuration](../../DEPLOY.md)
