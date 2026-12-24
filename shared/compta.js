// SYNCHRO — « Ma comptabilité » : règles communes au serveur (validation) et à l'écran (calcul des bilans).
// Comptabilité de gestion de tous les jours, pour piloter l'activité. Les états financiers officiels
// (SYSCOHADA) restent établis par un comptable.
//
// Périodes : jour → semaine (lundi-dimanche, COUPÉE au changement de mois) → mois → trimestre civil → année.
// Ainsi chaque mois est exactement la somme de ses semaines, chaque trimestre de ses 3 mois,
// chaque année de ses 4 trimestres.

export const MOYENS = [
  { key: "especes", label: "Espèces" },
  { key: "mobile_money", label: "Mobile Money" },
  { key: "banque", label: "Banque" },
];
export const CATEGORIES = {
  entree: ["Ventes", "Prestations", "Paiement d'un client", "Apport personnel", "Prêt reçu", "Autre entrée"],
  sortie: ["Achats et marchandises", "Transport", "Salaires", "Loyer", "Électricité et eau", "Téléphone et internet", "Impôts et taxes", "Remboursement d'une dette", "Ma rémunération", "Autre sortie"],
};
// Charges mensuelles : les dépenses fixes qui reviennent chaque mois (le client en choisit une et met le montant).
// Séparées en deux natures : les charges de l'ENTREPRISE et les charges PERSONNELLES.
export const NATURES_CHARGE = ["entreprise", "personnelle"];
export const CATEGORIES_CHARGES_ENTREPRISE = [
  "Loyer du local",
  "Électricité et eau",
  "Téléphone et internet",
  "Salaires et personnel",
  "Marchandises et fournitures",
  "Transport et carburant",
  "Impôts et taxes",
  "Assurances",
  "Entretien et réparations",
  "Publicité et marketing",
  "Frais bancaires",
  "Abonnements (logiciels, services)",
  "Imprévu",
];
export const CATEGORIES_CHARGES_PERSONNELLES = [
  "Loyer",
  "Factures (eau, électricité, internet)",
  "Personnel de maison",
  "Carburant",
  "Voyage",
  "Congés et vacances",
  "Nourriture",
  "Loisirs",
  "Santé",
  "Soin corporel et beauté",
  "Imprévu",
];
export const CATEGORIES_CHARGES = { entreprise: CATEGORIES_CHARGES_ENTREPRISE, personnelle: CATEGORIES_CHARGES_PERSONNELLES };
export const CHANCES = [
  { key: "faible", label: "Faible" },
  { key: "moyenne", label: "Moyenne" },
  { key: "forte", label: "Forte" },
];
export const STATUTS_OPPORTUNITE = [
  { key: "en_cours", label: "En cours" },
  { key: "gagnee", label: "Gagnée" },
  { key: "perdue", label: "Perdue" },
];
export const COLLECTIONS = ["mouvement", "engagement", "opportunite", "charge", "epargne"];
export const MAX_MONTANT = 1e12;
export const MAX_ELEMENTS = 50000;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// ---------- validation (serveur ; l'écran s'en sert aussi avant d'enregistrer) ----------
function texte(v, label, max, requis = false) {
  if (v === undefined || v === null) v = "";
  if (typeof v !== "string") throw new Error(`${label} : valeur invalide.`);
  const s = v.trim();
  if (requis && !s) throw new Error(`${label} : à remplir.`);
  if (s.length > max) throw new Error(`${label} : texte trop long (${max} caractères au plus).`);
  return s;
}
function date(v, label, requis = true) {
  if (!requis && (v === undefined || v === null || v === "")) return "";
  const t = typeof v === "string" && DATE.test(v) ? Date.parse(v + "T00:00:00Z") : NaN;
  if (Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== v) throw new Error(`${label} : date invalide.`);
  return v;
}
function montant(v, label, { zero = false } = {}) {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n) || n < 0 || (!zero && n === 0) || n > MAX_MONTANT) throw new Error(`${label} : montant invalide.`);
  return Math.round(n);
}
function choix(v, liste, label) {
  if (!liste.some((x) => (x.key ?? x) === v)) throw new Error(`${label} : choix invalide.`);
  return v;
}

export function nettoyerMouvement(v) {
  if (!v || typeof v !== "object") throw new Error("Saisie invalide.");
  const sens = choix(v.sens, ["entree", "sortie", "transfert"], "Type");
  const out = {
    date: date(v.date, "La date"),
    sens,
    montant: montant(v.montant, "Le montant"),
    libelle: texte(v.libelle, "C'est pour quoi", 160, sens !== "transfert"),
    moyen: choix(v.moyen, MOYENS, "Le moyen de paiement"),
    categorie: "",
    moyen_vers: "",
    lien_id: "",
  };
  if (sens === "transfert") {
    out.moyen_vers = choix(v.moyen_vers, MOYENS, "Vers");
    if (out.moyen_vers === out.moyen) throw new Error("Un transfert va d'un moyen à un autre (par exemple des espèces vers la banque).");
  } else {
    out.categorie = texte(v.categorie, "La catégorie", 60);
    if (v.lien_id) {
      if (typeof v.lien_id !== "string" || !ID.test(v.lien_id)) throw new Error("Lien invalide.");
      out.lien_id = v.lien_id;
    }
  }
  return out;
}

export function nettoyerEngagement(v) {
  if (!v || typeof v !== "object") throw new Error("Saisie invalide.");
  return {
    type: choix(v.type, ["creance", "dette"], "Type"),
    tiers: texte(v.tiers, "Le nom", 120, true),
    montant: montant(v.montant, "Le montant"),
    libelle: texte(v.libelle, "C'est pour quoi", 160),
    date: date(v.date, "La date"),
    echeance: date(v.echeance, "La date promise", false),
  };
}

export function nettoyerOpportunite(v) {
  if (!v || typeof v !== "object") throw new Error("Saisie invalide.");
  return {
    titre: texte(v.titre, "L'opportunité", 160, true),
    tiers: texte(v.tiers, "Avec qui", 120),
    montant: montant(v.montant, "Le montant espéré", { zero: true }),
    date_prevue: date(v.date_prevue, "La date prévue", false),
    chance: choix(v.chance, CHANCES, "La chance"),
    statut: choix(v.statut, STATUTS_OPPORTUNITE, "L'état"),
    note: texte(v.note, "La note", 400),
  };
}

export function nettoyerDepart(v) {
  if (!v || typeof v !== "object") throw new Error("Saisie invalide.");
  return {
    date: date(v.date, "La date de départ"),
    especes: montant(v.especes ?? 0, "Les espèces", { zero: true }),
    mobile_money: montant(v.mobile_money ?? 0, "Le Mobile Money", { zero: true }),
    banque: montant(v.banque ?? 0, "La banque", { zero: true }),
  };
}

export function nettoyerCharge(v) {
  if (!v || typeof v !== "object") throw new Error("Saisie invalide.");
  return {
    // nature manquante (anciennes charges) = charge personnelle.
    nature: choix(v.nature ?? "personnelle", NATURES_CHARGE, "La nature"),
    categorie: texte(v.categorie, "La catégorie", 60, true),
    libelle: texte(v.libelle, "La précision", 120),
    montant: montant(v.montant, "Le montant"),
  };
}

// Objectif d'épargne : un but (ex. « Voiture »), le montant visé, ce qu'on met de côté chaque mois,
// et ce qui est déjà épargné (progression = deja / cible).
export function nettoyerEpargne(v) {
  if (!v || typeof v !== "object") throw new Error("Saisie invalide.");
  return {
    objectif: texte(v.objectif, "L'objectif", 120, true),
    cible: montant(v.cible, "Le montant visé"),
    par_mois: montant(v.par_mois ?? 0, "Le montant par mois", { zero: true }),
    deja: montant(v.deja ?? 0, "Le déjà épargné", { zero: true }),
    note: texte(v.note, "La note", 400),
  };
}

export const NETTOYEURS = { mouvement: nettoyerMouvement, engagement: nettoyerEngagement, opportunite: nettoyerOpportunite, charge: nettoyerCharge, epargne: nettoyerEpargne };

// ---------- dates et périodes ----------
const jourIso = (d) => d.toISOString().slice(0, 10);
export const plusJours = (iso, n) => jourIso(new Date(Date.parse(iso + "T00:00:00Z") + n * 86400000));
const finDuMois = (iso) => jourIso(new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7), 0)));
const lundiDe = (iso) => plusJours(iso, -((new Date(iso + "T00:00:00Z").getUTCDay() + 6) % 7));
const fmt = (iso, opts) => new Date(iso + "T00:00:00Z").toLocaleDateString("fr-FR", { timeZone: "UTC", ...opts });
const premier = (iso) => (iso.slice(8) === "01" ? "1er" : String(+iso.slice(8)));
const majuscule = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const NOMS_TRIMESTRE = ["1er trimestre", "2e trimestre", "3e trimestre", "4e trimestre"];

export const aujourdhuiIso = () => jourIso(new Date());

export const TYPES_PERIODE = [
  { key: "jour", label: "Jour" },
  { key: "semaine", label: "Semaine" },
  { key: "mois", label: "Mois" },
  { key: "trimestre", label: "Trimestre" },
  { key: "annee", label: "Année" },
];

/** La période d'un type donné qui contient la date `ref` : { type, debut, fin, libelle, court }. */
export function periode(type, ref) {
  const a = ref.slice(0, 4);
  const mois = +ref.slice(5, 7);
  let debut, fin, libelle, court;
  if (type === "jour") {
    debut = fin = ref;
    libelle = majuscule(fmt(ref, { weekday: "long", day: "numeric", month: "long", year: "numeric" }));
    court = majuscule(fmt(ref, { weekday: "short", day: "numeric" }));
  } else if (type === "semaine") {
    const lundi = lundiDe(ref);
    debut = lundi.slice(0, 7) === ref.slice(0, 7) ? lundi : ref.slice(0, 8) + "01";
    const dimanche = plusJours(lundi, 6);
    fin = dimanche.slice(0, 7) === ref.slice(0, 7) ? dimanche : finDuMois(ref);
    const moisTxt = fmt(fin, { month: "long" });
    court = debut === fin ? `${premier(debut)} ${fmt(fin, { month: "short" })}` : `${premier(debut)} – ${+fin.slice(8)} ${fmt(fin, { month: "short" })}`;
    libelle = debut === fin ? `Semaine : le ${premier(debut)} ${moisTxt} ${a}` : `Semaine du ${premier(debut)} au ${+fin.slice(8)} ${moisTxt} ${a}`;
  } else if (type === "mois") {
    debut = ref.slice(0, 8) + "01";
    fin = finDuMois(ref);
    libelle = majuscule(fmt(debut, { month: "long", year: "numeric" }));
    court = majuscule(fmt(debut, { month: "long" }));
  } else if (type === "trimestre") {
    const t = Math.floor((mois - 1) / 3);
    debut = `${a}-${String(t * 3 + 1).padStart(2, "0")}-01`;
    fin = finDuMois(`${a}-${String(t * 3 + 3).padStart(2, "0")}-01`);
    libelle = `${NOMS_TRIMESTRE[t]} ${a} (${fmt(debut, { month: "long" })} – ${fmt(fin, { month: "long" })})`;
    court = `${NOMS_TRIMESTRE[t]} (${fmt(debut, { month: "short" })} – ${fmt(fin, { month: "short" })})`;
  } else {
    debut = `${a}-01-01`;
    fin = `${a}-12-31`;
    libelle = `Année ${a}`;
    court = a;
  }
  return { type, debut, fin, libelle, court };
}

export const periodePrecedente = (p) => periode(p.type, plusJours(p.debut, -1));
export const periodeSuivante = (p) => periode(p.type, plusJours(p.fin, 1));

const TYPE_DESSOUS = { semaine: "jour", mois: "semaine", trimestre: "mois", annee: "trimestre" };

/** Le détail d'une période : la semaine jour par jour, le mois semaine par semaine, etc. */
export function sousPeriodes(p) {
  const t = TYPE_DESSOUS[p.type];
  if (!t) return [];
  const out = [];
  let d = p.debut;
  while (d <= p.fin) {
    const sp = periode(t, d);
    out.push(sp);
    d = plusJours(sp.fin, 1);
  }
  return out;
}

// ---------- calculs ----------
/** Ce qui reste à payer sur une créance ou une dette (paiements notés jusqu'à `jusquau` inclus). */
export function resteEngagement(eng, mouvements, jusquau = "9999-12-31") {
  let paye = 0;
  for (const m of mouvements) if (m.valeurs.lien_id === eng.id && m.valeurs.date <= jusquau) paye += m.valeurs.montant;
  return { paye, reste: Math.max(0, eng.valeurs.montant - paye) };
}

/** Le bilan d'une période. `data` = { depart, mouvements, engagements, opportunites } (tableaux d'éléments { id, valeurs }). */
export function calculerBilan(data, debut, fin) {
  const { depart, mouvements, engagements, opportunites } = data;
  let entrees = 0;
  let sorties = 0;
  const parCategorie = { entree: {}, sortie: {} };
  for (const m of mouvements) {
    const v = m.valeurs;
    if (v.date < debut || v.date > fin || v.sens === "transfert") continue;
    const cat = v.categorie || (v.sens === "entree" ? "Autre entrée" : "Autre sortie");
    parCategorie[v.sens][cat] = (parCategorie[v.sens][cat] || 0) + v.montant;
    if (v.sens === "entree") entrees += v.montant;
    else sorties += v.montant;
  }

  // Argent disponible à la fin de la période (si l'argent de départ est connu et antérieur).
  let disponible = null;
  if (depart && depart.date <= fin) {
    const parMoyen = { especes: depart.especes, mobile_money: depart.mobile_money, banque: depart.banque };
    for (const m of mouvements) {
      const v = m.valeurs;
      if (v.date < depart.date || v.date > fin) continue;
      if (v.sens === "entree") parMoyen[v.moyen] += v.montant;
      else if (v.sens === "sortie") parMoyen[v.moyen] -= v.montant;
      else {
        parMoyen[v.moyen] -= v.montant;
        parMoyen[v.moyen_vers] += v.montant;
      }
    }
    disponible = { ...parMoyen, total: parMoyen.especes + parMoyen.mobile_money + parMoyen.banque };
  }

  // Ce qu'on doit au client et ce qu'il doit, à la fin de la période.
  const engagementsFin = { creance: { total: 0, nombre: 0 }, dette: { total: 0, nombre: 0 } };
  for (const e of engagements) {
    if (e.valeurs.date > fin) continue;
    const { reste } = resteEngagement(e, mouvements, fin);
    if (reste > 0) {
      engagementsFin[e.valeurs.type].total += reste;
      engagementsFin[e.valeurs.type].nombre += 1;
    }
  }

  // Opportunités dont la date prévue tombe dans la période.
  const opp = { en_cours: { nombre: 0, total: 0 }, gagnee: { nombre: 0, total: 0 }, perdue: { nombre: 0, total: 0 } };
  for (const o of opportunites) {
    const v = o.valeurs;
    if (!v.date_prevue || v.date_prevue < debut || v.date_prevue > fin) continue;
    opp[v.statut].nombre += 1;
    opp[v.statut].total += v.montant;
  }

  return { entrees, sorties, resultat: entrees - sorties, parCategorie, disponible, creances: engagementsFin.creance, dettes: engagementsFin.dette, opportunites: opp };
}
