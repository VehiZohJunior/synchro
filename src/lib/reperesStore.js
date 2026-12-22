// Repères chiffrés côté client : le chiffre noté s'affiche tout de suite, reste sur l'appareil
// et part au serveur dès que possible (même mécanique que les fiches et la comptabilité).
// La copie locale est effacée à la déconnexion (voir lib/auth.js).
import { useEffect, useSyncExternalStore } from "react";
import { http } from "./http";
import { nouvelId } from "./fichesStore";

const PREFIXE = "synchro-reperes-";
const RELANCE_MS = 15000;
const magasins = new Map();

function lireLocal(clientId) {
  try {
    const v = JSON.parse(localStorage.getItem(PREFIXE + clientId) || "null");
    if (v && typeof v === "object") return { indicateurs: Array.isArray(v.indicateurs) ? v.indicateurs : [], file: Array.isArray(v.file) ? v.file : [] };
  } catch {
    /* copie locale illisible : on repart du serveur */
  }
  return { indicateurs: [], file: [] };
}

const trier = (mesures) => [...mesures].sort((a, b) => a.date.localeCompare(b.date) || (a.created_at || "").localeCompare(b.created_at || ""));

class MagasinReperes {
  constructor(clientId) {
    this.clientId = clientId;
    const l = lireLocal(clientId);
    this.indicateurs = l.indicateurs;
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
      indicateurs: this.indicateurs,
      statut: this.erreur ? "erreur" : this.file.length === 0 ? "enregistre" : this.horsLigne ? "hors-ligne" : "envoi",
      erreur: this.erreur,
    };
  }

  changer() {
    try {
      localStorage.setItem(PREFIXE + this.clientId, JSON.stringify({ indicateurs: this.indicateurs, file: this.file }));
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

  modifierMesures(indicateurId, f) {
    this.indicateurs = this.indicateurs.map((i) => (i.id === indicateurId ? { ...i, mesures: trier(f(i.mesures)) } : i));
  }

  appliquerLocal(op) {
    if (op.type === "put") {
      const t = new Date().toISOString();
      this.modifierMesures(op.indicateur_id, (ms) => {
        const avant = ms.find((x) => x.id === op.id);
        // Un seul chiffre par jour : le nouveau remplace celui que le client avait noté ce jour-là.
        const reste = ms.filter((x) => x.id !== op.id && !(x.date === op.valeurs.date && x.auteur === "client"));
        return [...reste, { ...(avant || { created_at: t, auteur: "client" }), id: op.id, indicateur_id: op.indicateur_id, ...op.valeurs }];
      });
    } else if (op.type === "suppr") {
      this.modifierMesures(op.indicateur_id, (ms) => ms.filter((x) => x.id !== op.id));
    }
  }

  async charger() {
    try {
      this.indicateurs = await http("GET", `/api/clients/${this.clientId}/indicateurs`);
      // Ce qui n'est pas encore parti reste visible par-dessus l'état du serveur.
      for (const op of this.file) this.appliquerLocal(op);
      this.horsLigne = false;
    } catch (e) {
      if (!e.status) this.horsLigne = true;
      else if (e.status !== 401) this.erreur = e.message || "Impossible de charger vos repères.";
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
            const r = await http("PUT", `/api/mesures/${op.id}`, { indicateur_id: op.indicateur_id, ...op.valeurs });
            const enAttente = this.file.slice(1).some((x) => x.id === op.id);
            this.modifierMesures(op.indicateur_id, (ms) => {
              const sansRemplaces = ms.filter((x) => !r.remplaces.includes(x.id));
              return enAttente ? sansRemplaces : sansRemplaces.map((x) => (x.id === op.id ? r.mesure : x));
            });
          } else if (op.type === "suppr") {
            await http("DELETE", `/api/mesures/${op.id}`);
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
            this.erreur = "Votre session a expiré. Reconnectez-vous : vos chiffres sont gardés sur cet appareil.";
            this.changer();
            return;
          }
          // Refusé par le serveur : on retire la saisie, on prévient, et on recharge l'état du serveur.
          this.file.shift();
          this.erreur = `Un chiffre n'a pas pu être enregistré : ${e.message}`;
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

  noter(indicateurId, valeurs, id = nouvelId()) {
    this.ajouterOp({ type: "put", id, indicateur_id: indicateurId, valeurs });
    return id;
  }
  supprimer(indicateurId, id) {
    // Une saisie pas encore partie est simplement retirée de la file.
    const pasPartie = this.file.some((x, i) => x.id === id && x.type === "put" && !(i === 0 && this.envoiEnCours));
    this.file = this.file.filter((x, i) => !(x.id === id && x.type === "put" && !(i === 0 && this.envoiEnCours)));
    if (pasPartie && !this.file.some((x) => x.id === id)) {
      this.appliquerLocal({ type: "suppr", id, indicateur_id: indicateurId });
      this.changer();
      return;
    }
    this.ajouterOp({ type: "suppr", id, indicateur_id: indicateurId });
  }

  fermer() {
    clearTimeout(this.relance);
    if (typeof window !== "undefined") window.removeEventListener("online", this.surOnline);
  }
}

function magasin(clientId) {
  let m = magasins.get(clientId);
  if (!m) {
    m = new MagasinReperes(clientId);
    magasins.set(clientId, m);
  }
  return m;
}

const VIDE = { charge: false, indicateurs: [], statut: "enregistre", erreur: "" };
const rien = () => () => {};

/** Les repères chiffrés d'un client, avec ses chiffres (y compris ceux pas encore envoyés).
 *  À appeler une seule fois par écran (MON ESPACE PERSO), puis passer le résultat aux sections. */
export function useReperes(clientId) {
  const m = clientId ? magasin(clientId) : null;
  const etat = useSyncExternalStore(m ? m.abonner : rien, m ? m.lire : () => VIDE);
  // Rechargé à chaque ouverture de l'espace : les repères créés entre-temps par le consultant apparaissent.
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
    noter: (indicateurId, valeurs, id) => m?.noter(indicateurId, valeurs, id),
    supprimer: (indicateurId, id) => m?.supprimer(indicateurId, id),
    reessayer: () => m?.envoyer(),
  };
}

export async function envoyerReperesEnAttente(delaiMax = 4000) {
  const attente = [...magasins.values()].filter((m) => m.file.length).map((m) => m.envoyer());
  if (!attente.length) return;
  await Promise.race([Promise.all(attente), new Promise((r) => setTimeout(r, delaiMax))]);
}

export function oublierReperes() {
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

export function relancerReperesEnAttente() {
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
