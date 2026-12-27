// SYNCHRO — Diagnostic express (auto-diagnostic rempli par le client, par entreprise).
// Logique partagée (worker, interface et tests). Une seule source de vérité.
//
// Le client répond à UNE question forte par cause d'échec (Oui / Parfois / Non).
// SYNCHRO note chaque cause, nomme les points qui coincent, puis assemblera le plan.
// Les 15 questions sont la question phare de chaque module (voir shared/modules.js) ;
// pour toutes, la bonne réponse est « oui ». Notation : oui = 2, parfois = 1, non = 0.

export const REPONSES = ["oui", "parfois", "non"];
export const LIBELLE_REPONSE = { oui: "Oui", parfois: "Parfois", non: "Non" };

export const MAX_NOM_ENTREPRISE = 160;
export const MAX_DIAGNOSTICS_PAR_CLIENT = 200;

// Les 15 causes, dans l'ordre d'affichage, groupées par famille. `module` = clé du module
// d'accompagnement correspondant (shared/modules.js), pour assembler le plan ensuite.
export const CAUSES = [
  { key: "caisse-melangee", module: "caisse-melangee", famille: "L'argent", titre: "La caisse mélangée", question: "L'activité a-t-elle son propre compte (banque ou Mobile Money), séparé du vôtre ?" },
  { key: "tresorerie-aveugle", module: "tresorerie-aveugle", famille: "L'argent", titre: "La trésorerie à l'aveugle", question: "Savez-vous à tout moment combien d'argent l'activité a, en caisse et sur ses comptes ?" },
  { key: "prix-mal-calcules", module: "prix-mal-calcules", famille: "L'argent", titre: "Les prix mal calculés", question: "Connaissez-vous le coût de revient exact de vos principaux produits ou services ?" },
  { key: "obligations-oubliees", module: "obligations-oubliees", famille: "L'argent", titre: "Les obligations oubliées", question: "Avez-vous une liste écrite de toutes vos obligations (impôts, cotisations, loyer, assurances, renouvellements) ?" },
  { key: "depenses-mal-choisies", module: "depenses-mal-choisies", famille: "L'argent", titre: "Les dépenses mal choisies", question: "Avant une grosse dépense, vous demandez-vous ce qu'elle va rapporter ou faire économiser ?" },
  { key: "dirigeant-fait-tout", module: "dirigeant-fait-tout", famille: "Le dirigeant", titre: "Le dirigeant qui fait tout", question: "Savez-vous combien d'heures vous travaillez chaque semaine ?" },
  { key: "pilotage-jour-le-jour", module: "pilotage-jour-le-jour", famille: "Le dirigeant", titre: "Le pilotage au jour le jour", question: "Avez-vous des objectifs écrits pour les 12 prochains mois ?" },
  { key: "pression-entourage", module: "pression-entourage", famille: "Le dirigeant", titre: "La pression de l'entourage", question: "Savez-vous combien vous donnez ou prêtez chaque mois à la famille et aux proches ?" },
  { key: "roles-flous", module: "roles-flous", famille: "L'organisation", titre: "Les rôles flous", question: "Pour chaque tâche qui revient (ouvrir, vendre, livrer, encaisser, commander), sait-on clairement qui s'en occupe ?" },
  { key: "tout-dans-les-tetes", module: "tout-dans-les-tetes", famille: "L'organisation", titre: "Tout dans les têtes", question: "Si vous ou une personne clé êtes absent une semaine, l'activité continue-t-elle normalement ?" },
  { key: "information-circule-mal", module: "information-circule-mal", famille: "L'organisation", titre: "L'information circule mal", question: "Les consignes importantes sont-elles données par écrit, et pas seulement de vive voix ?" },
  { key: "offre-depassee", module: "offre-depassee", famille: "Le marché", titre: "L'offre dépassée", question: "Vos ventes sont-elles stables ou en hausse sur les 12 derniers mois ?" },
  { key: "dependance-client-fournisseur", module: "dependance-client-fournisseur", famille: "Le marché", titre: "La dépendance client / fournisseur", question: "Savez-vous quelle part de vos ventes fait chacun de vos 5 plus gros clients ?" },
  { key: "ventes-au-hasard", module: "ventes-au-hasard", famille: "Le marché", titre: "Les ventes au hasard", question: "Avez-vous un objectif de ventes chiffré pour le mois ?" },
  { key: "conflits-recrutements", module: "conflits-recrutements", famille: "Les personnes", titre: "Les conflits & recrutements", question: "Les désaccords sont-ils dits et réglés rapidement, plutôt que laissés traîner ?" },
];

export const CAUSE_CLES = CAUSES.map((c) => c.key);
export const FAMILLES = [...new Set(CAUSES.map((c) => c.famille))];

export const estReponse = (r) => REPONSES.includes(r);

// Vrai si l'objet contient une réponse valide pour chacune des 15 causes (ni plus, ni moins).
export function reponsesCompletes(reponses) {
  if (!reponses || typeof reponses !== "object") return false;
  const cles = Object.keys(reponses);
  if (cles.length !== CAUSES.length) return false;
  return CAUSES.every((c) => estReponse(reponses[c.key]));
}

// Score d'une cause : oui = 2 (bon), parfois = 1, non = 0. Tout est « oui » = bonne réponse.
export const scoreCause = (reponse) => (reponse === "oui" ? 2 : reponse === "parfois" ? 1 : 0);

// Notation d'un diagnostic complet.
// Renvoie le total, le pourcentage, une note 1–5, le détail par cause et la liste des points
// faibles (score < 2), du plus douloureux au moins douloureux, dans l'ordre des familles.
export function noterDiagnostic(reponses) {
  const parCause = CAUSES.map((c) => {
    const reponse = reponses?.[c.key] || null;
    return { key: c.key, module: c.module, famille: c.famille, titre: c.titre, reponse, score: scoreCause(reponse) };
  });
  const points = parCause.reduce((s, x) => s + x.score, 0);
  const max = CAUSES.length * 2;
  const pct = max ? Math.round((points / max) * 100) : 0;
  const note = pct < 20 ? 1 : pct < 40 ? 2 : pct < 60 ? 3 : pct < 80 ? 4 : 5;
  // Les plus faibles d'abord (score croissant), puis l'ordre des causes (familles).
  const faibles = parCause
    .filter((x) => x.score < 2)
    .sort((a, b) => a.score - b.score || CAUSE_CLES.indexOf(a.key) - CAUSE_CLES.indexOf(b.key));
  return { points, max, pct, note, parCause, faibles };
}

// Le constat d'ensemble : une phrase franche selon la note (1 = critique … 5 = excellent).
// niveau sert à la couleur (rouge pour critique/fragile, orange pour moyen, vert sinon).
const VERDICTS = {
  1: { niveau: "critique", phrase: "Aujourd'hui, votre entreprise marche sur une corde raide : presque tout reste à mettre en place, et le moindre imprévu peut tout arrêter." },
  2: { niveau: "fragile", phrase: "Votre entreprise avance à l'aveugle. Plusieurs failles sérieuses lui coûtent de l'argent et du temps chaque mois, souvent sans que vous le voyiez." },
  3: { niveau: "moyen", phrase: "Votre entreprise tient debout, mais des failles freinent sa croissance et grignotent vos gains. Vous pouvez faire bien mieux." },
  4: { niveau: "bon", phrase: "Votre entreprise est plutôt bien tenue. Il reste quelques points à verrouiller pour passer un cap." },
  5: { niveau: "excellent", phrase: "Votre entreprise est solidement gérée. Gardez le cap et surveillez les rares points encore à parfaire." },
};
export const verdict = (note) => VERDICTS[note] || VERDICTS[3];
