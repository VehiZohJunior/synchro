import { http } from "./http";

// Tour de contrôle : résultats de tous les clients (espace admin) et console dev.
export const fetchResultatsClients = () => http("GET", "/api/console/resultats");

export const fetchEtatSysteme = () => http("GET", "/api/dev/etat");
export const fetchComptesClients = () => http("GET", "/api/dev/clients");
export const modifierCompte = (id, patch) => http("PATCH", `/api/dev/clients/${id}`, patch);
export const supprimerCompte = (id, confirmation) => http("DELETE", `/api/dev/clients/${id}`, { confirmation });
export const mettreEnVeille = (id, motif) => http("POST", `/api/dev/clients/${id}/veille`, { motif });
export const sortirDeVeille = (id) => http("POST", `/api/dev/clients/${id}/reveil`);
export const deconnecterPartout = (id) => http("POST", `/api/dev/clients/${id}/deconnecter`);
export const debloquerConnexion = (id) => http("POST", `/api/dev/clients/${id}/debloquer`);
export const reparerDossier = (id) => http("POST", `/api/dev/clients/${id}/reparer`);
