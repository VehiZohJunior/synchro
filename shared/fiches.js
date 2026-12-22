// SYNCHRO — fiches outils à remplir : règles communes au serveur et à l'écran.
// Une fiche (shared/modules.js) peut contenir plusieurs parties : tableau (colonnes + lignes),
// formulaire (champs + exemplaires), grille, messages, cases à cocher, phrases à compléter (etapes).
// - Les lignes de tableau et les formulaires remplis sont rangés un par un (table fiches_lignes).
// - Le reste (blancs, cellules de grille, cases cochées) forme un petit document (table fiches_saisies).

export const MAX_VALEUR = 600; // caractères par case
export const MAX_DOCUMENT = 60000; // caractères du document JSON d'une fiche
export const MAX_LIGNES_PAR_FICHE = 5000;

// Les blancs à compléter s'écrivent « ……… » (ou « ... ») dans les textes du catalogue.
const BLANC = /…{2,}|\.{3,}/g;

/** Découpe un texte en morceaux : [{ texte }, { blanc: 0 }, { texte }, { blanc: 1 }…] */
export function decouperBlancs(texte) {
  const morceaux = [];
  let dernier = 0;
  let n = 0;
  for (const m of texte.matchAll(BLANC)) {
    if (m.index > dernier) morceaux.push({ texte: texte.slice(dernier, m.index) });
    morceaux.push({ blanc: n++ });
    dernier = m.index + m[0].length;
  }
  if (dernier < texte.length) morceaux.push({ texte: texte.slice(dernier) });
  return morceaux;
}

/** Remplace les blancs d'un texte par les valeurs saisies (les blancs vides restent « ……… »). */
export function remplirBlancs(texte, valeurs, prefixe) {
  return decouperBlancs(texte)
    .map((m) => ("texte" in m ? m.texte : (valeurs?.[`${prefixe}_${m.blanc}`] || "").trim() || "………"))
    .join("");
}

// ---------- Tableaux : type de chaque colonne ----------
const COLONNES_DATE = /^(date\b.*|payé le|faite? le|essai fait le|point fait le|à écrire avant le)$/i;
const COLONNES_CASE = /^(vérifié le soir|preuve gardée|indispensable|utile|évitable|seulement moi|un autre pourrait|à supprimer|confirmée par écrit|livrée|paie à l'heure \?|accord écrit \?|ça revient souvent \?)$/i;
const COLONNES_NOMBRE = /^(entrée|sortie|montant.*|prix|prix actuel|nouveau prix|coût complet|combien|acompte|ventes .*|part des ventes.*)$/i;
// Colonnes additionnées en haut du carnet (les prix unitaires, eux, ne s'additionnent pas).
const COLONNES_TOTAL = /^(entrée|sortie|montant dû|montant estimé.*|à mettre de côté.*|montant par mois|montant|combien|acompte)$/i;

/** Colonnes calculées toutes seules, quand la fiche contient les colonnes nécessaires. */
export function colonnesCalculees(colonnes) {
  const a = (nom) => colonnes.find((c) => c.toLowerCase() === nom.toLowerCase());
  const calc = {};
  const solde = colonnes.find((c) => /^solde$/i.test(c));
  if (solde && a("Entrée") && a("Sortie")) calc[solde] = { type: "solde", entree: a("Entrée"), sortie: a("Sortie") };
  const douze = colonnes.find((c) => /÷ ?12/.test(c));
  const annee = colonnes.find((c) => /sur l'année/i.test(c));
  if (douze && annee) calc[douze] = { type: "division", source: annee, par: 12 };
  const marge = a("Marge");
  if (marge && a("Prix actuel") && a("Coût complet")) calc[marge] = { type: "difference", a: a("Prix actuel"), b: a("Coût complet") };
  return calc;
}

/** "date" | "case" | "nombre" | "calcul" | "texte" */
export function typeColonne(colonne, calculees = {}) {
  if (calculees[colonne]) return "calcul";
  if (COLONNES_DATE.test(colonne)) return "date";
  if (COLONNES_CASE.test(colonne)) return "case";
  if (COLONNES_NOMBRE.test(colonne) || /÷ ?12|^marge$|^solde$/i.test(colonne)) return "nombre";
  return "texte";
}

/** Lit un nombre écrit à la main : « 12 500 », « 12.500 », « 12,5 », « 45 000 FCFA ». */
export function lireNombre(v) {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v !== "string") return null;
  let s = v.replace(/fcfa|f cfa|cfa|%/gi, "").replace(/[\s\u00a0\u202f]/g, "");
  if (!s) return null;
  // « 12.500 » ou « 1.250.000 » : points des milliers.
  if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  s = s.replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Valeurs calculées de chaque ligne (dans l'ordre donné) et totaux des colonnes. */
export function calculerTableau(colonnes, lignes) {
  const calc = colonnesCalculees(colonnes);
  let solde = 0;
  const parLigne = lignes.map((l) => {
    const v = l.valeurs || {};
    const out = {};
    for (const [col, r] of Object.entries(calc)) {
      if (r.type === "solde") {
        solde += (lireNombre(v[r.entree]) || 0) - (lireNombre(v[r.sortie]) || 0);
        out[col] = solde;
      } else if (r.type === "division") {
        const n = lireNombre(v[r.source]);
        out[col] = n === null ? null : Math.round(n / r.par);
      } else if (r.type === "difference") {
        const x = lireNombre(v[r.a]);
        const y = lireNombre(v[r.b]);
        out[col] = x === null || y === null ? null : x - y;
      }
    }
    return out;
  });
  const totaux = {};
  for (const col of colonnes) {
    if (!COLONNES_TOTAL.test(col) && !(calc[col] && calc[col].type === "division")) continue;
    let somme = 0;
    let vu = false;
    lignes.forEach((l, i) => {
      const n = calc[col] ? parLigne[i][col] : lireNombre(l.valeurs?.[col]);
      if (n !== null && n !== undefined) {
        somme += n;
        vu = true;
      }
    });
    if (vu) totaux[col] = somme;
  }
  const soldeCol = Object.keys(calc).find((c) => calc[c].type === "solde");
  return { calculees: calc, parLigne, totaux, solde: soldeCol && lignes.length ? solde : null, soldeCol };
}

// ---------- Grilles : lignes et colonnes calculées ----------
const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Pour chaque ligne de la grille : null (à remplir) ou une formule. */
export function formulesGrille(grille) {
  const lignes = grille.lignes;
  const trouver = (debut) => lignes.find((l) => !l.section && norm(l.libelle).startsWith(norm(debut)))?.libelle;
  const f = {};
  lignes.forEach((l, i) => {
    if (l.section) return;
    const lib = norm(l.libelle);
    if (lib.startsWith("argent prevu en fin de semaine")) {
      const debut = trouver("Argent disponible en début");
      const e = trouver("Total des entrées");
      const s = trouver("Total des sorties");
      if (debut && e && s) f[l.libelle] = { plus: [debut, e], moins: [s] };
    } else if (lib.startsWith("cout de revient complet")) {
      const d = trouver("Coût direct");
      const p = trouver("Part des charges fixes");
      if (d && p) f[l.libelle] = { plus: [d, p], moins: [] };
    } else if (lib.startsWith("marge (prix")) {
      const p = trouver("Prix de vente");
      const c = trouver("Coût de revient complet");
      if (p && c) f[l.libelle] = { plus: [p], moins: [c] };
    } else if (lib.startsWith("marge en %")) {
      const m = trouver("Marge (prix");
      const p = trouver("Prix de vente");
      if (m && p) f[l.libelle] = { pourcent: [m, p] };
    } else if (lib.startsWith("reste du budget")) {
      const b = trouver("Budget solidarité");
      const a = trouver("Aides données");
      const p = trouver("Prêts accordés");
      if (b && a && p) f[l.libelle] = { plus: [b], moins: [a, p] };
    } else if (lib.startsWith("nombre de mois pour se rembourser")) {
      const c = trouver("Coût total");
      const r = trouver("Ce qu'il rapporte");
      if (c && r) f[l.libelle] = { division: [c, r] };
    } else if (l.fort && (lib.startsWith("total") || lib === "cout direct")) {
      // Somme des lignes ordinaires depuis le dernier titre de section ou le dernier total.
      const plus = [];
      for (let j = i - 1; j >= 0; j--) {
        const p = lignes[j];
        if (p.section || p.fort) break;
        plus.unshift(p.libelle);
      }
      if (plus.length) f[l.libelle] = { plus, moins: [] };
    }
  });
  return f;
}

/** Colonne « Écart » = Réel − Budget, quand la grille a ces trois colonnes. */
export function colonnesCalculeesGrille(grille) {
  const c = grille.colonnes;
  const ecart = c.find((x) => /^écart$/i.test(x));
  if (ecart && c.includes("Budget") && c.includes("Réel")) return { [ecart]: { plus: "Réel", moins: "Budget" } };
  return {};
}

const cle = (ligne, colonne) => `${ligne}||${colonne}`;
export const cleCellule = cle;

/** Toutes les cellules de la grille, saisies + calculées : { "ligne||colonne": valeur }. */
export function calculerGrille(grille, cellules = {}) {
  const formules = formulesGrille(grille);
  const colCalc = colonnesCalculeesGrille(grille);
  const out = {};
  const valeur = (ligne, col) => {
    const k = cle(ligne, col);
    if (k in out) return out[k];
    return lireNombre(cellules[k]);
  };
  for (const col of grille.colonnes) {
    if (colCalc[col]) continue;
    for (const l of grille.lignes) {
      if (l.section) continue;
      const fo = formules[l.libelle];
      if (!fo) continue;
      let r = null;
      if (fo.pourcent) {
        const [a, b] = fo.pourcent.map((x) => valeur(x, col));
        r = a === null || b === null || b === 0 ? null : Math.round((a / b) * 1000) / 10;
      } else if (fo.division) {
        const [a, b] = fo.division.map((x) => valeur(x, col));
        r = a === null || b === null || b === 0 ? null : Math.round((a / b) * 10) / 10;
      } else {
        const vals = [...fo.plus.map((x) => valeur(x, col)), ...fo.moins.map((x) => valeur(x, col))];
        if (vals.some((v) => v !== null)) {
          r = fo.plus.reduce((s, x) => s + (valeur(x, col) || 0), 0) - fo.moins.reduce((s, x) => s + (valeur(x, col) || 0), 0);
        }
      }
      out[cle(l.libelle, col)] = r;
    }
  }
  for (const [col, fo] of Object.entries(colCalc)) {
    for (const l of grille.lignes) {
      if (l.section) continue;
      const a = valeur(l.libelle, fo.plus);
      const b = valeur(l.libelle, fo.moins);
      out[cle(l.libelle, col)] = a === null && b === null ? null : (a || 0) - (b || 0);
    }
  }
  return { valeurs: out, formules, colonnesCalculees: colCalc };
}

/** Parties présentes dans une fiche, dans l'ordre d'affichage. */
export function partiesFiche(fiche) {
  const p = [];
  if (fiche.colonnes) p.push("tableau");
  if (fiche.champs) p.push("formulaire");
  if (fiche.grille) p.push("grille");
  if (fiche.messages) p.push("messages");
  if (fiche.cases) p.push("cases");
  if (fiche.etapes) p.push("etapes");
  return p;
}

/** Clés autorisées dans les valeurs d'une ligne (tableau) ou d'un exemplaire (formulaire). */
export function clesLigne(fiche, partie) {
  if (partie === "ligne") return fiche.colonnes || [];
  if (partie === "exemplaire") return fiche.champs || [];
  return [];
}

/** Nettoie et vérifie le document d'une fiche ; renvoie le document propre ou lève une Error. */
export function nettoyerDocument(fiche, doc) {
  if (!doc || typeof doc !== "object" || Array.isArray(doc)) throw new Error("Contenu invalide.");
  const propre = {};
  const texte = (v) => {
    if (v === null || v === undefined || v === "") return undefined;
    if (typeof v !== "string" && typeof v !== "number") throw new Error("Contenu invalide.");
    const s = String(v);
    if (s.length > MAX_VALEUR) throw new Error("Une case est trop longue.");
    return s;
  };
  if (doc.blancs !== undefined) {
    if (typeof doc.blancs !== "object" || Array.isArray(doc.blancs) || doc.blancs === null) throw new Error("Contenu invalide.");
    const autorises = new Set();
    (fiche.etapes || []).forEach((e, i) => decouperBlancs(e).forEach((m) => "blanc" in m && autorises.add(`e${i}_${m.blanc}`)));
    (fiche.messages || []).forEach((msg, i) => decouperBlancs(msg.texte).forEach((m) => "blanc" in m && autorises.add(`m${i}_${m.blanc}`)));
    propre.blancs = {};
    for (const [k, v] of Object.entries(doc.blancs)) {
      if (!autorises.has(k)) throw new Error("Contenu invalide.");
      const t = texte(v);
      if (t !== undefined) propre.blancs[k] = t;
    }
  }
  if (doc.cellules !== undefined) {
    if (!fiche.grille || typeof doc.cellules !== "object" || Array.isArray(doc.cellules) || doc.cellules === null) throw new Error("Contenu invalide.");
    const autorises = new Set();
    fiche.grille.lignes.forEach((l) => !l.section && fiche.grille.colonnes.forEach((c) => autorises.add(cle(l.libelle, c))));
    propre.cellules = {};
    for (const [k, v] of Object.entries(doc.cellules)) {
      if (!autorises.has(k)) throw new Error("Contenu invalide.");
      const t = texte(v);
      if (t !== undefined) propre.cellules[k] = t;
    }
  }
  if (doc.cochees !== undefined) {
    if (!fiche.cases || !Array.isArray(doc.cochees)) throw new Error("Contenu invalide.");
    const n = fiche.cases.length;
    propre.cochees = [...new Set(doc.cochees)].filter((i) => Number.isInteger(i) && i >= 0 && i < n).sort((a, b) => a - b);
    if (propre.cochees.length !== new Set(doc.cochees).size) throw new Error("Contenu invalide.");
  }
  if (JSON.stringify(propre).length > MAX_DOCUMENT) throw new Error("Fiche trop volumineuse.");
  return propre;
}

/** Nettoie les valeurs d'une ligne de tableau ou d'un formulaire rempli. */
export function nettoyerValeurs(fiche, partie, valeurs) {
  if (!valeurs || typeof valeurs !== "object" || Array.isArray(valeurs)) throw new Error("Contenu invalide.");
  const autorises = new Set(clesLigne(fiche, partie));
  if (!autorises.size) throw new Error("Contenu invalide.");
  const propre = {};
  for (const [k, v] of Object.entries(valeurs)) {
    if (!autorises.has(k)) throw new Error("Contenu invalide.");
    if (v === null || v === undefined || v === "" || v === false) continue;
    if (v === true) {
      propre[k] = "oui";
      continue;
    }
    if (typeof v !== "string" && typeof v !== "number") throw new Error("Contenu invalide.");
    const s = String(v);
    if (s.length > MAX_VALEUR) throw new Error("Une case est trop longue.");
    propre[k] = s;
  }
  return propre;
}

/** Lignes d'un tableau dans l'ordre chronologique : par la première colonne date, puis par ordre de saisie. */
export function trierLignes(fiche, lignes) {
  const colDate = (fiche.colonnes || []).find((c) => typeColonne(c) === "date");
  return [...lignes].sort((a, b) => {
    const da = colDate ? a.valeurs?.[colDate] || "" : "";
    const db = colDate ? b.valeurs?.[colDate] || "" : "";
    if (da !== db) return da < db ? -1 : 1;
    return (a.created_at || "") < (b.created_at || "") ? -1 : 1;
  });
}

/** Type d'un champ de formulaire : "date" | "nombre" | "court" | "long". */
export function typeChamp(champ) {
  if (/^date(\s+(de|du|d')|$)/i.test(champ)) return "date";
  if (/^(montant|prix|vente moyenne|objectif de ventes du mois|ventes nécessaires|propositions à faire.*)$/i.test(champ)) return "nombre";
  if (/^(nom|client|personne|mois|signature|confiée à|qui sort l'argent|retenu sur la rémunération du mois de|en cas de doute, appeler|nom de la tâche|quand la faire|poste ou mission|qui me remplace|à qui je rends compte|tâche|durée de l'accord|préavis avant d'arrêter|délai de paiement|rémunération proposée|combien de mois ma réserve me laisse|sur 10 propositions, combien deviennent des ventes)$/i.test(champ)) return "court";
  return "long";
}

/** Petit résumé d'une fiche pour la liste (« 3 lignes », « Pas encore commencée »…). */
export function resumeFiche(fiche, saisie, lignes) {
  const nL = lignes.filter((l) => l.partie === "ligne").length;
  const nE = lignes.filter((l) => l.partie === "exemplaire").length;
  const doc = saisie?.document || {};
  const morceaux = [];
  if (nL) morceaux.push(`${nL} ligne${nL > 1 ? "s" : ""}`);
  if (nE && fiche.exemplaires > 1) morceaux.push(`${nE} rempli${nE > 1 ? "s" : ""}`);
  if (nE && fiche.exemplaires === 1) morceaux.push("Commencée");
  const nCases = (doc.cochees || []).length;
  if (fiche.cases && nCases) morceaux.push(`${nCases} sur ${fiche.cases.length} cochée${nCases > 1 ? "s" : ""}`);
  const nCellules = Object.keys(doc.cellules || {}).length;
  if (nCellules) morceaux.push(`${nCellules} case${nCellules > 1 ? "s" : ""} remplie${nCellules > 1 ? "s" : ""}`);
  const nBlancs = Object.keys(doc.blancs || {}).length;
  if (nBlancs) morceaux.push(`${nBlancs} blanc${nBlancs > 1 ? "s" : ""} complété${nBlancs > 1 ? "s" : ""}`);
  return morceaux.length ? morceaux.join(" · ") : "Pas encore commencée";
}
