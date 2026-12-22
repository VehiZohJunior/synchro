import { http } from "./http";

// Modules d'accompagnement lancés pour un client (le contenu est dans shared/modules.js).
export const fetchModulesClient = (clientId) => http("GET", `/api/clients/${clientId}/modules`);
export const lancerModule = (clientId, module, lance_le) => http("POST", `/api/clients/${clientId}/modules`, { module, lance_le });
export const changerStatutModule = (id, statut) => http("PATCH", `/api/modules-client/${id}`, { statut });
export const retirerModule = (id) => http("DELETE", `/api/modules-client/${id}`);
export const enregistrerQuestionnaire = (id, data) => http("POST", `/api/modules-client/${id}/questionnaire`, data);
export const commencerRepere = (id, repere, valeur_depart, valeur_cible) => http("POST", `/api/modules-client/${id}/reperes`, { repere, valeur_depart, ...(valeur_cible !== undefined ? { valeur_cible } : {}) });
