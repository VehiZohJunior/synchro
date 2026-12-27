// Mon diagnostic (express) côté client : le diagnostic rempli s'affiche tout de suite, reste sur
// l'appareil et part au serveur dès que possible (même mécanique que l'agenda et les repères).
// La copie locale est effacée à la déconnexion (voir lib/auth.js).
import { useEffect, useSyncExternalStore } from "react";
import { http } from "./http";
import { nouvelId } from "./fichesStore";

const PREFIXE = "synchro-diagnostic-";
const RELANCE_MS = 15000;
const magasins = new Map();

const CHAMPS = ["entreprise", "reponses", "profondeur"];

// Les réponses voyagent en objet ; le serveur les range en JSON. On revient toujours à un objet.
function normaliser(d) {
  let reponses = d.reponses;
  if (typeof reponses === "string") {
    try {
      reponses = JSON.parse(reponses);
    } catch {
      reponses = {};
    }
  }
  return { ...d, reponses: reponses && typeof reponses === "object" ? reponses : {}, profondeur: d.profondeur || "express" };
}

function lireLocal(clientId) {
  try {
    const v = JSON.parse(localStorage.getItem(PREFIXE + clientId) || "null");
    if (v && typeof v === "object") return { diagnostics: Array.isArray(v.diagnostics) ? v.diagnostics.map(normaliser) : [], file: Array.isArray(v.file) ? v.file : [] };
  } catch {
    /* copie locale illisible : on repart du serveur */
  }
  return { diagnostics: [], file: [] };
}

const trier = (liste) => [...liste].sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));

class MagasinDiagnostic {
  constructor(clientId) {
    this.clientId = clientId;
    const l = lireLocal(clientId);
    this.diagnostics = l.diagnostics;
    this.file = l.file;
    this.charge = false;
    this.envoiEnCours = false;
    this.horsLigne = false;
    this.erreur = "";
    this.ecouteurs = new Set();
    this.instantane = this.calculer();
    this.surOnline = () => this.envoyer();
    if (typeof window !== "undefined") window.addEventListener("online", this.surOnline);
  }

  calculer() {
    return {
      charge: this.charge,
      diagnostics: this.diagnostics,
      statut: this.erreur ? "erreur" : this.file.length === 0 ? "enregistre" : this.horsLigne ? "hors-ligne" : "envoi",
      erreur: this.erreur,
    };
  }

  changer() {
    try {
      localStorage.setItem(PREFIXE + this.clientId, JSON.stringify({ diagnostics: this.diagnostics, file: this.file }));
    } catch {
      /* stockage plein ou interdit : l'envoi au serveur continue */
    }
    this.instantane = this.calculer();
    this.ecouteurs.forEach((f) => f());
  }

  abonner = (f) => {
    this.ecouteurs.add(f);
    return () => this.ecouteurs.delete(f);
  };
  lire = () => this.instantane;

  appliquerLocal(op) {
    if (op.type === "put") {
      const t = new Date().toISOString();
      const avant = this.diagnostics.find((x) => x.id === op.id);
      const diag = normaliser({
        ...(avant || { created_at: t, client_id: this.clientId }),
        id: op.id,
        ...op.valeurs,
        updated_at: t,
      });
      this.diagnostics = trier([...this.diagnostics.filter((x) => x.id !== op.id), diag]);
    } else if (op.type === "suppr") {
      this.diagnostics = this.diagnostics.filter((x) => x.id !== op.id);
    }
  }

  async charger() {
    try {
      const liste = await http("GET", `/api/clients/${this.clientId}/auto-diagnostics`);
      this.diagnostics = trier(liste.map(normaliser));
      // Ce qui n'est pas encore parti reste visible par-dessus l'état du serveur.
      for (const op of this.file) this.appliquerLocal(op);
      this.horsLigne = false;
    } catch (e) {
      if (!e.status) this.horsLigne = true;
      else if (e.status !== 401) this.erreur = e.message || "Impossible de charger votre diagnostic.";
    }
    this.charge = true;
    this.changer();
    this.envoyer();
  }

  ajouterOp(op) {
    this.appliquerLocal(op);
    this.file.push(op);
    this.erreur = "";
    this.changer();
    this.envoyer();
  }

  async envoyer() {
    if (this.envoiEnCours || this.file.length === 0) return;
    this.envoiEnCours = true;
    clearTimeout(this.relance);
    try {
      while (this.file.length) {
        const op = this.file[0];
        try {
          if (op.type === "put") {
            const r = normaliser(await http("PUT", `/api/clients/${this.clientId}/auto-diagnostics/${op.id}`, op.valeurs));
            const enAttente = this.file.slice(1).some((x) => x.id === op.id);
            if (!enAttente) this.diagnostics = trier(this.diagnostics.map((x) => (x.id === op.id ? r : x)));
          } else if (op.type === "suppr") {
            await http("DELETE", `/api/clients/${this.clientId}/auto-diagnostics/${op.id}`);
          }
          this.file.shift();
          this.horsLigne = false;
          this.changer();
        } catch (e) {
          if (!e.status) {
            this.horsLigne = true;
            this.changer();
            this.relance = setTimeout(() => this.envoyer(), RELANCE_MS);
            return;
          }
          if (e.status === 401) {
            this.erreur = "Votre session a expiré. Reconnectez-vous : votre diagnostic est gardé sur cet appareil.";
            this.changer();
            return;
          }
          this.file.shift();
          this.erreur = `Un diagnostic n'a pas pu être enregistré : ${e.message}`;
          this.changer();
          if (!this.file.length) {
            const message = this.erreur;
            await this.charger();
            this.erreur = message;
            this.changer();
          }
        }
      }
    } finally {
      this.envoiEnCours = false;
    }
  }

  noter(valeurs, id = nouvelId()) {
    const v = {};
    for (const k of CHAMPS) if (valeurs[k] !== undefined) v[k] = valeurs[k];
    this.ajouterOp({ type: "put", id, valeurs: v });
    return id;
  }

  supprimer(id) {
    const pasParti = this.file.some((x, i) => x.id === id && x.type === "put" && !(i === 0 && this.envoiEnCours));
    this.file = this.file.filter((x, i) => !(x.id === id && x.type === "put" && !(i === 0 && this.envoiEnCours)));
    if (pasParti && !this.file.some((x) => x.id === id)) {
      this.appliquerLocal({ type: "suppr", id });
      this.changer();
      return;
    }
    this.ajouterOp({ type: "suppr", id });
  }

  fermer() {
    clearTimeout(this.relance);
    if (typeof window !== "undefined") window.removeEventListener("online", this.surOnline);
  }
}

function magasin(clientId) {
  let m = magasins.get(clientId);
  if (!m) {
    m = new MagasinDiagnostic(clientId);
    magasins.set(clientId, m);
  }
  return m;
}

const VIDE = { charge: false, diagnostics: [], statut: "enregistre", erreur: "" };
const rien = () => () => {};

/** Les diagnostics express d'un client (y compris ceux pas encore envoyés). */
export function useDiagnostics(clientId) {
  const m = clientId ? magasin(clientId) : null;
  const etat = useSyncExternalStore(m ? m.abonner : rien, m ? m.lire : () => VIDE);
  useEffect(() => {
    if (m && !m.chargement) {
      m.chargement = true;
      m.charger().finally(() => {
        m.chargement = false;
      });
    }
  }, [m]);
  return {
    ...etat,
    noter: (valeurs, id) => m?.noter(valeurs, id),
    supprimer: (id) => m?.supprimer(id),
    reessayer: () => m?.envoyer(),
  };
}

export async function envoyerDiagnosticsEnAttente(delaiMax = 4000) {
  const attente = [...magasins.values()].filter((m) => m.file.length).map((m) => m.envoyer());
  if (!attente.length) return;
  await Promise.race([Promise.all(attente), new Promise((r) => setTimeout(r, delaiMax))]);
}

export function oublierDiagnostics() {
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

export function relancerDiagnosticsEnAttente() {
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
