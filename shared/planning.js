// Mon agenda — logique partagée (worker, interface et tests).
// Une activité = une chose datée que le client veut planifier et ne pas oublier.
// Les rappels s'affichent dans l'appli. Dates en heure d'Abidjan (= UTC), au format AAAA-MM-JJ.

export const RAPPELS = [
  { key: 0, label: "Le jour même" },
  { key: 1, label: "La veille" },
  { key: 3, label: "3 jours avant" },
  { key: 7, label: "Une semaine avant" },
];
export const RAPPEL_JOURS = RAPPELS.map((r) => r.key);
export const MAX_TITRE = 200;
export const MAX_NOTE = 1000;
export const MAX_ACTIVITES_PAR_CLIENT = 2000;

// Activités récurrentes : une activité qui se répète chaque semaine ou chaque mois.
export const FREQUENCES = [
  { key: "semaine", label: "Chaque semaine" },
  { key: "mois", label: "Chaque mois" },
];
export const FREQUENCE_CLES = FREQUENCES.map((f) => f.key);
export const MAX_OCCURRENCES = 60; // plafond de sécurité (plus d'un an de semaines, cinq ans de mois).

const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

export const aujourdhuiIso = (maintenant = new Date()) => maintenant.toISOString().slice(0, 10);

export const estDate = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + "T00:00:00Z"));
export const estHeure = (s) => typeof s === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

/** Décale une date (AAAA-MM-JJ) de n jours (n peut être négatif). */
export function decalerJours(iso, n) {
  const d = new Date(iso.slice(0, 10) + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Nombre de jours entre une date et le jour de référence (positif = dans le futur). */
export function ecartJours(iso, jour = aujourdhuiIso()) {
  const a = new Date(iso.slice(0, 10) + "T00:00:00Z").getTime();
  const b = new Date(jour.slice(0, 10) + "T00:00:00Z").getTime();
  return Math.round((a - b) / 86400000);
}

/** Décale une date (AAAA-MM-JJ) de n mois, en calant sur le dernier jour quand le jour n'existe pas
 *  (ex. 31 janv. + 1 mois → 28 févr.). On part toujours du jour d'origine pour éviter toute dérive. */
export function decalerMois(iso, n) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const cible = new Date(Date.UTC(y, m - 1 + n, 1));
  const dernierJour = new Date(Date.UTC(cible.getUTCFullYear(), cible.getUTCMonth() + 1, 0)).getUTCDate();
  cible.setUTCDate(Math.min(d, dernierJour));
  return cible.toISOString().slice(0, 10);
}

/** Liste des dates d'une série récurrente, de la date de début jusqu'à la date de fin incluse.
 *  frequence = "semaine" (tous les 7 jours) ou "mois" (même quantième, calé si besoin).
 *  Plafonnée à `max` occurrences. Renvoie [] si les entrées sont invalides. */
export function occurrencesSerie(debut, frequence, fin, max = MAX_OCCURRENCES) {
  if (!estDate(debut) || !estDate(fin) || !FREQUENCE_CLES.includes(frequence) || fin < debut) return [];
  const dates = [];
  for (let i = 0; i < max; i++) {
    const d = frequence === "semaine" ? decalerJours(debut, 7 * i) : decalerMois(debut, i);
    if (d > fin) break;
    dates.push(d);
  }
  return dates;
}

/** Jour à partir duquel l'activité commence à être rappelée. */
export const dateRappel = (a) => decalerJours(a.date, -(a.rappel_jours_avant || 0));

const courtJour = (iso) => {
  const [, m, d] = iso.slice(0, 10).split("-");
  return `${+d} ${MOIS[+m - 1]}`;
};

/** Petit texte d'échéance pour une activité à faire. */
export function libelleEcheance(a, jour = aujourdhuiIso()) {
  const n = ecartJours(a.date, jour);
  if (n < 0) return n === -1 ? "En retard depuis hier" : `En retard de ${-n} jours`;
  if (n === 0) return "Aujourd'hui";
  if (n === 1) return "Demain";
  if (n <= 7) return `Dans ${n} jours`;
  return `le ${courtJour(a.date)}`;
}

const parDate = (a, b) => a.date.localeCompare(b.date) || (a.heure || "").localeCompare(b.heure || "") || (a.created_at || "").localeCompare(b.created_at || "");

/** Range les activités en agenda : en retard, aujourd'hui, à venir, faites, et la liste des rappels. */
export function classer(activites, jour = aujourdhuiIso()) {
  const aFaire = activites.filter((a) => a.statut !== "fait").sort(parDate);
  const faites = activites.filter((a) => a.statut === "fait").sort((a, b) => parDate(b, a));
  return {
    enRetard: aFaire.filter((a) => a.date < jour),
    aujourdhui: aFaire.filter((a) => a.date === jour),
    aVenir: aFaire.filter((a) => a.date > jour),
    faites,
    rappels: aFaire.filter((a) => dateRappel(a) <= jour),
  };
}
