import { http } from "./http";

/* ---------------- tasks ---------------- */
export const fetchTasks = (ownerType, ownerId) =>
  http("GET", `/api/tasks?owner_type=${ownerType}&owner_id=${encodeURIComponent(ownerId)}`);
export const addTask = (ownerType, ownerId, titre, priorite = "moyenne") =>
  http("POST", "/api/tasks", { owner_type: ownerType, owner_id: ownerId, titre, priorite });
export const toggleTask = (id, fait) => http("PATCH", `/api/tasks/${id}`, { fait });
export const removeTask = (id) => http("DELETE", `/api/tasks/${id}`);

/* ---------------- habits ---------------- */
export const fetchHabits = (ownerType, ownerId) =>
  http("GET", `/api/habits?owner_type=${ownerType}&owner_id=${encodeURIComponent(ownerId)}`);
export const addHabit = (ownerType, ownerId, nom, couleur) =>
  http("POST", "/api/habits", { owner_type: ownerType, owner_id: ownerId, nom, couleur });
export function setHabitDone(habit, doneToday) {
  const serie = doneToday ? habit.serie + 1 : Math.max(0, habit.serie - 1);
  return http("PATCH", `/api/habits/${habit.id}`, { fait_aujourd_hui: doneToday, serie });
}
export const removeHabit = (id) => http("DELETE", `/api/habits/${id}`);

/* ---------------- clients (côté coach) ---------------- */
// Le coach est identifié par sa session : l'identifiant n'est plus envoyé.
export const fetchClients = () => http("GET", "/api/clients");
// fiche : { nom, email, telephone, focus, profil, entreprise, fonction, secteur, domaines, date_debut, demande_id }
export const addClient = (_coachId, fiche) => http("POST", "/api/clients", fiche);
export const updateClient = (id, patch) => http("PATCH", `/api/clients/${id}`, patch);
// Renvoie { kind: "invite" | "reset", url, expires_in_days } : le lien à transmettre au client.
export const inviteClient = (clientId) => http("POST", `/api/clients/${clientId}/invite`);
// Tour de contrôle : accepter ou refuser un client qui s'est inscrit lui-même.
export const accepterClient = (clientId) => http("POST", `/api/clients/${clientId}/accepter`);
export const supprimerClient = (clientId) => http("DELETE", `/api/clients/${clientId}`);

/* ---------------- clients (côté client connecté) ---------------- */
export const updateOwnClient = (id, patch) => http("PATCH", `/api/clients/${id}`, patch);

/* ---------------- notes ---------------- */
export const fetchClientNote = (clientId) => http("GET", `/api/clients/${clientId}/note`);
export const upsertClientNote = (clientId, noteClient) =>
  http("PUT", `/api/clients/${clientId}/note`, { note_client: noteClient });
export const fetchCoachPrivateNote = (clientId) => http("GET", `/api/clients/${clientId}/private-note`);
export const upsertCoachPrivateNote = (clientId, notePrivee) =>
  http("PUT", `/api/clients/${clientId}/private-note`, { note_privee: notePrivee });

/* ---------------- focus sessions ---------------- */
export const logFocusSession = (_coachId, dureeMinutes) => http("POST", "/api/focus", { duree_minutes: dureeMinutes });
export const fetchTodaySessionCount = async () => (await http("GET", "/api/focus/today")).count;
