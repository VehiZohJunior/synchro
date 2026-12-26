import { http } from "./http";
import { envoyerFichesEnAttente, oublierFiches } from "./fichesStore";
import { envoyerPointEnAttente, oublierPoint } from "./pointStore";
import { envoyerComptaEnAttente, oublierCompta } from "./comptaStore";
import { envoyerReperesEnAttente, oublierReperes } from "./reperesStore";
import { envoyerMessagesEnAttente, oublierMessages } from "./messagesStore";
import { envoyerPlanningEnAttente, oublierPlanning } from "./planningStore";
import { envoyerDiagnosticsEnAttente, oublierDiagnostics } from "./diagnosticStore";
import { oublierHorsLigne } from "./horsLigne";

// Petit système d'abonnement : quand la connexion change (connexion,
// déconnexion, activation), useSession relit l'état depuis le serveur.
const listeners = new Set();
export function onAuthChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
const notify = () => listeners.forEach((fn) => fn());

export const getMe = () => http("GET", "/api/auth/me");

// espace : "client" (MON ESPACE PERSO) ou "tour" (tour de contrôle). Le serveur refuse un compte
// qui n'appartient pas à l'espace demandé, avec le même message qu'un mauvais mot de passe.
export async function login(email, password, espace) {
  const data = await http("POST", "/api/auth/login", { email, password, espace });
  notify();
  return data;
}

export async function signupCoach({ email, password, nom, code }) {
  const data = await http("POST", "/api/auth/signup-coach", { email, password, nom, code });
  notify();
  return data;
}

// Le client crée lui-même son espace depuis l'appli. Le compte naît « en attente » :
// l'appli affiche alors l'écran d'attente, puis s'ouvre dès que l'accès est accordé.
export async function signupClient(payload) {
  const data = await http("POST", "/api/auth/signup-client", payload);
  notify();
  return data;
}

export async function logout() {
  // Les fiches remplies sans réseau partent d'abord ; puis la copie locale est effacée de l'appareil.
  await Promise.all([envoyerFichesEnAttente(), envoyerPointEnAttente(), envoyerComptaEnAttente(), envoyerReperesEnAttente(), envoyerMessagesEnAttente(), envoyerPlanningEnAttente(), envoyerDiagnosticsEnAttente()]);
  try {
    await http("POST", "/api/auth/logout");
  } finally {
    oublierFiches();
    oublierPoint();
    oublierCompta();
    oublierReperes();
    oublierMessages();
    oublierPlanning();
    oublierDiagnostics();
    oublierHorsLigne();
    notify();
  }
}

export const getInvitation = (token) => http("GET", `/api/auth/invitation?token=${encodeURIComponent(token)}`);

export async function activateAccount({ token, password, consent }) {
  const data = await http("POST", "/api/auth/activate", { token, password, consent });
  notify();
  return data;
}

export const changePassword = (current_password, new_password) =>
  http("POST", "/api/auth/change-password", { current_password, new_password });
