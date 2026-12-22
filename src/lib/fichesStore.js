// Fiches remplies : enregistrement immédiat sur l'appareil, envoi au serveur dès que possible.
// - Chaque saisie s'affiche tout de suite (copie locale), puis part dans une file d'envoi.
// - Sans réseau, la file attend et repart seule au retour de la connexion (événement « online », relance régulière).
// - Les envois sont rejouables sans doublon (identifiants créés ici, PUT côté serveur).
// - La copie locale est effacée à la déconnexion (voir lib/auth.js) : rien ne reste sur un appareil partagé.
import { useEffect, useSyncExternalStore } from "react";
import { http } from "./http";

const PREFIXE = "synchro-fiches-";
const RELANCE_MS = 15000;
const DELAI_ENVOI_MS = 700;

const magasins = new Map();

export const nouvelId = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
      });

const cleFiche = (module, fiche) => `${module}:${fiche}`;

function lireLocal(clientId) {
  try {
    const v = JSON.parse(localStorage.getItem(PREFIXE + clientId) || "null");
    if (v && typeof v === "object") return { saisies: v.saisies || {}, lignes: v.lignes || {}, file: Array.isArray(v.file) ? v.file : [] };
  } catch {
    /* copie locale illisible : on repart du serveur */
  }
  return { saisies: {}, lignes: {}, file: [] };
}

// Applique un patch de document (blancs / cellules : clé vide = effacée ; cochees : remplacé).
function appliquerPatch(doc, patch) {
  const out = { ...doc };
  for (const k of ["blancs", "cellules"]) {
    if (!patch[k]) continue;
    const t = { ...(doc[k] || {}) };
    for (const [c, v] of Object.entries(patch[k])) {
      if (v === null || v === "") delete t[c];
      else t[c] = v;
    }
    out[k] = t;
  }
  if (patch.cochees) out.cochees = patch.cochees;
  return out;
}

function fusionPatch(a, b) {
  const out = { ...a };
  for (const k of ["blancs", "cellules"]) if (b[k]) out[k] = { ...(a[k] || {}), ...b[k] };
  if (b.cochees) out.cochees = b.cochees;
  return out;
}

class Magasin {
  constructor(clientId) {
    this.clientId = clientId;
    const l = lireLocal(clientId);
    this.saisies = l.saisies; // { "module:fiche": { document, auteur, updated_at } }
    this.lignes = l.lignes; // { id: { id, module, fiche, partie, valeurs, auteur, created_at, updated_at } }
    this.file = l.file; // opérations en attente d'envoi
    this.charge = false;
    this.envoiEnCours = false;
    this.horsLigne = false;
    this.erreur = "";
    this.ecouteurs = new Set();
    this.minuteur = null;
    this.relance = null;
    this.instantane = this.calculerInstantane();
    this.surOnline = () => this.envoyer();
    if (typeof window !== "undefined") window.addEventListener("online", this.surOnline);
  }

  calculerInstantane() {
    return {
      saisies: this.saisies,
      lignes: this.lignes,
      charge: this.charge,
      statut: this.erreur ? "erreur" : this.file.length === 0 ? "enregistre" : this.horsLigne ? "hors-ligne" : "envoi",
      enAttente: this.file.length,
      erreur: this.erreur,
    };
  }

  changer() {
    try {
      localStorage.setItem(PREFIXE + this.clientId, JSON.stringify({ saisies: this.saisies, lignes: this.lignes, file: this.file }));
    } catch {
      /* stockage plein ou interdit : l'envoi au serveur continue */
    }
    this.instantane = this.calculerInstantane();
    this.ecouteurs.forEach((f) => f());
  }

  abonner = (f) => {
    this.ecouteurs.add(f);
    return () => this.ecouteurs.delete(f);
  };

  lire = () => this.instantane;

  async charger() {
    try {
      const d = await http("GET", `/api/clients/${this.clientId}/fiches`);
      const saisies = {};
      for (const s of d.saisies) saisies[cleFiche(s.module, s.fiche)] = { document: s.document, auteur: s.auteur, updated_at: s.updated_at };
      const lignes = {};
      for (const l of d.lignes) lignes[l.id] = l;
      // Les saisies pas encore envoyées restent visibles par-dessus l'état du serveur.
      for (const op of this.file) {
        if (op.type === "doc") {
          const k = cleFiche(op.module, op.fiche);
          saisies[k] = { ...(saisies[k] || {}), document: appliquerPatch(saisies[k]?.document || {}, op.patch) };
        } else if (op.type === "ligne") lignes[op.id] = { ...(lignes[op.id] || {}), ...op.ligne };
        else if (op.type === "suppr") delete lignes[op.id];
      }
      this.saisies = saisies;
      this.lignes = lignes;
      this.horsLigne = false;
    } catch (e) {
      if (!e.status) this.horsLigne = true;
    }
    this.charge = true;
    this.changer();
    this.envoyer();
  }

  planifier(delai = DELAI_ENVOI_MS) {
    clearTimeout(this.minuteur);
    this.minuteur = setTimeout(() => this.envoyer(), delai);
  }

  ajouterOp(op) {
    const dernier = this.file[this.file.length - 1];
    // L'opération en tête de file est peut-être en cours d'envoi : on n'y touche plus.
    const libre = dernier && !(this.envoiEnCours && this.file.length === 1);
    // Les frappes successives dans la même fiche partent en un seul envoi.
    if (op.type === "doc" && libre && dernier.type === "doc" && dernier.module === op.module && dernier.fiche === op.fiche) {
      dernier.patch = fusionPatch(dernier.patch, op.patch);
    } else if (op.type === "ligne" && libre && dernier.type === "ligne" && dernier.id === op.id) {
      dernier.ligne = op.ligne;
    } else {
      this.file.push(op);
    }
    this.erreur = "";
    this.changer();
    this.planifier();
  }

  async envoyer() {
    if (this.envoiEnCours || this.file.length === 0) return;
    this.envoiEnCours = true;
    clearTimeout(this.relance);
    try {
      while (this.file.length) {
        const op = this.file[0];
        try {
          const base = `/api/clients/${this.clientId}/fiches/${op.module}/${op.fiche}`;
          if (op.type === "doc") {
            const r = await http("PUT", base, { patch: op.patch });
            const k = cleFiche(op.module, op.fiche);
            // Le document du serveur fait foi, sauf ce qui a été tapé pendant l'envoi.
            let doc = r.document;
            for (const autre of this.file.slice(1)) if (autre.type === "doc" && autre.module === op.module && autre.fiche === op.fiche) doc = appliquerPatch(doc, autre.patch);
            this.saisies = { ...this.saisies, [k]: { document: doc, auteur: r.auteur, updated_at: r.updated_at } };
          } else if (op.type === "ligne") {
            const r = await http("PUT", `${base}/lignes/${op.id}`, { partie: op.ligne.partie, valeurs: op.ligne.valeurs });
            const enAttente = this.file.slice(1).some((x) => x.id === op.id);
            if (!enAttente && this.lignes[op.id]) this.lignes = { ...this.lignes, [op.id]: r };
          } else if (op.type === "suppr") {
            await http("DELETE", `${base}/lignes/${op.id}`);
          }
          this.file.shift();
          this.horsLigne = false;
          this.changer();
        } catch (e) {
          if (!e.status) {
            // Pas de réseau : on garde tout et on réessaiera.
            this.horsLigne = true;
            this.changer();
            this.relance = setTimeout(() => this.envoyer(), RELANCE_MS);
            return;
          }
          if (e.status === 401) {
            this.erreur = "Votre session a expiré. Reconnectez-vous : vos saisies sont gardées sur cet appareil.";
            this.changer();
            return;
          }
          // Saisie refusée par le serveur (trop longue, module retiré…) : on la retire et on prévient.
          this.file.shift();
          this.erreur = `Une saisie n'a pas pu être enregistrée : ${e.message}`;
          this.changer();
        }
      }
    } finally {
      this.envoiEnCours = false;
    }
  }

  // ---------- actions ----------
  modifierDocument(module, fiche, patch) {
    const k = cleFiche(module, fiche);
    this.saisies = { ...this.saisies, [k]: { ...(this.saisies[k] || {}), document: appliquerPatch(this.saisies[k]?.document || {}, patch) } };
    this.ajouterOp({ type: "doc", module, fiche, patch });
  }

  enregistrerLigne(module, fiche, partie, valeurs, id = nouvelId()) {
    const avant = this.lignes[id];
    const maintenant = new Date().toISOString();
    const ligne = { ...(avant || {}), id, module, fiche, partie, valeurs, created_at: avant?.created_at || maintenant, updated_at: maintenant };
    this.lignes = { ...this.lignes, [id]: ligne };
    this.ajouterOp({ type: "ligne", module, fiche, id, ligne: { partie, valeurs } });
    return id;
  }

  supprimerLigne(module, fiche, id) {
    const lignes = { ...this.lignes };
    delete lignes[id];
    this.lignes = lignes;
    // Les modifications de cette ligne pas encore parties deviennent inutiles (sauf celle en cours d'envoi).
    this.file = this.file.filter((x, i) => !(x.type === "ligne" && x.id === id && !(i === 0 && this.envoiEnCours)));
    // La suppression sur le serveur est sans risque même si la ligne n'y est jamais arrivée.
    this.ajouterOp({ type: "suppr", module, fiche, id });
  }

  fermer() {
    clearTimeout(this.minuteur);
    clearTimeout(this.relance);
    if (typeof window !== "undefined") window.removeEventListener("online", this.surOnline);
  }
}

function magasin(clientId) {
  let m = magasins.get(clientId);
  if (!m) {
    m = new Magasin(clientId);
    magasins.set(clientId, m);
  }
  return m;
}

const VIDE = { saisies: {}, lignes: {}, charge: false, statut: "enregistre", enAttente: 0, erreur: "" };
const rien = () => () => {};

/** État des fiches d'un client et actions pour les remplir. */
export function useFiches(clientId) {
  const m = clientId ? magasin(clientId) : null;
  const etat = useSyncExternalStore(m ? m.abonner : rien, m ? m.lire : () => VIDE);
  useEffect(() => {
    if (m && !m.charge && !m.chargement) {
      m.chargement = true;
      m.charger().finally(() => {
        m.chargement = false;
      });
    }
  }, [m]);
  return {
    ...etat,
    modifierDocument: (module, fiche, patch) => m?.modifierDocument(module, fiche, patch),
    enregistrerLigne: (module, fiche, partie, valeurs, id) => m?.enregistrerLigne(module, fiche, partie, valeurs, id),
    supprimerLigne: (module, fiche, id) => m?.supprimerLigne(module, fiche, id),
    reessayer: () => m?.envoyer(),
  };
}

/** Avant la déconnexion : tente d'envoyer ce qui attend encore (au plus quelques secondes). */
export async function envoyerFichesEnAttente(delaiMax = 4000) {
  const attente = [...magasins.values()].filter((m) => m.file.length).map((m) => m.envoyer());
  if (!attente.length) return;
  await Promise.race([Promise.all(attente), new Promise((r) => setTimeout(r, delaiMax))]);
}

/** Efface toutes les copies locales des fiches (déconnexion). */
export function oublierFiches() {
  magasins.forEach((m) => m.fermer());
  magasins.clear();
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith(PREFIXE))
      .forEach((k) => localStorage.removeItem(k));
  } catch {
    /* stockage indisponible */
  }
}

/** À l'ouverture de l'espace : renvoie tout seul ce qui a été saisi sans réseau (même si « Mes outils » n'est pas ouvert). */
export function relancerFichesEnAttente() {
  try {
    for (const k of Object.keys(localStorage)) {
      if (!k.startsWith(PREFIXE)) continue;
      const clientId = k.slice(PREFIXE.length);
      if (!lireLocal(clientId).file.length) continue;
      const m = magasin(clientId);
      if (!m.charge && !m.chargement) {
        m.chargement = true;
        m.charger().finally(() => {
          m.chargement = false;
        });
      } else m.envoyer();
    }
  } catch {
    /* stockage indisponible */
  }
}
