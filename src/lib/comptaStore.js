// « Ma comptabilité » : enregistrement immédiat sur l'appareil, envoi au serveur dès que possible
// (même mécanique que les fiches : file d'envoi, rejouable sans doublon, reprise au retour du réseau).
// La copie locale est effacée à la déconnexion (voir lib/auth.js).
import { useEffect, useSyncExternalStore } from "react";
import { http } from "./http";
import { nouvelId } from "./fichesStore";

const PREFIXE = "synchro-compta-";
const RELANCE_MS = 15000;
const DELAI_ENVOI_MS = 500;
const magasins = new Map();

function lireLocal(clientId) {
  try {
    const v = JSON.parse(localStorage.getItem(PREFIXE + clientId) || "null");
    if (v && typeof v === "object") return { elements: v.elements || {}, depart: v.depart || null, file: Array.isArray(v.file) ? v.file : [] };
  } catch {
    /* copie locale illisible : on repart du serveur */
  }
  return { elements: {}, depart: null, file: [] };
}

class MagasinCompta {
  constructor(clientId) {
    this.clientId = clientId;
    const l = lireLocal(clientId);
    this.elements = l.elements; // { id: { id, coll, valeurs, auteur, created_at, updated_at } }
    this.depart = l.depart;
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
    const par = { mouvement: [], engagement: [], opportunite: [], charge: [], epargne: [] };
    for (const e of Object.values(this.elements)) par[e.coll]?.push(e);
    return {
      charge: this.charge,
      depart: this.depart,
      mouvements: par.mouvement,
      engagements: par.engagement,
      opportunites: par.opportunite,
      charges: par.charge,
      epargnes: par.epargne,
      statut: this.erreur ? "erreur" : this.file.length === 0 ? "enregistre" : this.horsLigne ? "hors-ligne" : "envoi",
      erreur: this.erreur,
    };
  }

  changer() {
    try {
      localStorage.setItem(PREFIXE + this.clientId, JSON.stringify({ elements: this.elements, depart: this.depart, file: this.file }));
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
      const avant = this.elements[op.id];
      const t = new Date().toISOString();
      this.elements = { ...this.elements, [op.id]: { ...(avant || { created_at: t }), id: op.id, coll: op.coll, valeurs: op.valeurs, auteur: op.auteur || avant?.auteur, updated_at: t } };
    } else if (op.type === "suppr") {
      const el = { ...this.elements };
      delete el[op.id];
      // Les paiements d'une créance/dette supprimée restent, mais ne lui sont plus rattachés.
      if (op.coll === "engagement") for (const [k, e] of Object.entries(el)) if (e.coll === "mouvement" && e.valeurs.lien_id === op.id) el[k] = { ...e, valeurs: { ...e.valeurs, lien_id: "" } };
      this.elements = el;
    } else if (op.type === "depart") {
      this.depart = { ...op.valeurs, auteur: op.auteur || this.depart?.auteur };
    }
  }

  async charger() {
    try {
      const d = await http("GET", `/api/clients/${this.clientId}/compta`);
      this.elements = {};
      for (const e of d.elements) this.elements[e.id] = e;
      this.depart = d.depart;
      // Ce qui n'est pas encore parti reste visible par-dessus l'état du serveur.
      for (const op of this.file) this.appliquerLocal(op);
      this.horsLigne = false;
    } catch (e) {
      if (!e.status) this.horsLigne = true;
    }
    this.charge = true;
    this.changer();
    this.envoyer();
  }

  ajouterOp(op) {
    this.appliquerLocal(op);
    const dernier = this.file[this.file.length - 1];
    const libre = dernier && !(this.envoiEnCours && this.file.length === 1);
    if (libre && op.type !== "suppr" && dernier.type === op.type && dernier.id === op.id) dernier.valeurs = op.valeurs;
    else this.file.push(op);
    this.erreur = "";
    this.changer();
    clearTimeout(this.minuteur);
    this.minuteur = setTimeout(() => this.envoyer(), DELAI_ENVOI_MS);
  }

  async envoyer() {
    if (this.envoiEnCours || this.file.length === 0) return;
    this.envoiEnCours = true;
    clearTimeout(this.relance);
    try {
      while (this.file.length) {
        const op = this.file[0];
        const base = `/api/clients/${this.clientId}/compta`;
        try {
          if (op.type === "put") {
            const r = await http("PUT", `${base}/${op.coll}/${op.id}`, { valeurs: op.valeurs });
            const enAttente = this.file.slice(1).some((x) => x.id === op.id);
            if (!enAttente && this.elements[op.id]) this.elements = { ...this.elements, [op.id]: r };
          } else if (op.type === "suppr") {
            await http("DELETE", `${base}/${op.coll}/${op.id}`);
          } else if (op.type === "depart") {
            const r = await http("PUT", `${base}/depart`, { valeurs: op.valeurs });
            if (!this.file.slice(1).some((x) => x.type === "depart")) this.depart = r;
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
            this.erreur = "Votre session a expiré. Reconnectez-vous : vos saisies sont gardées sur cet appareil.";
            this.changer();
            return;
          }
          // Refusé par le serveur : on retire la saisie, on prévient, et on recharge l'état du serveur.
          this.file.shift();
          this.erreur = `Une saisie n'a pas pu être enregistrée : ${e.message}`;
          this.changer();
          if (!this.file.length) this.charger();
        }
      }
    } finally {
      this.envoiEnCours = false;
    }
  }

  enregistrer(coll, valeurs, id = nouvelId(), auteur) {
    this.ajouterOp({ type: "put", coll, id, valeurs, auteur });
    return id;
  }
  supprimer(coll, id) {
    this.file = this.file.filter((x, i) => !(x.id === id && x.type === "put" && !(i === 0 && this.envoiEnCours)));
    this.ajouterOp({ type: "suppr", coll, id });
  }
  enregistrerDepart(valeurs, auteur) {
    this.ajouterOp({ type: "depart", id: "depart", valeurs, auteur });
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
    m = new MagasinCompta(clientId);
    magasins.set(clientId, m);
  }
  return m;
}

const VIDE = { charge: false, depart: null, mouvements: [], engagements: [], opportunites: [], charges: [], epargnes: [], statut: "enregistre", erreur: "" };
const rien = () => () => {};

/** La comptabilité d'un client. `auteur` = « client » ou « coach » (affichage immédiat avant réponse du serveur). */
export function useCompta(clientId, auteur) {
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
    enregistrer: (coll, valeurs, id) => m?.enregistrer(coll, valeurs, id, auteur),
    supprimer: (coll, id) => m?.supprimer(coll, id),
    enregistrerDepart: (valeurs) => m?.enregistrerDepart(valeurs, auteur),
    reessayer: () => m?.envoyer(),
  };
}

export async function envoyerComptaEnAttente(delaiMax = 4000) {
  const attente = [...magasins.values()].filter((m) => m.file.length).map((m) => m.envoyer());
  if (!attente.length) return;
  await Promise.race([Promise.all(attente), new Promise((r) => setTimeout(r, delaiMax))]);
}

export function oublierCompta() {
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

export function relancerComptaEnAttente() {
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
