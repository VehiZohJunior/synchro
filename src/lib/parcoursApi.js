import { http } from "./http";

// Contenus
export const fetchFiches = () => http("GET", "/api/pc/fiches");
export const fetchParcoursPublies = () => http("GET", "/api/pc/parcours");

// Client
export const rejoindreCohorte = (code, nom) => http("POST", "/api/pc/rejoindre", { code, nom });
export const fetchMesInscriptions = (clientId) =>
  http("GET", `/api/pc/inscriptions/mine${clientId ? `?client_id=${encodeURIComponent(clientId)}` : ""}`);
export const fetchEtat = (inscriptionId) => http("GET", `/api/pc/inscriptions/${inscriptionId}/etat`);
export const marquerFait = (inscriptionId, activiteId) => http("POST", `/api/pc/inscriptions/${inscriptionId}/activites/${activiteId}/fait`);
export const demarquerFait = (inscriptionId, activiteId) => http("DELETE", `/api/pc/inscriptions/${inscriptionId}/activites/${activiteId}/fait`);
export const fetchJournal = (inscriptionId) => http("GET", `/api/pc/inscriptions/${inscriptionId}/journal`);
export const saveJournal = (inscriptionId, activiteId, contenu) =>
  http("PUT", `/api/pc/inscriptions/${inscriptionId}/journal/${activiteId}`, { contenu });
export const demarrerPassation = (inscriptionId, questionnaireId, refaire = false) =>
  http("POST", `/api/pc/inscriptions/${inscriptionId}/passations`, { questionnaire_id: questionnaireId, refaire });
export const repondre = (passationId, questionId, valeur) =>
  http("PUT", `/api/pc/passations/${passationId}/reponses`, { question_id: questionId, valeur });
export const calculerResultat = (passationId) => http("POST", `/api/pc/passations/${passationId}/calculer`);
export const soumettreNiveau = (inscriptionId, niveauId) =>
  http("POST", `/api/pc/inscriptions/${inscriptionId}/niveaux/${niveauId}/soumettre`);

// Coach
export const fetchCohortes = () => http("GET", "/api/pc/cohortes");
export const createCohorte = (body) => http("POST", "/api/pc/cohortes", body);
export const updateCohorte = (id, body) => http("PATCH", `/api/pc/cohortes/${id}`, body);
export const fetchApercuCohorte = (id) => http("GET", `/api/pc/cohortes/${id}/apercu`);
export const fetchValidations = (statut = "en_attente") => http("GET", `/api/pc/validations?statut=${statut}`);
export const deciderValidation = (id, valider, commentaire) =>
  http("POST", `/api/pc/validations/${id}/decider`, { valider, commentaire });

// Public
export const verifierAttestation = (code) => http("GET", `/api/verifier/${encodeURIComponent(code)}`);
