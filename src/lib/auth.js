import { http } from "./http";

// Petit système d'abonnement : quand la connexion change (connexion,
// déconnexion, activation), useSession relit l'état depuis le serveur.
const listeners = new Set();
export function onAuthChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
const notify = () => listeners.forEach((fn) => fn());

export const getMe = () => http("GET", "/api/auth/me");

export async function login(email, password) {
  const data = await http("POST", "/api/auth/login", { email, password });
  notify();
  return data;
}

export async function signupCoach({ email, password, nom, code }) {
  const data = await http("POST", "/api/auth/signup-coach", { email, password, nom, code });
  notify();
  return data;
}

export async function logout() {
  await http("POST", "/api/auth/logout");
  notify();
}

export const getInvitation = (token) => http("GET", `/api/auth/invitation?token=${encodeURIComponent(token)}`);

export async function activateAccount({ token, password, consent }) {
  const data = await http("POST", "/api/auth/activate", { token, password, consent });
  notify();
  return data;
}

export const changePassword = (current_password, new_password) =>
  http("POST", "/api/auth/change-password", { current_password, new_password });
