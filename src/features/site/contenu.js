// Textes du site public SYNCHRO (cabinet). Relus et VALIDÉS par le fondateur le 2026-12-22.
// Règle : rien d'inventé (pas de chiffres, de témoignages ni de coordonnées non fournis).

// Coordonnées du cabinet : laisser vide tant que le fondateur ne les a pas données (le bloc ne s'affiche pas).
export const CONTACT = {
  whatsapp: "+225 07 49 66 06 43",
  email: "zohjunior@gmail.com",
};

// Mêmes clés que worker/demandes.js (DOMAINES).
export const DOMAINES = [
  { key: "organisation", titre: "Organisation", texte: "Qui fait quoi, quand et comment : des rôles clairs, des priorités tenues, plus rien qui se perd." },
  { key: "structuration", titre: "Structuration", texte: "Poser des bases solides : organigramme, procédures et outils adaptés à votre taille." },
  { key: "fonctionnement", titre: "Fonctionnement", texte: "Fluidifier le quotidien : l'information circule, les réunions servent, les décisions sont suivies." },
  { key: "productivite", titre: "Productivité", texte: "Faire mieux avec le même temps : méthodes, planification, fin des pertes de temps." },
  { key: "comptabilite", titre: "Comptabilité", texte: "Remettre de l'ordre dans vos comptes : recettes, dépenses, trésorerie et pièces bien classées." },
  { key: "gestion", titre: "Gestion", texte: "Piloter avec des repères : tableaux de bord, budgets, stocks, suivi des clients et fournisseurs." },
  { key: "repositionnement", titre: "Repositionnement", texte: "Quand le marché change : revoir votre offre, vos clients cibles et votre façon de vendre." },
  { key: "crise", titre: "Crises internes", texte: "Conflits, départs, perte de confiance, avec une équipe ou un associé : retrouver le calme et repartir." },
];

export const OFFRE_LEADERSHIP = {
  key: "leadership",
  titre: "Programme Leadership",
  texte: "Pour les dirigeants et les managers : se connaître, s'adapter, inspirer, s'ancrer. Questionnaires, mises en pratique et attestation.",
};

export const SIGNES = [
  "Tout repose sur vos épaules, et rien n'avance quand vous n'êtes pas là.",
  "Les tâches tombent entre deux personnes et personne ne les rattrape.",
  "Vous ne savez plus vraiment où en sont vos comptes.",
  "L'argent de l'activité et votre argent personnel se mélangent.",
  "Vous vendez beaucoup, mais il ne reste rien à la fin du mois.",
  "Vous travaillez beaucoup, sans voir les résultats suivre.",
  "Votre marché a changé et votre offre ne suit plus.",
  "Des tensions internes freinent toute l'équipe.",
];

// Questions fréquentes (validées par le fondateur). Aucun prix ni durée inventés.
export const FAQ = [
  {
    q: "Est-ce pour moi si mon activité est petite ?",
    r: "Oui. Nous accompagnons aussi bien les entreprises que les entrepreneurs seuls. Peu importe la taille : si vous sentez que votre activité manque de structure, nous pouvons vous aider.",
  },
  {
    q: "Mes informations restent-elles confidentielles ?",
    r: "Oui. Chaque client ne voit que son propre espace, et vos informations servent uniquement à votre accompagnement : elles ne sont ni vendues, ni utilisées pour de la publicité.",
  },
  {
    q: "Combien ça coûte ?",
    r: "Le premier échange, autour de votre diagnostic, sert à comprendre votre situation. Nous convenons ensuite ensemble de la formule et des conditions adaptées à vos besoins.",
  },
  {
    q: "Combien de temps dure l'accompagnement ?",
    r: "Cela dépend de votre situation et de vos objectifs. Nous avançons par étapes, avec des séances régulières, jusqu'à ce que les choses tiennent par elles-mêmes.",
  },
  {
    q: "Comment commencer ?",
    r: "Décrivez votre situation en quelques lignes via le formulaire, ou écrivez-nous sur WhatsApp. Un consultant vous recontacte pour un premier échange.",
  },
];

export const ETAPES = [
  { n: "01", titre: "Diagnostic", texte: "Nous écoutons et mesurons où vous en êtes : ce qui marche, ce qui bloque, ce qui coûte." },
  { n: "02", titre: "Plan d'action", texte: "Des actions concrètes, chacune avec un responsable et une échéance, classées par priorité, et des fiches pratiques à remplir." },
  { n: "03", titre: "Accompagnement", texte: "Des séances régulières pour avancer, ajuster et lever les obstacles au fil de l'eau." },
  { n: "04", titre: "Résultats", texte: "Des repères mesurés au départ puis en cours de route, pour voir le chemin parcouru." },
];

// Ce que l'accompagnement cherche à obtenir (objectifs visés, pas de résultats promis ni chiffrés).
// Chaque ligne répond à un signe de la section « Vous vous reconnaissez ? ».
export const RESULTATS = [
  { avant: "Tout reposait sur vos épaules.", apres: "L'activité tourne même quand vous n'êtes pas là : les rôles et les façons de faire sont posés." },
  { avant: "Les tâches tombaient entre deux personnes.", apres: "Chaque tâche a un responsable, et plus rien ne se perd." },
  { avant: "Vous ne saviez plus où en étaient vos comptes.", apres: "Vous savez, à tout moment, ce que l'activité a et ce qu'elle gagne vraiment." },
  { avant: "L'argent de l'activité et le vôtre se mélangeaient.", apres: "Deux poches bien séparées, et une rémunération fixe que vous vous versez." },
  { avant: "Beaucoup de ventes, mais rien à la fin du mois.", apres: "Des prix qui couvrent vos coûts et votre temps : chaque vente rapporte." },
  { avant: "Vous avanciez sans cap ni repères.", apres: "Un cap écrit et quelques chiffres qui vous disent, chaque semaine, si vous allez bien." },
];
