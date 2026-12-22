// SYNCHRO — point de la semaine : règles communes au serveur et à l'écran.
// La semaine va du lundi au dimanche (heure d'Abidjan = UTC). Le point s'ouvre le vendredi
// et doit être envoyé avant la fin du dimanche.

export const METEOS = [
  { key: "bonne", label: "Bonne" },
  { key: "moyenne", label: "Moyenne" },
  { key: "difficile", label: "Difficile" },
];
// Statuts des actions du plan, dans les mots du point.
export const CHOIX_ACTION = [
  { key: "fait", label: "Fait" },
  { key: "en_cours", label: "En cours" },
  { key: "a_faire", label: "Pas fait" },
];
export const MAX_TEXTE = 600;
export const MAX_COURT = 200;
export const MAX_REPONSE = 1000;

const jour = (d) => d.toISOString().slice(0, 10);
const plusJours = (iso, n) => jour(new Date(Date.parse(iso + "T00:00:00Z") + n * 86400000));

/** Lundi de la semaine d'une date AAAA-MM-JJ. */
export function lundiDe(iso) {
  const d = new Date(iso + "T00:00:00Z");
  const decalage = (d.getUTCDay() + 6) % 7; // lundi = 0 … dimanche = 6
  return plusJours(iso, -decalage);
}

/** La semaine en cours : lundi, vendredi, dimanche, et si le point est ouvert (vendredi, samedi, dimanche). */
export function semaineEnCours(maintenant = new Date()) {
  const aujourdhui = jour(maintenant);
  const lundi = lundiDe(aujourdhui);
  const vendredi = plusJours(lundi, 4);
  const dimanche = plusJours(lundi, 6);
  return { aujourdhui, lundi, vendredi, dimanche, ouvert: aujourdhui >= vendredi };
}

/** Actions du plan reprises dans le point : celles prévues cette semaine, et celles en retard pas encore faites. */
export function actionsDuPoint(actions, lundi, dimanche, dejaDansLePoint = []) {
  const deja = new Set(dejaDansLePoint);
  return actions
    .filter((a) => deja.has(a.id) || (a.echeance && ((a.echeance >= lundi && a.echeance <= dimanche) || (a.echeance < lundi && a.statut !== "fait"))))
    .sort((a, b) => (a.echeance || "").localeCompare(b.echeance || ""));
}

/** « Semaine du 21 au 27 décembre ». */
export function libelleSemaine(lundi) {
  const f = (iso, opts) => new Date(iso + "T00:00:00Z").toLocaleDateString("fr-FR", { timeZone: "UTC", ...opts });
  const dimanche = plusJours(lundi, 6);
  const memeMois = lundi.slice(0, 7) === dimanche.slice(0, 7);
  return `Semaine du ${f(lundi, memeMois ? { day: "numeric" } : { day: "numeric", month: "long" })} au ${f(dimanche, { day: "numeric", month: "long" })}`;
}
