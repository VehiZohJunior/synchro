import { http } from "./http";

// Console du cabinet : aperçu + contenu des dossiers clients.
export const fetchApercu = () => http("GET", "/api/console/apercu");

export const fetchActions = (clientId) => http("GET", `/api/clients/${clientId}/actions`);
export const addAction = (clientId, action) => http("POST", `/api/clients/${clientId}/actions`, action);
export const updateAction = (id, patch) => http("PATCH", `/api/actions/${id}`, patch);
export const removeAction = (id) => http("DELETE", `/api/actions/${id}`);

export const fetchSeances = (clientId) => http("GET", `/api/clients/${clientId}/seances`);
export const addSeance = (clientId, seance) => http("POST", `/api/clients/${clientId}/seances`, seance);
export const updateSeance = (id, patch) => http("PATCH", `/api/seances/${id}`, patch);
export const removeSeance = (id) => http("DELETE", `/api/seances/${id}`);

export const fetchDiagnostics = (clientId) => http("GET", `/api/clients/${clientId}/diagnostics`);
export const addDiagnostic = (clientId, diag) => http("POST", `/api/clients/${clientId}/diagnostics`, diag);
export const updateDiagnostic = (id, patch) => http("PATCH", `/api/diagnostics/${id}`, patch);
export const removeDiagnostic = (id) => http("DELETE", `/api/diagnostics/${id}`);

export const fetchIndicateurs = (clientId) => http("GET", `/api/clients/${clientId}/indicateurs`);
export const addIndicateur = (clientId, ind) => http("POST", `/api/clients/${clientId}/indicateurs`, ind);
export const updateIndicateur = (id, patch) => http("PATCH", `/api/indicateurs/${id}`, patch);
export const removeIndicateur = (id) => http("DELETE", `/api/indicateurs/${id}`);
export const addMesure = (indicateurId, mesure) => http("POST", `/api/indicateurs/${indicateurId}/mesures`, mesure);
export const removeMesure = (id) => http("DELETE", `/api/mesures/${id}`);
// Noter un chiffre (identifiant choisi par l'appareil ; un seul chiffre par jour, le nouveau remplace l'ancien).
export const noterMesure = (id, mesure) => http("PUT", `/api/mesures/${id}`, mesure);

// Point de la semaine (côté consultant : lecture des points envoyés + réponse).
export const fetchPoints = (clientId) => http("GET", `/api/clients/${clientId}/points`);
export const repondrePoint = (clientId, semaine, reponse) => http("PUT", `/api/clients/${clientId}/points/${semaine}/reponse`, { reponse });
export const fetchPointsSemaine = () => http("GET", "/api/coach/points-semaine");
export const fetchMessagesCoach = () => http("GET", "/api/coach/messages");
