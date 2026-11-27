# Marie Cerulis — naturopathie & énergétique

Site français avec une identité marine, des consultations en visioconférence, un parcours de réservation, un calendrier d’administration et un journal éditorial. Réalisé avec Next.js 16 / React 19, Vercel et une base PostgreSQL Neon persistante. Les données métier ne sont pas stockées dans le navigateur.

## Fonctionnalités

- Accueil, présentation, accompagnements et tarifs, journal et articles, réservation, informations de confidentialité.
- Tarifs, durées et activation des trois consultations modifiables dans **Consultations & tarifs** ; synchronisation avec le site et le calendrier. Les rendez-vous existants conservent leur montant et leur durée. Valeurs initiales : première consultation : 95 €, 120 minutes bloquées (durée annoncée : 1 h 30 à 2 h). Suivis naturopathique et énergétique : 65 €, 75 minutes.
- Horaires initiaux : lundi, mardi, jeudi et vendredi, 09:30–18:00, Europe/Paris. Plages hebdomadaires multiples et exceptions par date ; ouverture possible d’un jour habituellement fermé.
- Calendrier par semaine, liste/recherche et filtres de statut, ajout manuel en cliquant dans une case, déplacement par glisser-déposer avec validation ou formulaire, annulation. Les horaires hors 08:00–20:00 étendent automatiquement la grille.
- Fiche client : identité, e-mail, adresse de facturation complète, pays, motif et consentement ; affichage international des heures. Modification de la fiche depuis le rendez-vous et renvoi des confirmations lors des changements.
- Verrouillage atomique de tous les quarts d’heure occupés : une seule réservation peut gagner une course concurrente. Durée de réservation provisoire : 20 minutes. Délai minimum et horizon réglables ; valeurs initiales : 1 heure et 180 jours. Le calendrier mensuel public désactive les jours sans disponibilités réelles.
- Exports privés : CSV des rendez-vous et sauvegarde JSON des rendez-vous, paramètres et articles. Le JSON est un export de sauvegarde ; aucune restauration automatique n’est proposée. Les CSV neutralisent les formules issues des champs clients.
- Blog éditable : brouillons, aperçu, publication, catégories, introduction, paragraphes et photographies. Trois textes de départ proposés sont modifiables depuis l’administration.
- Administration protégée par Better Auth (e-mail et mot de passe), avec inscriptions publiques désactivées et liste d’adresses autorisées côté serveur. Les API privées contrôlent aussi cette autorisation. Aucun secret dans le navigateur.

## Ce qui reste à connecter avant une ouverture réelle

Le site est livré avec les réservations publiques désactivées. L’interface et la base sont opérationnelles ; aucun encaissement ni envoi réel n’a été testé sans les comptes de Marie.

1. Créer l’adresse professionnelle de Marie et la renseigner dans **Réglages**. Configurer un domaine expéditeur vérifié pour l’envoi avec Resend (`RESEND_API_KEY`, `EMAIL_FROM`). Prévoir SPF/DKIM et contrôler réception/délivrabilité.
2. Confirmer avec BRED le contrat **Cyberplus / Systempay API Formulaire**, récupérer l’identifiant boutique et la clé HMAC-SHA-256. `BRED_SITE_ID`, `BRED_KEY`, `BRED_MODE`. Si le contrat utilise un autre produit, adapter le connecteur avant toute activation. Configurer dans Systempay les notifications vers `https://<domaine>/api/payment/notify`, y compris paiements refusés et reprises après échec de notification. Le retour navigateur ne confirme jamais le paiement.
3. Connecter le compte Google qui organisera les rendez-vous. Les variables Google correspondent à un client OAuth autorisé pour Calendar (`https://www.googleapis.com/auth/calendar.events`) avec un jeton de renouvellement obtenu avec l’accord de Marie. L’événement possède un identifiant déterministe, crée un Google Meet unique et ne contient pas le motif de consultation. Le site utilise Google Meet ; Zoom n’est pas connecté.
4. Renseigner les informations de l’entreprise, les conditions de réservation/annulation, la politique de conservation, les droits des clients et les informations juridiques applicables. La page actuelle indique explicitement qu’elles restent à finaliser. Prévoir les sauvegardes et les procédures d’accès/suppression des données avant de collecter de vrais clients.
5. Lorsque les trois services sont configurés et que `BRED_MODE=TEST`, le parcours de paiement de test devient accessible uniquement à un administrateur connecté, même si les réservations publiques sont fermées. Tester en environnement bancaire TEST, vérifier le montant signé, les notifications, les refus, les doublons et les paiements tardifs. Une transaction reçue après expiration est signalée **Paiement à vérifier**, sans reconfirmer un créneau déjà libéré. Marie peut l’annuler puis enregistrer le remboursement réalisé dans BRED. Les remboursements ne sont jamais déclenchés par le site.
6. Le site est actuellement privé. Avant d’accepter de vrais paiements, rendre les pages publiques sur décision du propriétaire et vérifier que l’URL de notification est joignable sans connexion. Ne mettre `PUBLIC_CALLBACK_READY=true` qu’après cette vérification. Le mode `PRODUCTION` et toutes les connexions sont requis pour ouvrir les réservations dans les réglages.
7. Ajouter l’adresse du compte de Marie à `ADMIN_EMAILS` et lui accorder l’accès approprié au site. Cette variable est indépendante de son adresse de réception des réservations.

## E-mails et visioconférence

La confirmation bancaire signée est la source de vérité. Après paiement accepté : conservation du rendez-vous, création de l’événement Meet, e-mail au client et e-mail à Marie. Les notifications sont idempotentes : événement Google à identifiant stable, clés d’idempotence Resend et indicateurs d’envoi en base. Un problème reste visible dans l’administration avec un bouton **Réessayer les confirmations**. La banque reçoit une erreur temporaire si une confirmation doit être réessayée. Les changements de date et annulations suivent la même chaîne.

Ne pas annoncer que tous les services sont prêts sur la seule présence de leurs variables : une recette avec les comptes réels est nécessaire. Les intégrations externes ont été implémentées d’après leurs documentations, mais pas exercées avec de vraies clés.

## Version de test Vercel

Projet `marie-cerulis-test`, équipe NOK’S (`norman-6845s-projects`). Base Neon gratuite, région Francfort, dédiée à cette recette. Les environnements Preview et Development utilisent cette base ; aucune connexion de production n’est configurée.

Le Preview est protégé par Vercel. L’administration demande en plus son mot de passe. Les identifiants de test sont transmis séparément et ne figurent pas dans ce dépôt.

Avec `APP_TEST_MODE=true`, hors environnement Vercel Production, un administrateur connecté peut effectuer une réservation fictive depuis le parcours client. Elle est réellement conservée en base et bloque le créneau, sans appel bancaire, sans e-mail et sans création de visio. Le bouton et la confirmation indiquent explicitement le mode de test. Les visiteurs anonymes ne peuvent pas réserver tant que les intégrations réelles ne sont pas prêtes.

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

Les tests d’intégration refusent les URL distantes. Ils couvrent les autorisations, les protections d’origine, les réservations concurrentes, les déplacements, les révisions, les annulations, les exceptions, les tarifs, les exports, le blog et les notifications bancaires falsifiées.

## Publication et secrets

Déployer sur Vercel avec le framework Next.js, Node 24 et la région `fra1`. `.env.local`, `.vercel`, les dépendances et les sorties de compilation sont ignorés. Configurer `DATABASE_URL`, `BETTER_AUTH_SECRET` et `ADMIN_EMAILS` côté serveur. Le mot de passe est stocké haché par Better Auth ; les inscriptions publiques sont fermées. Une session valide est contrôlée sur chaque API d’administration.

La version Cloudflare/Sites existante reste dans son propre checkout, indépendante de cette adaptation Vercel. Avant toute ouverture réelle, remplacer l’accès de recette, créer l’accès personnel de Marie, désactiver `APP_TEST_MODE`, connecter les services ci-dessus et refaire une recette réelle. Ne pas promouvoir le Preview en production sans sa propre base et ses variables.

## Références techniques et images

- [BRED : encaissement à distance](https://www.bred.fr/actualites/encaissement-a-distance-carte-bancaire)
- [Lyra : API Formulaire et notifications signées](https://docs.lyra.com/en/collect/form-payment/standard-payment/sitemap.html)
- [Google Calendar : création d’événements et conférences](https://developers.google.com/workspace/calendar/api/guides/create-events)
- [Google OAuth : accès hors ligne](https://developers.google.com/identity/protocols/oauth2/web-server#offline)
- [Resend : envoi d’e-mails](https://resend.com/docs/api-reference/emails/send-email)

Provenance des photographies et licences de polices : `public/ASSET-SOURCES.txt` et `public/fonts/*OFL.txt`. Les images et les polices sont servies localement. Le site de référence de la coach a servi d’inspiration de composition ; son code, sa typographie sous licence et ses textes n’ont pas été copiés.
