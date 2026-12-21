import { http } from "./http";

// Site public : envoi d'une demande de diagnostic.
export const envoyerDemande = (demande) => http("POST", "/api/demandes", demande);

// Console du cabinet.
export const fetchDemandes = () => http("GET", "/api/demandes");
export const updateDemande = (id, patch) => http("PATCH", `/api/demandes/${id}`, patch);
export const removeDemande = (id) => http("DELETE", `/api/demandes/${id}`);
