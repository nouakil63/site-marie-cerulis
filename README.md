# Marie Geuns — naturopathie & énergétique

Site français avec une identité marine, des consultations en visio et des soins énergétiques à distance avec appels avant et après le soin, un parcours de réservation, un calendrier d’administration et un journal éditorial. Réalisé avec Next.js 16 / React 19, Vercel et une base PostgreSQL Neon persistante. Les données métier ne sont pas stockées dans le navigateur.

## Fonctionnalités

- Accueil, présentation, accompagnements et tarifs, journal et articles, réservation, informations de confidentialité.
- Tarifs, durées et activation des trois consultations modifiables dans **Consultations & tarifs** ; synchronisation avec le site et le calendrier. Les rendez-vous existants conservent leur montant et leur durée. Valeurs initiales : première consultation : 95 €, 120 minutes bloquées. Suivis naturopathique et énergétique : 65 €, 120 minutes également.
- Horaires initiaux : lundi, mardi, jeudi et vendredi, 09:30–13:30 et 14:30–18:30, Europe/Paris. Plages hebdomadaires multiples et exceptions par date ; ouverture possible d’un jour habituellement fermé.
- Calendrier par semaine, liste/recherche et filtres de statut, ajout manuel en cliquant dans une case, déplacement par glisser-déposer avec validation ou formulaire, annulation. Les horaires hors 08:00–20:00 étendent automatiquement la grille.
- Fiche client : identité, date de naissance, e-mail, téléphone avec indicatif (obligatoire pour le soin énergétique), adresse de facturation complète, pays, motif et consentement ; affichage international des heures. Modification de la fiche depuis le rendez-vous et renvoi des confirmations lors des changements.
- Verrouillage atomique de tous les quarts d’heure occupés : une seule réservation peut gagner une course concurrente. Durée de réservation provisoire : 20 minutes. Délai minimum et horizon réglables ; valeurs initiales : 1 heure et 180 jours. Le calendrier mensuel public désactive les jours sans disponibilités réelles.
- Exports privés : CSV des rendez-vous et sauvegarde JSON des rendez-vous, paramètres, articles, sections du site et photographies importées. Le JSON est un export de sauvegarde ; aucune restauration automatique n’est proposée. Les CSV neutralisent les formules issues des champs clients.
- Blog éditable : brouillons, aperçu, publication, catégories, introduction, paragraphes et photographies. Trois textes de départ proposés sont modifiables depuis l’administration.
- Administration protégée par Better Auth (e-mail et mot de passe), avec inscriptions publiques désactivées et liste d’adresses autorisées côté serveur. Les API privées contrôlent aussi cette autorisation. Aucun secret dans le navigateur.

## Ce qui reste à connecter avant une ouverture réelle

Le site est livré avec les réservations publiques désactivées. L’interface et la base sont opérationnelles ; aucun encaissement ni envoi réel n’a été testé sans les comptes de Marie.

1. Créer l’adresse professionnelle de Marie et la renseigner dans **Réglages**. Configurer un domaine expéditeur vérifié pour l’envoi avec Resend (`RESEND_API_KEY`, `EMAIL_FROM`). Prévoir SPF/DKIM et contrôler réception/délivrabilité.
2. Confirmer avec BRED le contrat **Cyberplus / Systempay API Formulaire**, récupérer l’identifiant boutique et la clé HMAC-SHA-256. `BRED_SITE_ID`, `BRED_KEY`, `BRED_MODE`. Si le contrat utilise un autre produit, adapter le connecteur avant toute activation. Configurer dans Systempay les notifications vers `https://<domaine>/api/payment/notify`, y compris paiements refusés et reprises après échec de notification. Le retour navigateur ne confirme jamais le paiement.
3. Renseigner les informations de l’entreprise, les conditions de réservation/annulation, la politique de conservation, les droits des clients et les informations juridiques applicables. La page actuelle indique explicitement qu’elles restent à finaliser. Prévoir les sauvegardes et les procédures d’accès/suppression des données avant de collecter de vrais clients.
4. Lorsque BRED et les e-mails sont configurés et que `BRED_MODE=TEST`, le parcours de paiement de test devient accessible uniquement à un administrateur connecté, même si les réservations publiques sont fermées. Tester en environnement bancaire TEST, vérifier le montant signé, les notifications, les refus, les doublons et les paiements tardifs. Une transaction reçue après expiration est signalée **Paiement à vérifier**, sans reconfirmer un créneau déjà libéré. Marie peut l’annuler puis enregistrer le remboursement réalisé dans BRED. Les remboursements ne sont jamais déclenchés par le site.
5. Le site de test est public. Avant d’accepter de vrais paiements, vérifier que l’URL de notification est joignable sans connexion. Ne mettre `PUBLIC_CALLBACK_READY=true` qu’après cette vérification. Le mode `PRODUCTION` et toutes les connexions sont requis pour ouvrir les réservations dans les réglages.
6. Ajouter l’adresse du compte de Marie à `ADMIN_EMAILS` et lui accorder l’accès approprié au site. Cette variable est indépendante de son adresse de réception des réservations.

## E-mails et consultations à distance

La confirmation bancaire signée est la source de vérité. Après paiement accepté : conservation du rendez-vous, e-mail au client et e-mail à Marie avec les horaires, le téléphone et le déroulé de la séance. Les notifications sont idempotentes : clés d’idempotence Resend et indicateurs d’envoi en base. Un problème reste visible dans l’administration avec un bouton **Réessayer les confirmations**. La banque reçoit une erreur temporaire si une confirmation doit être réessayée. Les changements de date et annulations suivent la même chaîne.

Ne pas annoncer que tous les services sont prêts sur la seule présence de leurs variables : une recette avec les comptes réels est nécessaire. Les intégrations externes ont été implémentées d’après leurs documentations, mais pas exercées avec de vraies clés.

## Version de test Vercel

Projet `marie-cerulis-test`, équipe NOK’S (`norman-6845s-projects`). Base Neon gratuite, région Francfort, dédiée à cette recette. Les environnements Preview et Development utilisent cette base ; aucune connexion de production n’est configurée.

Le site de test est public, sans connexion Vercel. L’administration et la publication des contenus demandent une session Better Auth autorisée. Les identifiants de test sont transmis séparément et ne figurent pas dans ce dépôt.

Avec `APP_TEST_MODE=true`, hors environnement Vercel Production, un administrateur connecté peut effectuer une réservation fictive depuis le parcours client. Elle est réellement conservée en base et bloque le créneau, sans appel bancaire ni envoi d’e-mail. Le bouton et la confirmation indiquent explicitement le mode de test. Les visiteurs anonymes ne peuvent pas réserver tant que les intégrations réelles ne sont pas prêtes.

## Modifier le site sans coder

Se connecter à **Espace Marie**, puis choisir **Modifier le site**. Cliquer sur la section à modifier (ou la choisir dans la barre d’édition), adapter les textes et importer une photographie. **Voir l’aperçu** montre les changements dans la page sans les publier. **Publier les modifications** les rend visibles à tous ; **Annuler** les abandonne. Les liens de navigation de la barre d’édition donnent accès aux autres pages.

Le portrait propose un cadre doux fondu dans les vagues, un rectangle aux angles doux, un ovale ou un rectangle droit. Les photographies JPG/PNG/WebP sont redimensionnées dans le navigateur (1 800 px maximum) et stockées en PostgreSQL, jusqu’à 3 Mo par fichier après préparation. Seuls les administrateurs peuvent importer et publier. Chaque section possède une révision pour refuser une publication concurrente périmée. Le texte est rendu par React sans HTML libre.

Cliquer sur un article en mode édition ouvre son formulaire dans le journal de l’administration. Les tarifs et durées se modifient dans **Consultations & tarifs**, les horaires dans **Disponibilités**. Le stockage utilise les tables `site_content` et `site_media`, incluses dans l’export JSON privé. La migration 002 passe une seule fois les trois consultations à deux heures sans modifier les rendez-vous déjà enregistrés.

## Développement


Node.js 24. Installation : `npm ci`. Copier `.env.example` vers `.env.local`, puis renseigner les variables du projet de test. Ne pas utiliser de données de clients réels.

```sh
npm run db:migrate
npm run dev
npm run typecheck
npm test
# Serveur local sur le port 3000, identifiants de recette dans .env.local.
node --env-file=.env.local --test tests/api.test.mjs
npm run build
```

Les migrations PostgreSQL et Better Auth sont appliquées séparément avant déploiement. Les écritures de créneaux utilisent des transactions sérialisables et une clé unique par quart d’heure. Les erreurs de concurrence sont réessayées de manière bornée.

Les tests d’intégration refusent les URL distantes. Ils couvrent les autorisations, les protections d’origine, les réservations concurrentes, les déplacements, les révisions, les annulations, les exceptions, les tarifs, les exports, le blog, les notifications bancaires falsifiées, la date de naissance obligatoire, le téléphone obligatoire pour le soin énergétique, les réservations de deux heures, la publication concurrente, l’échappement des textes et les imports de photos. Les données fictives créées par ces tests sont nettoyées à leur terme.

## Publication et secrets

Déployer sur Vercel avec le framework Next.js, Node 24 et la région `fra1`. `.env.local`, `.vercel`, les dépendances et les sorties de compilation sont ignorés. Configurer `DATABASE_URL`, `BETTER_AUTH_SECRET` et `ADMIN_EMAILS` côté serveur. Le mot de passe est stocké haché par Better Auth ; les inscriptions publiques sont fermées. Une session valide est contrôlée sur chaque API d’administration.

La version Cloudflare/Sites existante reste dans son propre checkout, indépendante de cette adaptation Vercel. Avant toute ouverture réelle, remplacer l’accès de recette, créer l’accès personnel de Marie, désactiver `APP_TEST_MODE`, connecter les services ci-dessus et refaire une recette réelle. Ne pas promouvoir le Preview en production sans sa propre base et ses variables.

## Références techniques et images

- [BRED : encaissement à distance](https://www.bred.fr/actualites/encaissement-a-distance-carte-bancaire)
- [Lyra : API Formulaire et notifications signées](https://docs.lyra.com/en/collect/form-payment/standard-payment/sitemap.html)
- [Resend : envoi d’e-mails](https://resend.com/docs/api-reference/emails/send-email)

Provenance des photographies et licences de polices : `public/ASSET-SOURCES.txt` et `public/fonts/*OFL.txt`. Les images et les polices sont servies localement. Le site de référence de la coach a servi d’inspiration de composition ; son code, sa typographie sous licence et ses textes n’ont pas été copiés.

La première consultation et le suivi naturopathique créent un lien Google Meet à la confirmation (variables `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`, `GOOGLE_CALENDAR_ID`). Le soin énergétique ne crée pas de visioconférence : Marie appelle avant de commencer puis après pour prévenir de la fin du soin. Ces appels ne sont pas automatisés.

La durée affichée au client est éditable dans la section de chaque accompagnement. Elle est indépendante de la durée bloquée dans le calendrier : le suivi naturopathique affiche 1 h 15 et bloque 120 minutes. Les créneaux existants gardent leur durée enregistrée.

Horaires habituels : lundi, mardi, jeudi et vendredi, 9 h 30–11 h 30, 11 h 30–13 h 30, 14 h 30–16 h 30 et 16 h 30–18 h 30 (Paris). Les journées particulières permettent d’ouvrir/fermer chaque créneau ou toute la journée, y compris un mercredi ou le week-end.
