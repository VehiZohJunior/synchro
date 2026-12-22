// Point de la semaine : brouillon enregistré pendant la saisie, sur l'appareil puis sur le serveur.
// Sans réseau, le brouillon (et la demande d'envoi) attendent et repartent seuls au retour de la connexion.
// La copie locale est effacée à la déconnexion (voir lib/auth.js).
import { useEffect, useSyncExternalStore } from "react";
import { http } from "./http";

const PREFIXE = "synchro-point-";
const DELAI_MS = 700;
const RELANCE_MS = 15000;
const magasins = new Map();

const VIDE_BROUILLON = { meteo: "", actions: [], reussite: "", blocage: "", priorites: ["", "", ""], question: "" };

function depuisPoint(p) {
  if (!p) return { ...VIDE_BROUILLON, priorites: ["", "", ""] };
  const pr = [...(p.priorites || [])];
  while (pr.length < 3) pr.push("");
  return { meteo: p.meteo || "", actions: (p.actions || []).map((a) => ({ action_id: a.action_id, statut: a.statut, pourquoi: a.pourquoi || "" })), reussite: p.reussite || "", blocage: p.blocage || "", priorites: pr.slice(0, 3), question: p.question || "" };
}

class MagasinPoint {
  constructor(clientId) {
    this.clientId = clientId;
    let local = null;
    try {
      local = JSON.parse(localStorage.getItem(PREFIXE + clientId) || "null");
    } catch {
      local = null;
    }
    this.semaine = null; // { lundi, ouvert, … } donné par le serveur
    this.points = [];
    this.brouillon = local?.brouillon || null;
    this.lundiBrouillon = local?.lundi || null;
    this.sale = !!local?.sale; // modifications pas encore parties
    this.aEnvoyer = !!local?.aEnvoyer; // l'envoi a été demandé sans réseau
    this.charge = false;
    this.horsLigne = false;
    this.erreur = "";
    this.enCours = false;
    this.version = 0;
    this.ecouteurs = new Set();
    this.instantane = this.calculer();
    this.surOnline = () => this.pousser();
    if (typeof window !== "undefined") window.addEventListener("online", this.surOnline);
  }

  calculer() {
    const pointCourant = this.semaine ? this.points.find((p) => p.semaine === this.semaine.lundi) : null;
    return {
      charge: this.charge,
      semaine: this.semaine,
      points: this.points,
      pointCourant,
      brouillon: this.brouillon,
      statut: this.erreur ? "erreur" : !this.sale && !this.aEnvoyer ? "enregistre" : this.horsLigne ? "hors-ligne" : "envoi",
      aEnvoyer: this.aEnvoyer,
      erreur: this.erreur,
    };
  }

  changer() {
    try {
      if (this.brouillon) localStorage.setItem(PREFIXE + this.clientId, JSON.stringify({ lundi: this.lundiBrouillon, brouillon: this.brouillon, sale: this.sale, aEnvoyer: this.aEnvoyer }));
    } catch {
      /* stockage indisponible */
    }
    this.instantane = this.calculer();
    this.ecouteurs.forEach((f) => f());
  }

  abonner = (f) => {
    this.ecouteurs.add(f);
    return () => this.ecouteurs.delete(f);
  };
  lire = () => this.instantane;

  async charger() {
    try {
      const d = await http("GET", `/api/clients/${this.clientId}/points`);
      this.semaine = d.semaine;
      this.points = d.points;
      this.horsLigne = false;
      const serveur = d.points.find((p) => p.semaine === d.semaine.lundi);
      // Un brouillon local d'une semaine passée ne sert plus.
      if (this.lundiBrouillon !== d.semaine.lundi) {
        this.sale = false;
        this.aEnvoyer = false;
        this.brouillon = null;
      }
      if (!this.brouillon || !this.sale) {
        this.brouillon = depuisPoint(serveur);
        this.lundiBrouillon = d.semaine.lundi;
      }
    } catch (e) {
      if (!e.status) this.horsLigne = true;
    }
    this.charge = true;
    this.changer();
    if (this.sale || this.aEnvoyer) this.pousser();
  }

  modifier(maj) {
    if (!this.brouillon) return;
    this.brouillon = { ...this.brouillon, ...maj };
    this.sale = true;
    this.erreur = "";
    this.version++;
    this.changer();
    clearTimeout(this.minuteur);
    this.minuteur = setTimeout(() => this.pousser(), DELAI_MS);
  }

  envoyer() {
    this.aEnvoyer = true;
    this.erreur = "";
    this.changer();
    clearTimeout(this.minuteur);
    return this.pousser();
  }

  async pousser() {
    if (this.enCours || !this.brouillon || !this.lundiBrouillon || (!this.sale && !this.aEnvoyer)) return;
    if (this.semaine && !this.semaine.ouvert) return;
    this.enCours = true;
    clearTimeout(this.relance);
    const version = this.version;
    const envoi = this.aEnvoyer;
    try {
      const b = this.brouillon;
      const r = await http("PUT", `/api/clients/${this.clientId}/points/${this.lundiBrouillon}`, {
        meteo: b.meteo,
        actions: b.actions,
        reussite: b.reussite,
        blocage: b.blocage,
        priorites: b.priorites.filter((p) => p.trim()),
        question: b.question,
        envoyer: envoi,
      });
      this.points = [r, ...this.points.filter((p) => p.semaine !== r.semaine)].sort((x, y) => (x.semaine < y.semaine ? 1 : -1));
      if (this.version === version) this.sale = false;
      if (envoi) this.aEnvoyer = false;
      this.horsLigne = false;
      this.changer();
    } catch (e) {
      if (!e.status) {
        this.horsLigne = true;
        this.changer();
        this.relance = setTimeout(() => this.pousser(), RELANCE_MS);
      } else {
        // Refus du serveur (point fermé, météo manquante…) : on garde le brouillon et on explique.
        this.erreur = e.message;
        if (envoi) this.aEnvoyer = false;
        if (e.status === 400 && /fermé|s'ouvre/.test(e.message)) this.sale = false;
        this.changer();
      }
    } finally {
      this.enCours = false;
    }
    if (this.sale && !this.horsLigne && !this.erreur) this.pousser();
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
    m = new MagasinPoint(clientId);
    magasins.set(clientId, m);
  }
  return m;
}

const VIDE = { charge: false, semaine: null, points: [], pointCourant: null, brouillon: null, statut: "enregistre", aEnvoyer: false, erreur: "" };
const rien = () => () => {};

/** Point de la semaine d'un client (état + actions). */
export function usePoint(clientId) {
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
    modifier: (maj) => m?.modifier(maj),
    envoyer: () => m?.envoyer(),
    reessayer: () => m?.pousser(),
    recharger: () => m?.charger(),
  };
}

/** À l'ouverture de l'espace : renvoie un point resté en attente sur l'appareil. */
export function relancerPointEnAttente() {
  try {
    for (const k of Object.keys(localStorage)) {
      if (!k.startsWith(PREFIXE)) continue;
      const v = JSON.parse(localStorage.getItem(k) || "null");
      if (!v?.sale && !v?.aEnvoyer) continue;
      const m = magasin(k.slice(PREFIXE.length));
      if (!m.charge && !m.chargement) {
        m.chargement = true;
        m.charger().finally(() => {
          m.chargement = false;
        });
      }
    }
  } catch {
    /* stockage indisponible */
  }
}

/** Avant la déconnexion : tente d'envoyer ce qui attend encore. */
export async function envoyerPointEnAttente(delaiMax = 4000) {
  const attente = [...magasins.values()].filter((m) => m.sale || m.aEnvoyer).map((m) => m.pousser());
  if (!attente.length) return;
  await Promise.race([Promise.all(attente), new Promise((r) => setTimeout(r, delaiMax))]);
}

/** Efface les copies locales du point (déconnexion). */
export function oublierPoint() {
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
