import type { Post } from "./model";
export const STARTER_POSTS: Post[] = [
  {
    id: "ecouter",
    slug: "retrouver-son-propre-rythme",
    title: "Et si l’on retrouvait son propre rythme ?",
    category: "Au quotidien",
    excerpt:
      "Faire un peu de place dans nos journées pour observer ce qui nous convient vraiment.",
    image: "ocean",
    published: 1,
    updated: Date.UTC(2026, 10, 20),
    body: "Nos journées se remplissent parfois avant même que nous ayons pris le temps de les habiter. Entre les habitudes, les sollicitations et les obligations, il reste peu de place pour une question simple : de quoi ai-je besoin aujourd’hui ?\n\nRetrouver son rythme commence par observer, sans chercher immédiatement à changer. À quel moment avez-vous envie de sortir ? De vous poser ? D’échanger ou de rester au calme ? Un carnet peut aider à remarquer ces variations, sans en faire un exercice de performance.\n\nVous pouvez choisir un petit rendez-vous avec vous-même : ouvrir la fenêtre le matin, marcher quelques minutes ou prendre un repas loin des écrans. L’important est de trouver un geste qui ait du sens pour vous.\n\nIl n’existe pas un rythme parfait à suivre. Il y a le vôtre, qui évolue avec les saisons et les moments de vie.",
  },
  {
    id: "ocean",
    slug: "la-mer-comme-invitation-a-ralentir",
    title: "La mer, une invitation à ralentir",
    category: "Connexion au vivant",
    excerpt:
      "Regarder les vagues, écouter le vent : une parenthèse toute simple, sans objectif à atteindre.",
    image: "whale",
    published: 1,
    updated: Date.UTC(2026, 10, 20),
    body: "Face à la mer, le paysage change sans cesse. Les vagues ne se ressemblent jamais tout à fait. On peut simplement les regarder, sans attendre autre chose de cet instant.\n\nCette attention au vivant peut aussi se retrouver loin du littoral. Une averse derrière la fenêtre, un arbre que l’on croise chaque jour, le bruit du vent : autant de points de rencontre avec ce qui nous entoure.\n\nLa prochaine fois que vous en avez envie, arrêtez-vous quelques instants. Observez une couleur, un son, une texture. Il n’y a rien à réussir. Seulement un moment à vivre.",
  },
  {
    id: "premier",
    slug: "preparer-sa-premiere-consultation",
    title: "Votre première consultation, simplement",
    category: "L’accompagnement",
    excerpt:
      "Un lieu calme et une connexion internet pour notre première rencontre en visio.",
    image: "marie",
    published: 1,
    updated: Date.UTC(2026, 10, 20),
    body: "Une première consultation est avant tout une rencontre. Nous prenons le temps de parler de votre quotidien, de vos attentes et de ce qui vous amène.\n\nLe premier rendez-vous se déroule en visioconférence et dure environ 1h30 à 2h. Cette anamnèse permet à Marie de mieux vous connaître et de comprendre vos besoins. Vous recevez ensuite une fiche de conseils personnalisés. Prévoyez un endroit calme et utilisez le lien de visio envoyé avec votre confirmation.\n\nVous pouvez noter quelques questions avant notre échange, mais rien ne vous oblige à préparer un récit complet. Nous avancerons ensemble, à votre rythme.\n\nL’accompagnement en naturopathie ou en énergétique ne remplace pas un suivi médical. Vos traitements et les recommandations de vos professionnels de santé restent vos références.",
  },
];
