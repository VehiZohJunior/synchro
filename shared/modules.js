// SYNCHRO — catalogue des modules d'accompagnement (transformation).
// Une seule source, lue par le serveur (worker/modules.js) et par les écrans.
// Chaque module = un diagnostic (questions Oui / Parfois / Non), un plan d'action daté
// à partir du lancement, des repères chiffrés et des fiches outils remises au client.
// Contenu validé par le fondateur : integration/modules/01-caisse-melangee.md (2026-12-22).

const TOUS = ["entreprise", "solo"];

export const MODULES = [
  {
    key: "caisse-melangee",
    numero: 1,
    famille: "L'argent",
    titre: "La caisse mélangée",
    domaine: "comptabilite",
    duree_semaines: 6,
    probleme:
      "L'argent de l'activité et l'argent personnel ou familial sont dans la même poche. On ne sait pas si l'activité gagne vraiment de l'argent, la caisse se vide sans qu'on sache pourquoi, et on ne peut mesurer aucun progrès ailleurs.",
    buts: [
      "Avoir un compte réservé à l'activité, séparé du vôtre.",
      "Vous verser une rémunération fixe, à date fixe, sans plus puiser dans la caisse.",
      "Noter chaque entrée et chaque sortie le jour même, avec une pièce.",
      "Savoir dire, chaque mois, combien l'activité a réellement gagné.",
    ],
    questions: [
      { key: "q1", texte: "L'activité a-t-elle son propre compte (banque ou Mobile Money), séparé du vôtre ?", bonne: "oui", profils: TOUS },
      { key: "q2", texte: "Payez-vous des dépenses personnelles ou familiales avec l'argent de l'activité ?", bonne: "non", profils: TOUS },
      { key: "q3", texte: "Vous versez-vous une rémunération d'un montant fixe, à une date fixe ?", bonne: "oui", profils: TOUS },
      { key: "q4", texte: "Notez-vous chaque entrée et chaque sortie d'argent le jour même ?", bonne: "oui", profils: TOUS },
      { key: "q5", texte: "Gardez-vous une pièce (reçu, facture, capture Mobile Money) pour chaque sortie ?", bonne: "oui", profils: TOUS },
      { key: "q6", texte: "Le soir, l'argent compté correspond-il à ce qui est noté ?", bonne: "oui", profils: TOUS },
      { key: "q7", texte: "Pouvez-vous dire combien l'activité a gagné le mois dernier, dépenses déduites ?", bonne: "oui", profils: TOUS },
      { key: "q8", texte: "Quand un proche vous demande de l'argent, cela sort-il de la caisse de l'activité ?", bonne: "non", profils: TOUS },
      { key: "q9", texte: "Les personnes qui peuvent sortir de l'argent sont-elles désignées, et chaque sortie est-elle signée ?", bonne: "oui", profils: ["entreprise"] },
    ],
    actions: [
      { key: "a1", semaine: 1, etape: "Voir clair", titre: "Noter pendant 7 jours toutes les entrées et sorties d'argent de l'activité", responsable: "client", priorite: "haute", profils: TOUS },
      { key: "a2", semaine: 1, etape: "Voir clair", titre: "Lister les dépenses personnelles payées par l'activité le mois dernier", responsable: "ensemble", priorite: "haute", profils: TOUS },
      { key: "a3", semaine: 2, etape: "Séparer", titre: "Ouvrir un compte (banque ou Mobile Money) réservé à l'activité", responsable: "client", priorite: "haute", profils: TOUS },
      { key: "a4", semaine: 2, etape: "Séparer", titre: "Donner ce nouveau numéro de paiement aux clients et fournisseurs", responsable: "client", priorite: "moyenne", profils: TOUS },
      { key: "a5", semaine: 2, etape: "Séparer", titre: "Calculer ensemble le montant de votre rémunération", responsable: "ensemble", priorite: "haute", profils: TOUS },
      { key: "a6", semaine: 3, etape: "Règles", titre: "Fixer la date de versement de votre rémunération chaque mois", responsable: "ensemble", priorite: "haute", profils: TOUS },
      { key: "a7", semaine: 3, etape: "Règles", titre: "Tenir le cahier de caisse chaque jour et garder les pièces dans une boîte à reçus", responsable: "client", priorite: "haute", profils: TOUS },
      { key: "a8", semaine: 3, etape: "Règles", titre: "Appliquer la règle « aucune dépense personnelle par la caisse » (urgence = bon de sortie, retenu sur la rémunération)", responsable: "client", priorite: "haute", profils: TOUS },
      { key: "a9", semaine: 4, etape: "Entourage", titre: "Prévoir une enveloppe « famille et solidarité » dans votre budget personnel, pas dans la caisse", responsable: "client", priorite: "moyenne", profils: TOUS },
      { key: "a10", semaine: 4, etape: "Entourage", titre: "Désigner qui peut sortir de l'argent et faire signer chaque sortie", responsable: "client", priorite: "moyenne", profils: ["entreprise"] },
      { key: "a11", semaine: 6, etape: "Contrôle", titre: "Faire le premier bilan du mois : recettes − dépenses = ce que l'activité a vraiment gagné", responsable: "ensemble", priorite: "haute", profils: TOUS },
      { key: "a12", semaine: 6, etape: "Contrôle", titre: "Refaire le diagnostic et comparer avec le départ", responsable: "consultant", priorite: "moyenne", profils: TOUS },
    ],
    reperes: [
      { key: "r1", nom: "Dépenses personnelles payées par l'activité ce mois-ci", unite: "FCFA", sens: "baisse", cible: 0 },
      { key: "r2", nom: "Jours où la caisse a été notée et comptée", unite: "%", sens: "hausse", cible: 100 },
      { key: "r3", nom: "Écart entre l'argent compté et l'argent noté ce mois-ci", unite: "FCFA", sens: "baisse", cible: 0 },
    ],
    fiches: [
      {
        key: "cahier-caisse",
        titre: "Cahier de caisse",
        consigne: "Une ligne par mouvement d'argent, le jour même. Le soir, comptez l'argent et cochez « vérifié ».",
        colonnes: ["Date", "Libellé", "Entrée", "Sortie", "Solde", "N° de pièce", "Vérifié le soir"],
        lignes: 18,
      },
      {
        key: "bon-sortie",
        titre: "Bon de sortie",
        consigne: "Seulement en cas d'urgence. Le montant est retenu sur votre prochaine rémunération.",
        champs: ["Date", "Montant", "Motif", "Qui sort l'argent", "Retenu sur la rémunération du mois de", "Signature"],
        exemplaires: 3,
      },
      {
        key: "calcul-remuneration",
        titre: "Calcul de la rémunération",
        consigne: "À remplir avec votre consultant.",
        etapes: [
          "Ce que l'activité a gagné (recettes − dépenses) sur les 3 derniers mois connus : mois 1 ……… mois 2 ……… mois 3 ………",
          "Moyenne de ces 3 mois : ……… FCFA",
          "Rémunération prudente choisie, inférieure à cette moyenne : ……… FCFA par mois",
          "Date de versement chaque mois : le ………",
          "Le reste demeure dans l'activité. Le montant est revu après 3 mois de comptes propres.",
          "La forme exacte (salaire ou autre) se confirme avec votre comptable.",
        ],
      },
    ],
    notes_profil: {
      solo: "Le compte de l'activité peut être un deuxième compte à votre nom, réservé uniquement à l'activité.",
      entreprise: "Le compte doit être au nom de l'entreprise. Faites le point avec votre comptable sur les sommes déjà sorties pour des dépenses personnelles.",
    },
  },
];

export const REPONSES = ["oui", "parfois", "non"];

export const moduleParCle = (key) => MODULES.find((m) => m.key === key) || null;
export const questionsPour = (mod, profil) => mod.questions.filter((q) => q.profils.includes(profil));
export const actionsPour = (mod, profil) => mod.actions.filter((a) => a.profils.includes(profil));

// Bonne réponse = 2 points, « Parfois » = 1, mauvaise = 0. Note 1 à 5 selon le pourcentage.
export function noterQuestionnaire(mod, profil, reponses) {
  const qs = questionsPour(mod, profil);
  let points = 0;
  for (const q of qs) {
    const r = reponses[q.key];
    if (r === q.bonne) points += 2;
    else if (r === "parfois") points += 1;
  }
  const max = qs.length * 2;
  const pct = max ? Math.round((points / max) * 100) : 0;
  const note = pct < 20 ? 1 : pct < 40 ? 2 : pct < 60 ? 3 : pct < 80 ? 4 : 5;
  return { points, max, pct, note };
}

// Échéance d'une action : fin de sa semaine, comptée depuis le lancement (AAAA-MM-JJ).
export function echeanceAction(lanceLe, semaine) {
  const d = new Date(lanceLe + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + semaine * 7 - 1);
  return d.toISOString().slice(0, 10);
}
