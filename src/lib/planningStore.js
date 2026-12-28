// Mon agenda côté client : l'activité notée s'affiche tout de suite, reste sur l'appareil
// et part au serveur dès que possible (même mécanique que les repères, les fiches et la comptabilité).
// La copie locale est effacée à la déconnexion (voir lib/auth.js).
import { useEffect, useSyncExternalStore } from "react";
import { http } from "./http";
import { nouvelId } from "./fichesStore";
import { occurrencesSerie, aujourdhuiIso } from "../../shared/planning.js";

const PREFIXE = "synchro-agenda-";
const RELANCE_MS = 15000;
const magasins = new Map();

// auteur : utilisé seulement pour l'affichage immédiat côté appareil ; le serveur impose sa propre valeur.
const CHAMPS = ["titre", "date", "heure", "note", "rappel_jours_avant", "statut", "serie_id", "auteur"];

function lireLocal(clientId) {
  try {
    const v = JSON.parse(localStorage.getItem(PREFIXE + clientId) || "null");
    if (v && typeof v === "object") return { activites: Array.isArray(v.activites) ? v.activites : [], file: Array.isArray(v.file) ? v.file : [] };
  } catch {
    /* copie locale illisible : on repart du serveur */
  }
  return { activites: [], file: [] };
}

const trier = (liste) => [...liste].sort((a, b) => a.date.localeCompare(b.date) || (a.heure || "").localeCompare(b.heure || "") || (a.created_at || "").localeCompare(b.created_at || ""));

class MagasinAgenda {
  constructor(clientId) {
    this.clientId = clientId;
    const l = lireLocal(clientId);
    this.activites = l.activites;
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
      activites: this.activites,
      statut: this.erreur ? "erreur" : this.file.length === 0 ? "enregistre" : this.horsLigne ? "hors-ligne" : "envoi",
      erreur: this.erreur,
    };
  }

  changer() {
    try {
      localStorage.setItem(PREFIXE + this.clientId, JSON.stringify({ activites: this.activites, file: this.file }));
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
      const avant = this.activites.find((x) => x.id === op.id);
      const v = op.valeurs;
      const activite = {
        ...(avant || { created_at: t, auteur: "client", client_id: this.clientId }),
        id: op.id,
        ...v,
        fait_le: v.statut === "fait" ? avant?.fait_le || t : null,
        updated_at: t,
      };
      this.activites = trier([...this.activites.filter((x) => x.id !== op.id), activite]);
    } else if (op.type === "suppr") {
      this.activites = this.activites.filter((x) => x.id !== op.id);
    }
  }

  async charger() {
    try {
      this.activites = trier(await http("GET", `/api/clients/${this.clientId}/activites`));
      // Ce qui n'est pas encore parti reste visible par-dessus l'état du serveur.
      for (const op of this.file) this.appliquerLocal(op);
      this.horsLigne = false;
    } catch (e) {
      if (!e.status) this.horsLigne = true;
      else if (e.status !== 401) this.erreur = e.message || "Impossible de charger votre agenda.";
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
            const r = await http("PUT", `/api/clients/${this.clientId}/activites/${op.id}`, op.valeurs);
            // Si une autre modification de la même activité attend encore, on garde l'état local.
            const enAttente = this.file.slice(1).some((x) => x.id === op.id);
            if (!enAttente) this.activites = trier(this.activites.map((x) => (x.id === op.id ? r : x)));
          } else if (op.type === "suppr") {
            await http("DELETE", `/api/clients/${this.clientId}/activites/${op.id}`);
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
            this.erreur = "Votre session a expiré. Reconnectez-vous : votre agenda est gardé sur cet appareil.";
            this.changer();
            return;
          }
          // Refusé par le serveur : on retire la saisie, on prévient, et on recharge l'état du serveur.
          this.file.shift();
          this.erreur = `Une activité n'a pas pu être enregistrée : ${e.message}`;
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

  // Activité récurrente : crée à l'avance une vraie activité par occurrence (toutes reliées par le même serie_id).
  // Renvoie le nombre d'occurrences créées (0 si les paramètres ne donnent aucune date).
  noterSerie(base, frequence, fin) {
    const dates = occurrencesSerie(base.date, frequence, fin);
    if (!dates.length) return 0;
    const serieId = nouvelId();
    for (const date of dates) this.noter({ ...base, date, serie_id: serieId });
    return dates.length;
  }

  basculerFait(activite) {
    const statut = activite.statut === "fait" ? "a_faire" : "fait";
    this.noter({ titre: activite.titre, date: activite.date, heure: activite.heure, note: activite.note, rappel_jours_avant: activite.rappel_jours_avant, statut, serie_id: activite.serie_id ?? null }, activite.id);
  }

  // Supprime d'un coup les occurrences futures encore à faire d'une série (on garde le passé et le fait).
  supprimerSerie(serieId) {
    const jour = aujourdhuiIso();
    const aSupprimer = this.activites.filter((a) => a.serie_id === serieId && a.statut !== "fait" && a.date >= jour);
    for (const a of aSupprimer) this.supprimer(a.id);
    return aSupprimer.length;
  }

  supprimer(id) {
    // Une activité pas encore partie est simplement retirée de la file.
    const pasPartie = this.file.some((x, i) => x.id === id && x.type === "put" && !(i === 0 && this.envoiEnCours));
    this.file = this.file.filter((x, i) => !(x.id === id && x.type === "put" && !(i === 0 && this.envoiEnCours)));
    if (pasPartie && !this.file.some((x) => x.id === id)) {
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
    m = new MagasinAgenda(clientId);
    magasins.set(clientId, m);
  }
  return m;
}

const VIDE = { charge: false, activites: [], statut: "enregistre", erreur: "" };
const rien = () => () => {};

/** L'agenda d'un client, avec ses activités (y compris celles pas encore envoyées). */
export function usePlanning(clientId) {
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
    noterSerie: (base, frequence, fin) => m?.noterSerie(base, frequence, fin),
    basculerFait: (activite) => m?.basculerFait(activite),
    supprimer: (id) => m?.supprimer(id),
    supprimerSerie: (serieId) => m?.supprimerSerie(serieId),
    reessayer: () => m?.envoyer(),
  };
}

export async function envoyerPlanningEnAttente(delaiMax = 4000) {
  const attente = [...magasins.values()].filter((m) => m.file.length).map((m) => m.envoyer());
  if (!attente.length) return;
  await Promise.race([Promise.all(attente), new Promise((r) => setTimeout(r, delaiMax))]);
}

export function oublierPlanning() {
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

export function relancerPlanningEnAttente() {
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
