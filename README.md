# Marie Cerulis · Naturopathie

Maquette responsive en HTML, CSS et JavaScript natifs. Aucun framework, paquet npm ou service tiers nécessaire pour afficher le site. Le fichier `index.html` peut être ouvert directement dans un navigateur.

## Aperçu local

Avec Python 3 et Node.js installés :

```sh
npm run dev
```

Ouvrir http://127.0.0.1:4173. Aucun `npm install` n’est nécessaire.

## Export statique

```sh
npm run check
npm run build
npm run preview
```

Le répertoire `dist/` contient le site autonome, prêt pour un hébergement statique. La configuration `.openai/hosting.json` correspond à l’aperçu privé Sites.

## Direction artistique

Fond lait, vert olive, sauge, citron doux et abricot. Corben pour les titres sculpturaux, Manrope pour la lecture. Portrait fourni par le client, formes organiques, compositions asymétriques et illustrations vectorielles créées pour cette maquette.

Animations d’entrée, ruban et photographie liés au défilement, onglets d’accompagnement, accordéons, navigation mobile et exercice de respiration facultatif de trois cycles. Le mouvement respecte `prefers-reduced-motion` ; un bouton en pied de page permet aussi de le désactiver. Navigation clavier et dialogue natif avec retour du focus.

Les paragraphes sont volontairement en lorem ipsum. Les réservations ne sont pas connectées : les boutons ouvrent une fenêtre indiquant leur indisponibilité. Aucune donnée personnelle n’est collectée ou envoyée. Les coordonnées, contenus et mentions légales devront être fournis avant une mise en ligne professionnelle publique.

## Fichiers

- `index.html` : structure, contenus et SVG.
- `styles.css` : mise en page, responsive, typographie et animations.
- `app.js` : interactions accessibles, gestion du mouvement et respiration.
- `assets/` : portrait, forêt, favicon et polices locales.
- `scripts/build.mjs` : copie déterministe des fichiers vers `dist/`.

## Crédits

- Portrait de Marie Cerulis : image fournie pour ce projet.
- Forêt : photographie Unsplash, https://images.unsplash.com/photo-1441974231531-c6227db76b6e ; utilisation selon la licence Unsplash, https://unsplash.com/license.
- Corben, Vernon Adams : https://fonts.google.com/specimen/Corben, licence SIL Open Font License.
- Manrope, Mikhail Sharanda : https://fonts.google.com/specimen/Manrope, licence SIL Open Font License.
- Les licences des polices sont incluses dans `assets/fonts/`.
