// Conversation client ↔ consultant : le message s'affiche tout de suite, reste sur l'appareil
// et part au serveur dès que possible (même mécanique que les fiches et la comptabilité).
// Pendant que la conversation est ouverte, elle est rafraîchie régulièrement pour voir les réponses.
// La copie locale est effacée à la déconnexion (voir lib/auth.js).
import { useEffect, useSyncExternalStore } from "react";
import { http } from "./http";
import { nouvelId } from "./fichesStore";
import { nonLus } from "../../shared/messages.js";

const PREFIXE = "synchro-messages-";
const RELANCE_MS = 15000;
const RAFRAICHIR_MS = 30000;
const magasins = new Map();

function lireLocal(clientId) {
  try {
    const v = JSON.parse(localStorage.getItem(PREFIXE + clientId) || "null");
    if (v && typeof v === "object") return { messages: Array.isArray(v.messages) ? v.messages : [], lu: v.lu || { client: "", coach: "" }, file: Array.isArray(v.file) ? v.file : [] };
  } catch {
    /* copie locale illisible : on repart du serveur */
  }
  return { messages: [], lu: { client: "", coach: "" }, file: [] };
}

class MagasinMessages {
  constructor(clientId) {
    this.clientId = clientId;
    const l = lireLocal(clientId);
    this.messages = l.messages;
    this.lu = l.lu;
    this.file = l.file;
    this.charge = false;
    this.envoiEnCours = false;
    this.horsLigne = false;
    this.erreur = "";
    this.ecouteurs = new Set();
    this.instantane = this.calculer();
    this.surOnline = () => {
      this.envoyer();
      this.charger();
    };
    if (typeof window !== "undefined") window.addEventListener("online", this.surOnline);
  }

  calculer() {
    const enAttente = new Set(this.file.filter((o) => o.type === "put").map((o) => o.id));
    return {
      charge: this.charge,
      messages: this.messages.map((x) => (enAttente.has(x.id) ? { ...x, enAttente: true } : x)),
      lu: this.lu,
      statut: this.erreur ? "erreur" : this.file.length === 0 ? "enregistre" : this.horsLigne ? "hors-ligne" : "envoi",
      erreur: this.erreur,
    };
  }

  changer() {
    try {
      localStorage.setItem(PREFIXE + this.clientId, JSON.stringify({ messages: this.messages, lu: this.lu, file: this.file }));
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
      if (!this.messages.some((x) => x.id === op.id)) this.messages = [...this.messages, { id: op.id, auteur: op.auteur, texte: op.texte, supprime: false, created_at: "", local_le: op.local_le }];
    } else if (op.type === "suppr") {
      this.messages = this.messages.map((x) => (x.id === op.id ? { ...x, texte: "", supprime: true } : x));
    }
  }

  async charger() {
    if (this.chargement) return;
    this.chargement = true;
    try {
      const d = await http("GET", `/api/clients/${this.clientId}/messages`);
      this.messages = d.messages;
      // On garde le « lu » local s'il est plus récent (marqué sans réseau).
      this.lu = { client: d.lu.client > (this.lu.client || "") ? d.lu.client : this.lu.client, coach: d.lu.coach > (this.lu.coach || "") ? d.lu.coach : this.lu.coach };
      for (const op of this.file) this.appliquerLocal(op);
      this.horsLigne = false;
      if (this.erreur.startsWith("Impossible de charger")) this.erreur = "";
    } catch (e) {
      if (!e.status) this.horsLigne = true;
      else if (e.status !== 401) this.erreur = `Impossible de charger les messages : ${e.message}`;
    } finally {
      this.chargement = false;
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
        const base = `/api/clients/${this.clientId}/messages`;
        try {
          if (op.type === "put") {
            const r = await http("PUT", `${base}/${op.id}`, { texte: op.texte });
            this.messages = this.messages.map((x) => (x.id === op.id ? (x.supprime ? { ...r, texte: "", supprime: true } : r) : x));
            if (r.created_at > (this.lu[op.auteur] || "")) this.lu = { ...this.lu, [op.auteur]: r.created_at };
          } else if (op.type === "suppr") {
            await http("DELETE", `${base}/${op.id}`);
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
            this.erreur = "Votre session a expiré. Reconnectez-vous : vos messages sont gardés sur cet appareil.";
            this.changer();
            return;
          }
          // Refusé par le serveur : on retire l'envoi, on prévient, et on recharge l'état du serveur.
          this.file.shift();
          this.erreur = `Un message n'a pas pu être envoyé : ${e.message}`;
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

  ecrire(texte, auteur) {
    const id = nouvelId();
    this.ajouterOp({ type: "put", id, texte, auteur, local_le: new Date().toISOString() });
    return id;
  }
  supprimer(id) {
    // Un message pas encore parti est simplement retiré.
    const i = this.file.findIndex((x) => x.id === id && x.type === "put");
    if (i > 0 || (i === 0 && !this.envoiEnCours)) {
      this.file.splice(i, 1);
      this.messages = this.messages.filter((x) => x.id !== id);
      this.changer();
      return;
    }
    this.ajouterOp({ type: "suppr", id });
  }
  async marquerLu(lecteur) {
    const derniers = nonLus(this.messages, this.lu, lecteur);
    if (!derniers.length) return;
    this.lu = { ...this.lu, [lecteur]: new Date().toISOString() };
    this.changer();
    try {
      const r = await http("PUT", `/api/clients/${this.clientId}/messages/lu`);
      this.lu = { ...this.lu, [lecteur]: r.lu_jusqua };
      this.changer();
      // Les compteurs de la barre (consultant) se mettent à jour.
      window.dispatchEvent(new Event("synchro-messages-lus"));
    } catch {
      /* sans réseau : le serveur l'apprendra à la prochaine lecture */
    }
  }

  fermer() {
    clearTimeout(this.relance);
    if (typeof window !== "undefined") window.removeEventListener("online", this.surOnline);
  }
}

function magasin(clientId) {
  let m = magasins.get(clientId);
  if (!m) {
    m = new MagasinMessages(clientId);
    magasins.set(clientId, m);
  }
  return m;
}

const VIDE = { charge: false, messages: [], lu: { client: "", coach: "" }, statut: "enregistre", erreur: "" };
const rien = () => () => {};

/**
 * La conversation d'un client. `moi` = « client » ou « coach ».
 * `actif` : la conversation est à l'écran → rafraîchie toutes les 30 secondes et au retour sur l'onglet.
 */
export function useMessages(clientId, moi, { actif = false } = {}) {
  const m = clientId ? magasin(clientId) : null;
  const etat = useSyncExternalStore(m ? m.abonner : rien, m ? m.lire : () => VIDE);
  useEffect(() => {
    if (m) m.charger();
  }, [m]);
  useEffect(() => {
    if (!m || !actif) return;
    const t = setInterval(() => document.visibilityState === "visible" && m.charger(), RAFRAICHIR_MS);
    const surRetour = () => document.visibilityState === "visible" && m.charger();
    document.addEventListener("visibilitychange", surRetour);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", surRetour);
    };
  }, [m, actif]);
  return {
    ...etat,
    nonLus: nonLus(etat.messages, etat.lu, moi),
    ecrire: (texte) => m?.ecrire(texte, moi),
    supprimer: (id) => m?.supprimer(id),
    marquerLu: () => m?.marquerLu(moi),
    recharger: () => m?.charger(),
    reessayer: () => m?.envoyer(),
  };
}

export async function envoyerMessagesEnAttente(delaiMax = 4000) {
  const attente = [...magasins.values()].filter((m) => m.file.length).map((m) => m.envoyer());
  if (!attente.length) return;
  await Promise.race([Promise.all(attente), new Promise((r) => setTimeout(r, delaiMax))]);
}

export function oublierMessages() {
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

export function relancerMessagesEnAttente() {
  try {
    for (const k of Object.keys(localStorage)) {
      if (!k.startsWith(PREFIXE)) continue;
      const clientId = k.slice(PREFIXE.length);
      if (!lireLocal(clientId).file.length) continue;
      magasin(clientId).charger();
    }
  } catch {
    /* stockage indisponible */
  }
}
