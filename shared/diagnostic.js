// SYNCHRO — Diagnostic (auto-diagnostic rempli par le client, par entreprise).
// Logique partagée (worker, interface et tests). Une seule source de vérité.
//
// Trois profondeurs :
//  - express    : 1 question forte par cause  (15 questions)
//  - approfondi  : 2 questions par cause       (30 questions)
//  - complet     : toutes les questions des modules (jusqu'à ~135, selon le profil)
// Les 2 premières questions de chaque cause sont figées ici (express/approfondi, déjà validées) ;
// les suivantes du bilan complet sont lues dans shared/modules.js (source unique), filtrées par profil.
// Chaque question porte sa « bonne » réponse (parfois « non »). Notation d'une réponse :
// bonne = 2, « parfois » = 1, mauvaise = 0. Le score d'une cause est la moyenne de ses réponses
// (0 à 2), donc toutes les profondeurs se notent sur la même échelle et partagent le même plan.

import { moduleParCle } from "./modules.js";

export const REPONSES = ["oui", "parfois", "non"];
export const LIBELLE_REPONSE = { oui: "Oui", parfois: "Parfois", non: "Non" };

export const MAX_NOM_ENTREPRISE = 160;
export const MAX_DIAGNOSTICS_PAR_CLIENT = 200;

// Les profondeurs disponibles, et combien de questions par cause chacune demande.
export const PROFONDEUR_DEFAUT = "express";
export const PROFONDEURS = [
  { key: "express", questionsParCause: 1, label: "Express", sousTitre: "15 questions · ~5 min" },
  { key: "approfondi", questionsParCause: 2, label: "Approfondi", sousTitre: "30 questions · ~10 min" },
  { key: "complet", questionsParCause: null, label: "Complet", sousTitre: "toutes les questions · ~20 min" },
];
// Nombre de questions par cause : null = toutes (bilan complet).
const PAR_CAUSE = Object.fromEntries(PROFONDEURS.map((p) => [p.key, p.questionsParCause]));

// Les 15 causes, dans l'ordre d'affichage, groupées par famille.
// `module` = clé du module d'accompagnement correspondant (shared/modules.js), pour assembler le plan.
// `questions` : la 1re sert à l'express ; la 2e s'ajoute en approfondi. `question` reste la 1re (express).
export const CAUSES = [
  { key: "caisse-melangee", module: "caisse-melangee", famille: "L'argent", titre: "La caisse mélangée", questions: [
    { id: "caisse-melangee", texte: "L'activité a-t-elle son propre compte (banque ou Mobile Money), séparé du vôtre ?", bonne: "oui" },
    { id: "caisse-melangee__2", texte: "Payez-vous des dépenses personnelles ou familiales avec l'argent de l'activité ?", bonne: "non" },
  ] },
  { key: "tresorerie-aveugle", module: "tresorerie-aveugle", famille: "L'argent", titre: "La trésorerie à l'aveugle", questions: [
    { id: "tresorerie-aveugle", texte: "Savez-vous à tout moment combien d'argent l'activité a, en caisse et sur ses comptes ?", bonne: "oui" },
    { id: "tresorerie-aveugle__2", texte: "Prévoyez-vous, semaine par semaine, l'argent qui va entrer et sortir le mois prochain ?", bonne: "oui" },
  ] },
  { key: "prix-mal-calcules", module: "prix-mal-calcules", famille: "L'argent", titre: "Les prix mal calculés", questions: [
    { id: "prix-mal-calcules", texte: "Connaissez-vous le coût de revient exact de vos principaux produits ou services ?", bonne: "oui" },
    { id: "prix-mal-calcules__2", texte: "Dans ce coût, comptez-vous votre propre temps de travail ?", bonne: "oui" },
  ] },
  { key: "obligations-oubliees", module: "obligations-oubliees", famille: "L'argent", titre: "Les obligations oubliées", questions: [
    { id: "obligations-oubliees", texte: "Avez-vous une liste écrite de toutes vos obligations (impôts, cotisations, loyer, assurances, renouvellements) ?", bonne: "oui" },
    { id: "obligations-oubliees__2", texte: "Connaissez-vous la date limite de chacune de ces obligations ?", bonne: "oui" },
  ] },
  { key: "depenses-mal-choisies", module: "depenses-mal-choisies", famille: "L'argent", titre: "Les dépenses mal choisies", questions: [
    { id: "depenses-mal-choisies", texte: "Avant une grosse dépense, vous demandez-vous ce qu'elle va rapporter ou faire économiser ?", bonne: "oui" },
    { id: "depenses-mal-choisies__2", texte: "Avez-vous la liste écrite de toutes vos dépenses régulières (loyer, téléphone, transport, abonnements) ?", bonne: "oui" },
  ] },
  { key: "dirigeant-fait-tout", module: "dirigeant-fait-tout", famille: "Le dirigeant", titre: "Le dirigeant qui fait tout", questions: [
    { id: "dirigeant-fait-tout", texte: "Savez-vous combien d'heures vous travaillez chaque semaine ?", bonne: "oui" },
    { id: "dirigeant-fait-tout__2", texte: "Pouvez-vous vous absenter une semaine sans que l'activité s'arrête ?", bonne: "oui" },
  ] },
  { key: "pilotage-jour-le-jour", module: "pilotage-jour-le-jour", famille: "Le dirigeant", titre: "Le pilotage au jour le jour", questions: [
    { id: "pilotage-jour-le-jour", texte: "Avez-vous des objectifs écrits pour les 12 prochains mois ?", bonne: "oui" },
    { id: "pilotage-jour-le-jour__2", texte: "Connaissez-vous chaque semaine les quelques chiffres qui montrent si l'activité va bien ?", bonne: "oui" },
  ] },
  { key: "pression-entourage", module: "pression-entourage", famille: "Le dirigeant", titre: "La pression de l'entourage", questions: [
    { id: "pression-entourage", texte: "Savez-vous combien vous donnez ou prêtez chaque mois à la famille et aux proches ?", bonne: "oui" },
    { id: "pression-entourage__2", texte: "L'argent donné ou prêté aux proches sort-il parfois de la caisse ou du compte de l'activité ?", bonne: "non" },
  ] },
  { key: "roles-flous", module: "roles-flous", famille: "L'organisation", titre: "Les rôles flous", questions: [
    { id: "roles-flous", texte: "Pour chaque tâche qui revient (ouvrir, vendre, livrer, encaisser, commander), sait-on clairement qui s'en occupe ?", bonne: "oui" },
    { id: "roles-flous__2", texte: "Arrive-t-il qu'une tâche ne soit pas faite parce que chacun pensait qu'un autre s'en chargeait ?", bonne: "non" },
  ] },
  { key: "tout-dans-les-tetes", module: "tout-dans-les-tetes", famille: "L'organisation", titre: "Tout dans les têtes", questions: [
    { id: "tout-dans-les-tetes", texte: "Si vous ou une personne clé êtes absent une semaine, l'activité continue-t-elle normalement ?", bonne: "oui" },
    { id: "tout-dans-les-tetes__2", texte: "Les façons de faire importantes (vendre, préparer, livrer, encaisser, entretenir) sont-elles écrites quelque part ?", bonne: "oui" },
  ] },
  { key: "information-circule-mal", module: "information-circule-mal", famille: "L'organisation", titre: "L'information circule mal", questions: [
    { id: "information-circule-mal", texte: "Les consignes importantes sont-elles données par écrit, et pas seulement de vive voix ?", bonne: "oui" },
    { id: "information-circule-mal__2", texte: "Arrive-t-il qu'une commande, un message de client ou une promesse se perde entre deux personnes ou deux téléphones ?", bonne: "non" },
  ] },
  { key: "offre-depassee", module: "offre-depassee", famille: "Le marché", titre: "L'offre dépassée", questions: [
    { id: "offre-depassee", texte: "Vos ventes sont-elles stables ou en hausse sur les 12 derniers mois ?", bonne: "oui" },
    { id: "offre-depassee__2", texte: "Savez-vous quels produits ou services se vendent le plus, et lesquels se vendent de moins en moins ?", bonne: "oui" },
  ] },
  { key: "dependance-client-fournisseur", module: "dependance-client-fournisseur", famille: "Le marché", titre: "La dépendance client / fournisseur", questions: [
    { id: "dependance-client-fournisseur", texte: "Savez-vous quelle part de vos ventes fait chacun de vos 5 plus gros clients ?", bonne: "oui" },
    { id: "dependance-client-fournisseur__2", texte: "Un seul client pèse-t-il tellement dans vos ventes que son départ mettrait l'activité en danger ?", bonne: "non" },
  ] },
  { key: "ventes-au-hasard", module: "ventes-au-hasard", famille: "Le marché", titre: "Les ventes au hasard", questions: [
    { id: "ventes-au-hasard", texte: "Avez-vous un objectif de ventes chiffré pour le mois ?", bonne: "oui" },
    { id: "ventes-au-hasard__2", texte: "Savez-vous d'où viennent vos clients (bouche à oreille, passage, réseaux sociaux, recommandation) ?", bonne: "oui" },
  ] },
  { key: "conflits-recrutements", module: "conflits-recrutements", famille: "Les personnes", titre: "Les conflits & recrutements", questions: [
    { id: "conflits-recrutements", texte: "Les désaccords sont-ils dits et réglés rapidement, plutôt que laissés traîner ?", bonne: "oui" },
    { id: "conflits-recrutements__2", texte: "Y a-t-il en ce moment une tension entre personnes qui dure depuis plus d'un mois ?", bonne: "non" },
  ] },
].map((c) => ({ ...c, question: c.questions[0].texte }));

export const CAUSE_CLES = CAUSES.map((c) => c.key);
export const FAMILLES = [...new Set(CAUSES.map((c) => c.famille))];

export const estReponse = (r) => REPONSES.includes(r);
export const estProfondeur = (p) => PAR_CAUSE[p] !== undefined;

// Toutes les questions possibles d'une cause, dans l'ordre : les 2 figées ici (express/approfondi),
// puis les suivantes du module (bilan complet). Chaque question garde un id stable et ses profils.
function toutesQuestionsCause(cause) {
  const base = cause.questions.map((q) => ({ id: q.id, texte: q.texte, bonne: q.bonne, profils: ["entreprise", "solo"] }));
  const mod = moduleParCle(cause.module);
  const suite = (mod?.questions || []).slice(base.length).map((q, i) => ({
    id: `${cause.key}__${base.length + i + 1}`,
    texte: q.texte,
    bonne: q.bonne,
    profils: Array.isArray(q.profils) ? q.profils : ["entreprise", "solo"],
  }));
  return [...base, ...suite];
}

// Les questions d'une profondeur et d'un profil, dans l'ordre d'affichage (avec cause et famille).
// profil ("entreprise" | "solo") ne joue que pour le bilan complet (certaines questions ne
// concernent que les entreprises) ; l'express et l'approfondi sont les mêmes pour tous.
export function questionsPour(profondeur = PROFONDEUR_DEFAUT, profil = "solo") {
  const n = PAR_CAUSE[profondeur];
  const out = [];
  for (const c of CAUSES) {
    const dispo = toutesQuestionsCause(c).filter((q) => q.profils.includes(profil));
    const lot = n == null ? dispo : dispo.slice(0, n);
    for (const q of lot) out.push({ causeKey: c.key, famille: c.famille, titre: c.titre, id: q.id, texte: q.texte, bonne: q.bonne });
  }
  return out;
}

// Les identifiants de réponse attendus pour une profondeur et un profil.
export const idsAttendus = (profondeur = PROFONDEUR_DEFAUT, profil = "solo") => questionsPour(profondeur, profil).map((q) => q.id);

// Vrai si l'objet contient exactement les réponses attendues (profondeur + profil), toutes valides.
export function reponsesCompletes(reponses, profondeur = PROFONDEUR_DEFAUT, profil = "solo") {
  if (!reponses || typeof reponses !== "object") return false;
  if (!estProfondeur(profondeur)) return false;
  const ids = idsAttendus(profondeur, profil);
  if (Object.keys(reponses).length !== ids.length) return false;
  return ids.every((id) => estReponse(reponses[id]));
}

// Score d'une réponse par rapport à sa bonne réponse : bonne = 2, « parfois » = 1, mauvaise = 0.
export const scoreReponse = (reponse, bonne) => (reponse === bonne ? 2 : reponse === "parfois" ? 1 : 0);

// Notation d'un diagnostic. Pour chaque cause, moyenne des réponses présentes (express = 1, approfondi = 2).
// Renvoie le total, le pourcentage, une note 1–5, le détail par cause (avec ses réponses) et la liste
// des points faibles (score < 2), du plus douloureux au moins douloureux, dans l'ordre des familles.
export function noterDiagnostic(reponses) {
  const parCause = CAUSES.map((c) => {
    const details = toutesQuestionsCause(c)
      .filter((q) => estReponse(reponses?.[q.id]))
      .map((q) => ({ id: q.id, texte: q.texte, bonne: q.bonne, reponse: reponses[q.id], score: scoreReponse(reponses[q.id], q.bonne) }));
    const score = details.length ? details.reduce((s, d) => s + d.score, 0) / details.length : 0;
    return { key: c.key, module: c.module, famille: c.famille, titre: c.titre, score, reponses: details };
  });
  const points = parCause.reduce((s, x) => s + x.score, 0);
  const max = CAUSES.length * 2;
  const pct = max ? Math.round((points / max) * 100) : 0;
  const note = pct < 20 ? 1 : pct < 40 ? 2 : pct < 60 ? 3 : pct < 80 ? 4 : 5;
  const faibles = parCause
    .filter((x) => x.score < 2)
    .sort((a, b) => a.score - b.score || CAUSE_CLES.indexOf(a.key) - CAUSE_CLES.indexOf(b.key));
  return { points: Math.round(points * 10) / 10, max, pct, note, parCause, faibles };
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
