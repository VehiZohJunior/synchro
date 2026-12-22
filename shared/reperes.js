// Repères chiffrés : rythme de mise à jour et rappel « à mettre à jour » (partagé client / consultant / serveur).
// Les dates sont en heure d'Abidjan (= UTC), au format AAAA-MM-JJ.
import { lundiDe } from "./points.js";
import { lireNombre } from "./fiches.js";

export const RYTHMES = [
  { key: "semaine", label: "Chaque semaine" },
  { key: "mois", label: "Chaque mois" },
];
export const MAX_NOTE_MESURE = 300;

export const aujourdhuiIso = (maintenant = new Date()) => maintenant.toISOString().slice(0, 10);

/** Début de la période en cours pour ce rythme (lundi de la semaine, ou 1er du mois). */
export function debutPeriode(rythme, jour = aujourdhuiIso()) {
  return rythme === "semaine" ? lundiDe(jour) : `${jour.slice(0, 7)}-01`;
}

export const motPeriode = (rythme) => (rythme === "semaine" ? "cette semaine" : "ce mois-ci");

/** Un repère est à mettre à jour s'il n'a aucun chiffre dans la période en cours
 *  (sauf s'il vient d'être créé pendant cette période : le chiffre de départ compte). */
export function aMettreAJour(ind, jour = aujourdhuiIso()) {
  const debut = debutPeriode(ind.rythme || "mois", jour);
  if ((ind.created_at || "").slice(0, 10) >= debut) return false;
  return !ind.mesures.some((m) => m.date >= debut && m.date <= jour);
}

/** Lit un chiffre tapé au téléphone (« 80 000 », « 12,5 », « 65 % »). null si illisible. */
export function lireValeur(v) {
  const n = lireNombre(v);
  return n === null || Math.abs(n) > 1e12 ? null : n;
}
