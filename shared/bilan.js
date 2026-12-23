// Bilan de progrès : calcul pour une période, à partir des données renvoyées par /api/clients/:id/bilan.
// Uniquement des chiffres notés dans le dossier : rien n'est estimé ni inventé.
import { calculerBilan } from "./compta.js";

export const PERIODES_BILAN = [
  { key: "debut", label: "Depuis le début" },
  { key: "3mois", label: "3 derniers mois" },
  { key: "mois_dernier", label: "Mois dernier" },
  { key: "ce_mois", label: "Ce mois-ci" },
];

const jour = (d) => d.toISOString().slice(0, 10);

/** Début et fin (AAAA-MM-JJ, inclus) d'une période. `debutAccompagnement` sert pour « Depuis le début ». */
export function bornesPeriode(key, debutAccompagnement, aujourdhui = jour(new Date())) {
  const [a, m] = aujourdhui.split("-").map(Number);
  if (key === "ce_mois") return { debut: `${aujourdhui.slice(0, 7)}-01`, fin: aujourdhui };
  if (key === "mois_dernier") {
    const premier = new Date(Date.UTC(a, m - 2, 1));
    const dernier = new Date(Date.UTC(a, m - 1, 0));
    return { debut: jour(premier), fin: jour(dernier) };
  }
  if (key === "3mois") {
    const d = new Date(Date.UTC(a, m - 1, 1));
    d.setUTCMonth(d.getUTCMonth() - 2);
    return { debut: jour(d), fin: aujourdhui };
  }
  const debut = debutAccompagnement && debutAccompagnement <= aujourdhui ? debutAccompagnement : aujourdhui;
  return { debut, fin: aujourdhui };
}

/** Premier jour du dossier : la date de début, ou la plus ancienne information notée si elle est antérieure. */
export function debutDossier(d) {
  const dates = [d.client.date_debut, (d.client.created_at || "").slice(0, 10)];
  for (const a of d.actions) dates.push((a.created_at || "").slice(0, 10));
  for (const x of d.seances) dates.push((x.debut || "").slice(0, 10));
  for (const x of d.diagnostics) dates.push(x.date);
  for (const i of d.indicateurs) for (const m of i.mesures) dates.push(m.date);
  for (const x of d.modules) dates.push(x.lance_le);
  for (const x of d.points) dates.push(x.semaine);
  for (const x of [...d.compta.mouvements, ...d.compta.engagements]) dates.push(x.valeurs?.date);
  const ok = dates.filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x || "")).sort();
  return ok[0] || "";
}

/** Dernière mesure d'un repère jusqu'à `date` incluse (null s'il n'y en a pas). */
function derniereMesure(mesures, date) {
  let v = null;
  for (const x of mesures) if (x.date <= date) v = x;
  return v;
}

/** Part du chemin parcouru entre le départ et la cible (en %, arrondi), ou null sans cible. */
export function partDuChemin(depart, actuel, cible) {
  if (cible === null || cible === undefined || actuel === null || actuel === undefined || cible === depart) return null;
  return Math.round(((actuel - depart) / (cible - depart)) * 100);
}

export function calculerBilanProgres(d, debut, fin) {
  const dans = (date) => !!date && date >= debut && date <= fin;

  const reperes = d.indicateurs
    .filter((i) => (i.created_at || "").slice(0, 10) <= fin)
    .map((i) => {
      const finP = derniereMesure(i.mesures, fin);
      const avant = derniereMesure(i.mesures.filter((x) => x.date < debut), debut);
      const actuel = finP ? finP.valeur : null;
      return {
        nom: i.nom,
        unite: i.unite,
        depart: i.valeur_depart,
        debutPeriode: avant ? avant.valeur : i.valeur_depart,
        actuel,
        dateActuel: finP ? finP.date : null,
        cible: i.valeur_cible,
        chemin: partDuChemin(i.valeur_depart, actuel, i.valeur_cible),
        mesuresPeriode: i.mesures.filter((x) => dans(x.date)).length,
      };
    });

  const faites = d.actions.filter((a) => a.statut === "fait" && dans((a.done_at || "").slice(0, 10)));
  // Pas encore faites à la fin de la période (y compris celles terminées plus tard).
  const ouvertes = d.actions.filter((a) => (a.created_at || "").slice(0, 10) <= fin && (a.statut !== "fait" || (a.done_at || "").slice(0, 10) > fin));
  const enCours = ouvertes.filter((a) => a.statut === "en_cours").length;
  const plan = {
    faites,
    enCours,
    aFaire: ouvertes.length - enCours,
    enRetard: ouvertes.filter((a) => a.echeance && a.echeance < fin).length,
  };

  const seances = d.seances.filter((s) => dans((s.debut || "").slice(0, 10)));
  const points = d.points.filter((p) => dans(p.semaine));
  const meteos = { bonne: 0, moyenne: 0, difficile: 0 };
  for (const p of points) if (p.meteo in meteos) meteos[p.meteo] += 1;
  const modules = d.modules.filter((x) => x.lance_le <= fin);

  // Diagnostic : le tout premier partagé et le dernier jusqu'à la fin de la période.
  const diags = d.diagnostics.filter((x) => x.date <= fin);
  const diagnostic = diags.length ? { premier: diags[0], dernier: diags.length > 1 ? diags[diags.length - 1] : null } : null;

  const c = d.compta;
  const aDeLaCompta = c.mouvements.some((x) => dans(x.valeurs?.date));
  const caisse = aDeLaCompta ? calculerBilan(c, debut, fin) : null;

  return { reperes, plan, seances, points: { nombre: points.length, meteos }, modules, diagnostic, caisse };
}
