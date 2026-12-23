// Ouverture de MON ESPACE PERSO sans réseau (appli Android, écran d'accueil du téléphone) :
// le profil du client et ses dernières informations restent sur l'appareil, et s'effacent à la déconnexion.
const PROFIL = "synchro-profil-client";
const PREFIXE_ESPACE = "synchro-espace-";

const lire = (cle) => {
  try {
    return JSON.parse(localStorage.getItem(cle) || "null");
  } catch {
    return null;
  }
};
const ecrire = (cle, v) => {
  try {
    localStorage.setItem(cle, JSON.stringify(v));
  } catch {
    /* stockage plein ou interdit : on continue sans copie */
  }
};

export const garderProfilClient = (profile) => ecrire(PROFIL, profile);
export const profilClientGarde = () => lire(PROFIL);

export const garderEspace = (clientId, donnees) => ecrire(PREFIXE_ESPACE + clientId, { ...donnees, garde_le: new Date().toISOString() });
export const espaceGarde = (clientId) => lire(PREFIXE_ESPACE + clientId);

export function oublierHorsLigne() {
  try {
    localStorage.removeItem(PROFIL);
    Object.keys(localStorage)
      .filter((k) => k.startsWith(PREFIXE_ESPACE))
      .forEach((k) => localStorage.removeItem(k));
  } catch {
    /* stockage indisponible */
  }
}
