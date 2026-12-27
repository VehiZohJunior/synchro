// SYNCHRO — API (Cloudflare Worker + D1).
// Règle d'or : aucune route ne lit ni n'écrit une ligne sans avoir vérifié
// à qui elle appartient (coach propriétaire, ou client concerné).

import { handleParcours } from "./parcours.js";
import { handleDemandes, DOMAINES } from "./demandes.js";
import { handleDossiers } from "./dossiers.js";
import { handleDev } from "./dev.js";
import { handleModules } from "./modules.js";
import { handleFiches } from "./fiches.js";
import { handlePoints } from "./points.js";
import { handleCompta } from "./compta.js";
import { handlePlanning } from "./planning.js";
import { handlePush } from "./push.js";
import { handleAutoDiagnostic } from "./diagnostic.js";
import { handleMessages } from "./messages.js";
import { handleBilan } from "./bilan.js";

const COOKIE = "synchro_session";
const SESSION_DAYS = 30;
const INVITE_DAYS = 7;
const PBKDF2_ITERATIONS = 100000; // maximum accepté par Cloudflare Workers
const MAX_FAILURES = 8;
const FAILURE_WINDOW_MIN = 15;

const CLIENT_COLS =
  "id, coach_id, nom, email, telephone, focus, statut, prochaine_seance, derniere_seance, consent_auto_contact, invited_at, activated_at, created_at, profil, entreprise, fonction, secteur, domaines, date_debut, demande_id, en_veille, derniere_connexion, validation, inscription_message";

// Message neutre montré à un client dont le compte est en veille (ne révèle rien de la console).
const ESPACE_SUSPENDU = "Votre espace est momentanément suspendu. Contactez votre consultant SYNCHRO.";

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/* ------------------------------ utilitaires ------------------------------ */

const enc = new TextEncoder();
const nowIso = () => new Date().toISOString();
const addDays = (d) => new Date(Date.now() + d * 86400000).toISOString();

const toB64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function sha256Hex(text) {
  const d = await crypto.subtle.digest("SHA-256", enc.encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return toB64(bytes).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

async function deriveBits(password, salt, iterations) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations, hash: "SHA-256" }, key, 256));
}

async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const bits = await deriveBits(password, salt, PBKDF2_ITERATIONS);
  return `pbkdf2$${PBKDF2_ITERATIONS}$${toB64(salt)}$${toB64(bits)}`;
}

async function verifyPassword(password, stored) {
  const [scheme, iter, saltB64, hashB64] = String(stored || "").split("$");
  if (scheme !== "pbkdf2") return false;
  const expected = fromB64(hashB64);
  const actual = await deriveBits(password, fromB64(saltB64), Number(iter));
  if (expected.length !== actual.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected[i] ^ actual[i];
  return diff === 0;
}

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });
}

async function readBody(request) {
  const len = Number(request.headers.get("Content-Length") || 0);
  if (len > 100000) throw new HttpError(413, "Requête trop volumineuse.");
  try {
    const data = await request.json();
    if (data === null || typeof data !== "object") throw new Error("bad");
    return data;
  } catch {
    throw new HttpError(400, "Requête invalide.");
  }
}

function str(value, label, { max = 200, required = true } = {}) {
  const v = typeof value === "string" ? value.trim() : "";
  if (required && !v) throw new HttpError(400, `${label} est obligatoire.`);
  if (v.length > max) throw new HttpError(400, `${label} est trop long.`);
  return v;
}

function validEmail(value) {
  const email = str(value, "L'email", { max: 200 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "Adresse email invalide.");
  return email;
}

function validPassword(value) {
  if (typeof value !== "string" || value.length < 8) throw new HttpError(400, "Le mot de passe doit contenir au moins 8 caractères.");
  if (value.length > 200) throw new HttpError(400, "Mot de passe trop long.");
  return value;
}

function getCookie(request, name) {
  const header = request.headers.get("Cookie") || "";
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=");
  }
  return null;
}

function sessionCookie(token, secure, maxAgeSeconds) {
  return `${COOKIE}=${token}; HttpOnly; ${secure ? "Secure; " : ""}SameSite=Lax; Path=/; Max-Age=${maxAgeSeconds}`;
}

const toClient = (row) => (row ? { ...row, consent_auto_contact: !!row.consent_auto_contact, en_veille: !!row.en_veille, domaines: JSON.parse(row.domaines || "[]") } : null);
const toTask = (row) => (row ? { ...row, fait: !!row.fait } : null);
const toHabit = (row) => (row ? { ...row, fait_aujourd_hui: !!row.fait_aujourd_hui } : null);

/* ------------------------------ authentification ------------------------------ */

async function getAuth(request, env) {
  const token = getCookie(request, COOKIE);
  if (!token) return null;
  const session = await env.DB.prepare("select role, account_id, expires_at from sessions where token_hash = ?")
    .bind(await sha256Hex(token))
    .first();
  if (!session || session.expires_at < nowIso()) return null;
  if (session.role === "coach") {
    const row = await env.DB.prepare("select id, email, nom, created_at from coaches where id = ?").bind(session.account_id).first();
    return row ? { role: "coach", id: row.id, profile: row } : null;
  }
  const row = await env.DB.prepare(`select ${CLIENT_COLS} from clients where id = ?`).bind(session.account_id).first();
  if (!row || row.en_veille) return null;
  return { role: "client", id: row.id, profile: toClient(row) };
}

function requireAuth(auth) {
  if (!auth) throw new HttpError(401, "Vous devez être connecté.");
  return auth;
}
function requireCoach(auth) {
  requireAuth(auth);
  if (auth.role !== "coach") throw new HttpError(403, "Accès réservé au consultant.");
  return auth;
}

async function startSession(env, request, role, accountId) {
  const token = randomToken();
  await env.DB.prepare("insert into sessions (token_hash, role, account_id, expires_at, created_at) values (?, ?, ?, ?, ?)")
    .bind(await sha256Hex(token), role, accountId, addDays(SESSION_DAYS), nowIso())
    .run();
  const secure = new URL(request.url).protocol === "https:";
  return { "Set-Cookie": sessionCookie(token, secure, SESSION_DAYS * 86400) };
}

async function emailTaken(env, email) {
  const a = await env.DB.prepare("select 1 as x from coaches where email = ?").bind(email).first();
  const b = await env.DB.prepare("select 1 as x from clients where email = ?").bind(email).first();
  return !!(a || b);
}

async function checkThrottle(env, email) {
  const since = new Date(Date.now() - FAILURE_WINDOW_MIN * 60000).toISOString();
  const r = await env.DB.prepare("select count(*) as n from login_failures where email = ? and at > ?").bind(email, since).first();
  if (r.n >= MAX_FAILURES) throw new HttpError(429, `Trop de tentatives. Réessayez dans ${FAILURE_WINDOW_MIN} minutes.`);
}

// Limite générale par « clé » (ex. verif:IP) en réutilisant la table des échecs.
function clientIp(request) {
  return request.headers.get("CF-Connecting-IP") || "local";
}
async function throttleCheck(env, key, max, windowMin = FAILURE_WINDOW_MIN) {
  const since = new Date(Date.now() - windowMin * 60000).toISOString();
  const r = await env.DB.prepare("select count(*) as n from login_failures where email = ? and at > ?").bind(key, since).first();
  if (r.n >= max) throw new HttpError(429, `Trop de tentatives. Réessayez dans ${windowMin} minutes.`);
}
async function throttleFail(env, key) {
  await env.DB.prepare("insert into login_failures (email, at) values (?, ?)").bind(key, nowIso()).run();
}
function safeEqual(a, b) {
  const x = enc.encode(String(a));
  const y = enc.encode(String(b));
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] || 0) ^ (y[i] || 0);
  return diff === 0;
}

async function purgeExpired(env) {
  const now = nowIso();
  const old = new Date(Date.now() - FAILURE_WINDOW_MIN * 60000).toISOString();
  await env.DB.batch([
    env.DB.prepare("delete from sessions where expires_at < ?").bind(now),
    env.DB.prepare("delete from invitations where expires_at < ?").bind(now),
    env.DB.prepare("delete from login_failures where at < ?").bind(old),
  ]);
}

async function handleSignupCoach(request, env) {
  const body = await readBody(request);
  // En ligne, la création d'un compte coach exige le code d'inscription (secret CODE_INSCRIPTION_COACH).
  if (env.CODE_INSCRIPTION_COACH) {
    const key = `signup:${clientIp(request)}`;
    await throttleCheck(env, key, 5);
    if (typeof body.code !== "string" || !safeEqual(body.code.trim(), env.CODE_INSCRIPTION_COACH)) {
      await throttleFail(env, key);
      throw new HttpError(403, "Code d'inscription incorrect. Demandez-le à l'administrateur de SYNCHRO.");
    }
  }
  const email = validEmail(body.email);
  const password = validPassword(body.password);
  const nom = str(body.nom, "Le nom", { max: 100 });
  if (await emailTaken(env, email)) throw new HttpError(409, "Cette adresse email est déjà utilisée.");
  const id = crypto.randomUUID();
  await env.DB.prepare("insert into coaches (id, email, nom, password_hash, created_at) values (?, ?, ?, ?, ?)")
    .bind(id, email, nom, await hashPassword(password), nowIso())
    .run();
  const headers = await startSession(env, request, "coach", id);
  return json({ role: "coach", profile: { id, email, nom } }, 201, headers);
}

// Auto-inscription d'un client depuis l'appli : il remplit ses informations et choisit son mot de
// passe. Le compte naît « en attente » ; il n'ouvre son espace qu'une fois accepté dans la tour de
// contrôle. Aucun mot « cabinet / tour / technique » n'est renvoyé au client.
async function handleSignupClient(request, env) {
  const key = `inscription:${clientIp(request)}`;
  await throttleCheck(env, key, 5);
  const body = await readBody(request);
  const nom = str(body.nom, "Le nom", { max: 100 });
  const email = validEmail(body.email);
  const password = validPassword(body.password);
  if (body.consent !== true) {
    await throttleFail(env, key);
    throw new HttpError(400, "Le consentement est requis pour créer votre espace.");
  }
  const telephone = str(body.telephone, "Le téléphone", { max: 40, required: false });
  const focus = str(body.focus, "L'objectif principal", { max: 200, required: false });
  const profil = body.profil === undefined ? "solo" : checkProfil(body.profil);
  const entreprise = profil === "entreprise" ? str(body.entreprise, "Le nom de l'entreprise", { max: 160 }) : "";
  const fonction = profil === "entreprise" ? str(body.fonction, "La fonction", { max: 120, required: false }) : "";
  const secteur = str(body.secteur, "Le secteur", { max: 120, required: false });
  const domaines = body.domaines === undefined ? [] : checkDomaines(body.domaines);
  const message = str(body.message, "Le message", { max: 1000, required: false });
  // La personne qui accompagne : le cabinet a un seul fondateur. Le nouvel inscrit lui est rattaché.
  const coach = await env.DB.prepare("select id from coaches order by created_at asc limit 1").first();
  if (!coach) {
    await throttleFail(env, key);
    throw new HttpError(503, "Les inscriptions sont momentanément indisponibles. Réessayez plus tard.");
  }
  if (await emailTaken(env, email)) {
    await throttleFail(env, key);
    throw new HttpError(409, "Cette adresse email a déjà un espace. Connectez-vous, ou utilisez une autre adresse.");
  }
  const now = nowIso();
  const id = crypto.randomUUID();
  await env.DB.prepare(
    "insert into clients (id, coach_id, email, nom, telephone, focus, profil, entreprise, fonction, secteur, domaines, date_debut, validation, inscription_message, password_hash, consent_auto_contact, activated_at, created_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'en_attente', ?, ?, 1, ?, ?)"
  )
    .bind(id, coach.id, email, nom, telephone, focus, profil, entreprise, fonction, secteur, JSON.stringify(domaines), now.slice(0, 10), message, await hashPassword(password), now, now)
    .run();
  const headers = await startSession(env, request, "client", id);
  const auth = await getAuthById(env, "client", id);
  return json({ role: "client", profile: auth.profile }, 201, headers);
}

async function handleLogin(request, env) {
  const body = await readBody(request);
  const email = validEmail(body.email);
  const password = typeof body.password === "string" ? body.password : "";
  await checkThrottle(env, email);

  let role = "coach";
  let account = await env.DB.prepare("select id, password_hash from coaches where email = ?").bind(email).first();
  if (!account) {
    role = "client";
    account = await env.DB.prepare("select id, password_hash, en_veille from clients where email = ?").bind(email).first();
  }
  // Même si le compte n'existe pas, on fait un calcul de hash (temps de réponse comparable).
  let ok = false;
  if (account?.password_hash && password.length <= 200) ok = await verifyPassword(password, account.password_hash);
  else await hashPassword(password.slice(0, 200));
  // Chaque porte n'ouvre que son espace : un compte client ne passe pas par la tour de contrôle,
  // et inversement. Réponse identique à un mauvais mot de passe, pour ne rien révéler.
  const espaceAttendu = body.espace === "tour" ? "coach" : body.espace === "client" ? "client" : null;
  if (ok && espaceAttendu && espaceAttendu !== role) ok = false;
  if (!ok) {
    await env.DB.prepare("insert into login_failures (email, at) values (?, ?)").bind(email, nowIso()).run();
    throw new HttpError(401, "Email ou mot de passe incorrect.");
  }
  await env.DB.prepare("delete from login_failures where email = ?").bind(email).run();
  if (role === "client" && account.en_veille) throw new HttpError(403, ESPACE_SUSPENDU);
  if (role === "client") await env.DB.prepare("update clients set derniere_connexion = ? where id = ?").bind(nowIso(), account.id).run();
  purgeExpired(env).catch(() => {});
  const headers = await startSession(env, request, role, account.id);
  const auth = await getAuthById(env, role, account.id);
  return json({ role, profile: auth.profile }, 200, headers);
}

async function getAuthById(env, role, id) {
  if (role === "coach") {
    const row = await env.DB.prepare("select id, email, nom, created_at from coaches where id = ?").bind(id).first();
    return { role, id, profile: row };
  }
  const row = await env.DB.prepare(`select ${CLIENT_COLS} from clients where id = ?`).bind(id).first();
  return { role, id, profile: toClient(row) };
}

async function handleLogout(request, env) {
  const token = getCookie(request, COOKIE);
  if (token) await env.DB.prepare("delete from sessions where token_hash = ?").bind(await sha256Hex(token)).run();
  const secure = new URL(request.url).protocol === "https:";
  return json({ ok: true }, 200, { "Set-Cookie": sessionCookie("", secure, 0) });
}

async function handleChangePassword(request, env, auth) {
  requireAuth(auth);
  const body = await readBody(request);
  const table = auth.role === "coach" ? "coaches" : "clients";
  const row = await env.DB.prepare(`select password_hash from ${table} where id = ?`).bind(auth.id).first();
  if (!(await verifyPassword(String(body.current_password || ""), row?.password_hash))) {
    throw new HttpError(403, "Mot de passe actuel incorrect.");
  }
  const next = validPassword(body.new_password);
  await env.DB.prepare(`update ${table} set password_hash = ? where id = ?`).bind(await hashPassword(next), auth.id).run();
  return json({ ok: true });
}

async function findInvitation(env, token) {
  if (typeof token !== "string" || token.length < 20 || token.length > 100) throw new HttpError(404, "Lien invalide ou expiré.");
  const inv = await env.DB.prepare("select token_hash, client_id, kind, expires_at from invitations where token_hash = ?")
    .bind(await sha256Hex(token))
    .first();
  if (!inv || inv.expires_at < nowIso()) throw new HttpError(404, "Lien invalide ou expiré. Demandez à votre consultant de vous en envoyer un nouveau.");
  return inv;
}

async function handleInvitationInfo(url, env) {
  const inv = await findInvitation(env, url.searchParams.get("token"));
  const client = await env.DB.prepare("select nom from clients where id = ?").bind(inv.client_id).first();
  return json({ nom: client?.nom || "", kind: inv.kind });
}

async function handleActivate(request, env) {
  const body = await readBody(request);
  const inv = await findInvitation(env, body.token);
  const veille = await env.DB.prepare("select en_veille from clients where id = ?").bind(inv.client_id).first();
  if (veille?.en_veille) throw new HttpError(403, ESPACE_SUSPENDU);
  const password = validPassword(body.password);
  if (inv.kind === "invite" && body.consent !== true) {
    throw new HttpError(400, "Le consentement est requis pour activer votre compte.");
  }
  const now = nowIso();
  const stmts = [
    env.DB.prepare("update clients set password_hash = ?, activated_at = coalesce(activated_at, ?) where id = ?").bind(
      await hashPassword(password),
      now,
      inv.client_id
    ),
    env.DB.prepare("delete from invitations where client_id = ?").bind(inv.client_id),
    env.DB.prepare("delete from sessions where role = 'client' and account_id = ?").bind(inv.client_id),
  ];
  if (inv.kind === "invite") {
    stmts.splice(1, 0, env.DB.prepare("update clients set consent_auto_contact = 1 where id = ?").bind(inv.client_id));
  }
  await env.DB.batch(stmts);
  const headers = await startSession(env, request, "client", inv.client_id);
  const auth = await getAuthById(env, "client", inv.client_id);
  return json({ role: "client", profile: auth.profile }, 200, headers);
}

/* ------------------------------ contrôle d'accès ------------------------------ */

// Renvoie "coach" (coach propriétaire), "self" (le client lui-même) ou lève 403/404.
async function clientAccess(env, auth, clientId) {
  requireAuth(auth);
  if (auth.role === "client") {
    if (auth.id !== clientId) throw new HttpError(403, "Accès refusé.");
    // Un compte encore en attente de validation n'accède à rien d'autre qu'à son propre statut.
    if (auth.profile?.validation === "en_attente") throw new HttpError(403, "Votre espace n'est pas encore ouvert.");
    return "self";
  }
  const row = await env.DB.prepare("select 1 as x from clients where id = ? and coach_id = ?").bind(clientId, auth.id).first();
  if (!row) throw new HttpError(404, "Client introuvable.");
  return "coach";
}

async function ownerAccess(env, auth, ownerType, ownerId) {
  requireAuth(auth);
  if (ownerType === "coach") {
    if (auth.role !== "coach" || auth.id !== ownerId) throw new HttpError(403, "Accès refusé.");
    return;
  }
  if (ownerType === "client") {
    await clientAccess(env, auth, ownerId);
    return;
  }
  throw new HttpError(400, "Type de propriétaire invalide.");
}

/* ------------------------------ clients ------------------------------ */

async function listClients(env, auth) {
  requireCoach(auth);
  const { results } = await env.DB.prepare(`select ${CLIENT_COLS} from clients where coach_id = ? order by created_at asc`).bind(auth.id).all();
  return json(results.map(toClient));
}

async function createClient(request, env, auth) {
  requireCoach(auth);
  const body = await readBody(request);
  const nom = str(body.nom, "Le nom", { max: 100 });
  const email = validEmail(body.email);
  const telephone = str(body.telephone, "Le téléphone", { max: 40, required: false });
  const focus = str(body.focus, "L'objectif principal", { max: 200, required: false });
  const profil = body.profil === undefined ? "solo" : checkProfil(body.profil);
  const entreprise = profil === "entreprise" ? str(body.entreprise, "Le nom de l'entreprise", { max: 160 }) : "";
  const fonction = profil === "entreprise" ? str(body.fonction, "La fonction", { max: 120, required: false }) : "";
  const secteur = str(body.secteur, "Le secteur", { max: 120, required: false });
  const domaines = body.domaines === undefined ? [] : checkDomaines(body.domaines);
  const date_debut = checkDateCourte(body.date_debut, "La date de début");
  let demandeId = null;
  if (body.demande_id !== undefined && body.demande_id !== null) {
    const d = await env.DB.prepare("select id from demandes where id = ?").bind(String(body.demande_id)).first();
    if (!d) throw new HttpError(400, "Demande d'origine introuvable.");
    demandeId = d.id;
  }
  if (await emailTaken(env, email)) throw new HttpError(409, "Cette adresse email est déjà utilisée.");
  const id = crypto.randomUUID();
  const stmts = [
    env.DB.prepare(
      "insert into clients (id, coach_id, email, nom, telephone, focus, profil, entreprise, fonction, secteur, domaines, date_debut, demande_id, created_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    ).bind(id, auth.id, email, nom, telephone, focus, profil, entreprise, fonction, secteur, JSON.stringify(domaines), date_debut, demandeId, nowIso()),
  ];
  if (demandeId) stmts.push(env.DB.prepare("update demandes set statut = 'accompagnee', updated_at = ? where id = ?").bind(nowIso(), demandeId));
  await env.DB.batch(stmts);
  const row = await env.DB.prepare(`select ${CLIENT_COLS} from clients where id = ?`).bind(id).first();
  return json(toClient(row), 201);
}

function checkProfil(v) {
  if (v !== "entreprise" && v !== "solo") throw new HttpError(400, "Profil invalide (entreprise ou solo).");
  return v;
}
function checkDomaines(v) {
  if (!Array.isArray(v) || v.length > DOMAINES.length || v.some((d) => !DOMAINES.includes(d))) throw new HttpError(400, "Domaines invalides.");
  return [...new Set(v)];
}
function checkDateCourte(v, label) {
  const s = typeof v === "string" ? v.trim() : "";
  if (s && (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(s + "T00:00:00Z")))) throw new HttpError(400, `${label} invalide.`);
  return s;
}

const COACH_EDITABLE = {
  nom: (v) => str(v, "Le nom", { max: 100 }),
  telephone: (v) => str(v, "Le téléphone", { max: 40, required: false }),
  focus: (v) => str(v, "L'objectif principal", { max: 200, required: false }),
  profil: checkProfil,
  entreprise: (v) => str(v, "Le nom de l'entreprise", { max: 160, required: false }),
  fonction: (v) => str(v, "La fonction", { max: 120, required: false }),
  secteur: (v) => str(v, "Le secteur", { max: 120, required: false }),
  domaines: (v) => JSON.stringify(checkDomaines(v)),
  date_debut: (v) => checkDateCourte(v, "La date de début"),
  statut: (v) => {
    if (!["actif", "attention", "pause"].includes(v)) throw new HttpError(400, "Statut invalide.");
    return v;
  },
  prochaine_seance: (v) => str(v, "La prochaine séance", { max: 100, required: false }),
  derniere_seance: (v) => str(v, "La dernière séance", { max: 100, required: false }),
};
const CLIENT_EDITABLE = {
  telephone: COACH_EDITABLE.telephone,
  consent_auto_contact: (v) => (v === true ? 1 : 0),
};

async function patchClient(request, env, auth, clientId) {
  const mode = await clientAccess(env, auth, clientId);
  const body = await readBody(request);
  const allowed = mode === "coach" ? COACH_EDITABLE : CLIENT_EDITABLE;
  const sets = [];
  const values = [];
  for (const [key, check] of Object.entries(allowed)) {
    if (key in body) {
      sets.push(`${key} = ?`);
      values.push(check(body[key]));
    }
  }
  if (!sets.length) throw new HttpError(400, "Aucune modification autorisée.");
  await env.DB.prepare(`update clients set ${sets.join(", ")} where id = ?`).bind(...values, clientId).run();
  // Un entrepreneur solo n'a jamais de nom d'entreprise enregistré.
  await env.DB.prepare("update clients set entreprise = '', fonction = '' where id = ? and profil = 'solo'").bind(clientId).run();
  const row = await env.DB.prepare(`select ${CLIENT_COLS} from clients where id = ?`).bind(clientId).first();
  return json(toClient(row));
}

async function inviteClient(request, env, auth, clientId) {
  requireCoach(auth);
  const client = await env.DB.prepare("select id, nom, activated_at, en_veille from clients where id = ? and coach_id = ?").bind(clientId, auth.id).first();
  if (!client) throw new HttpError(404, "Client introuvable.");
  if (client.en_veille) throw new HttpError(409, "Ce client est en veille : sortez-le de veille (console dev) avant de lui envoyer un lien.");
  const token = randomToken();
  const kind = client.activated_at ? "reset" : "invite";
  const now = nowIso();
  await env.DB.batch([
    env.DB.prepare("delete from invitations where client_id = ?").bind(clientId),
    env.DB.prepare("insert into invitations (token_hash, client_id, kind, expires_at, created_at) values (?, ?, ?, ?, ?)").bind(
      await sha256Hex(token),
      clientId,
      kind,
      addDays(INVITE_DAYS),
      now
    ),
    env.DB.prepare("update clients set invited_at = ? where id = ?").bind(now, clientId),
  ]);
  const origin = new URL(request.url).origin;
  return json({ kind, url: `${origin}/activer?token=${token}`, expires_in_days: INVITE_DAYS });
}

// Tour de contrôle : accepter un client qui s'est inscrit lui-même. Son espace s'ouvre alors.
async function accepterClient(env, auth, clientId) {
  requireCoach(auth);
  const client = await env.DB.prepare("select id, validation from clients where id = ? and coach_id = ?").bind(clientId, auth.id).first();
  if (!client) throw new HttpError(404, "Client introuvable.");
  if (client.validation !== "en_attente") throw new HttpError(409, "Ce client est déjà accepté.");
  await env.DB.prepare("update clients set validation = 'accepte' where id = ?").bind(clientId).run();
  const row = await env.DB.prepare(`select ${CLIENT_COLS} from clients where id = ?`).bind(clientId).first();
  return json(toClient(row));
}

// Tour de contrôle : refuser (supprimer) un client encore en attente. Un client déjà accepté, avec
// des données, ne se supprime que depuis la console dev (confirmation par le nom).
async function supprimerClientEnAttente(env, auth, clientId) {
  requireCoach(auth);
  const client = await env.DB.prepare("select id, email, validation from clients where id = ? and coach_id = ?").bind(clientId, auth.id).first();
  if (!client) throw new HttpError(404, "Client introuvable.");
  if (client.validation !== "en_attente") throw new HttpError(409, "Ce client est déjà accepté : sa suppression passe par la console dev.");
  await env.DB.batch([
    env.DB.prepare("delete from sessions where role = 'client' and account_id = ?").bind(clientId),
    env.DB.prepare("delete from login_failures where email = ?").bind(client.email),
    env.DB.prepare("delete from clients where id = ?").bind(clientId),
  ]);
  return json({ ok: true });
}

/* ------------------------------ tâches & habitudes ------------------------------ */

async function listOwned(request, env, auth, table, order, mapper) {
  const url = new URL(request.url);
  const ownerType = url.searchParams.get("owner_type");
  const ownerId = url.searchParams.get("owner_id") || "";
  await ownerAccess(env, auth, ownerType, ownerId);
  const { results } = await env.DB.prepare(`select * from ${table} where owner_type = ? and owner_id = ? order by created_at ${order}`)
    .bind(ownerType, ownerId)
    .all();
  return json(results.map(mapper));
}

async function createTask(request, env, auth) {
  const body = await readBody(request);
  await ownerAccess(env, auth, body.owner_type, String(body.owner_id || ""));
  const titre = str(body.titre, "Le titre", { max: 300 });
  const priorite = ["haute", "moyenne", "basse"].includes(body.priorite) ? body.priorite : "moyenne";
  const id = crypto.randomUUID();
  await env.DB.prepare("insert into tasks (id, owner_type, owner_id, titre, priorite, created_at) values (?, ?, ?, ?, ?, ?)")
    .bind(id, body.owner_type, body.owner_id, titre, priorite, nowIso())
    .run();
  return json(toTask(await env.DB.prepare("select * from tasks where id = ?").bind(id).first()), 201);
}

async function loadOwnedRow(env, auth, table, id) {
  requireAuth(auth);
  const row = await env.DB.prepare(`select * from ${table} where id = ?`).bind(id).first();
  if (!row) throw new HttpError(404, "Introuvable.");
  await ownerAccess(env, auth, row.owner_type, row.owner_id);
  return row;
}

async function patchTask(request, env, auth, id) {
  await loadOwnedRow(env, auth, "tasks", id);
  const body = await readBody(request);
  await env.DB.prepare("update tasks set fait = ? where id = ?").bind(body.fait === true ? 1 : 0, id).run();
  return json(toTask(await env.DB.prepare("select * from tasks where id = ?").bind(id).first()));
}

async function deleteTask(env, auth, id) {
  await loadOwnedRow(env, auth, "tasks", id);
  await env.DB.prepare("delete from tasks where id = ?").bind(id).run();
  return json({ ok: true });
}

async function createHabit(request, env, auth) {
  const body = await readBody(request);
  await ownerAccess(env, auth, body.owner_type, String(body.owner_id || ""));
  const nom = str(body.nom, "Le nom", { max: 100 });
  const couleur = /^#[0-9a-fA-F]{6}$/.test(body.couleur || "") ? body.couleur : "#6B8F71";
  const id = crypto.randomUUID();
  await env.DB.prepare("insert into habits (id, owner_type, owner_id, nom, couleur, created_at) values (?, ?, ?, ?, ?, ?)")
    .bind(id, body.owner_type, body.owner_id, nom, couleur, nowIso())
    .run();
  return json(toHabit(await env.DB.prepare("select * from habits where id = ?").bind(id).first()), 201);
}

async function patchHabit(request, env, auth, id) {
  await loadOwnedRow(env, auth, "habits", id);
  const body = await readBody(request);
  const serie = Number.isInteger(body.serie) && body.serie >= 0 && body.serie < 100000 ? body.serie : 0;
  await env.DB.prepare("update habits set fait_aujourd_hui = ?, serie = ? where id = ?")
    .bind(body.fait_aujourd_hui === true ? 1 : 0, serie, id)
    .run();
  return json(toHabit(await env.DB.prepare("select * from habits where id = ?").bind(id).first()));
}

async function deleteHabit(env, auth, id) {
  await loadOwnedRow(env, auth, "habits", id);
  await env.DB.prepare("delete from habits where id = ?").bind(id).run();
  return json({ ok: true });
}

/* ------------------------------ notes ------------------------------ */

async function getNote(env, auth, clientId, table) {
  const mode = await clientAccess(env, auth, clientId);
  if (table === "coach_client_notes" && mode !== "coach") throw new HttpError(403, "Accès refusé.");
  const row = await env.DB.prepare(`select * from ${table} where client_id = ?`).bind(clientId).first();
  return json(row || null);
}

async function putNote(request, env, auth, clientId, table, column) {
  const mode = await clientAccess(env, auth, clientId);
  if (table === "coach_client_notes" && mode !== "coach") throw new HttpError(403, "Accès refusé.");
  const body = await readBody(request);
  const text = str(body[column], "La note", { max: 20000, required: false });
  await env.DB.prepare(
    `insert into ${table} (client_id, ${column}, updated_at) values (?, ?, ?)
     on conflict(client_id) do update set ${column} = excluded.${column}, updated_at = excluded.updated_at`
  )
    .bind(clientId, text, nowIso())
    .run();
  return json(await env.DB.prepare(`select * from ${table} where client_id = ?`).bind(clientId).first());
}

/* ------------------------------ focus ------------------------------ */

async function logFocus(request, env, auth) {
  requireCoach(auth);
  const body = await readBody(request);
  const minutes = body.duree_minutes;
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 600) throw new HttpError(400, "Durée invalide.");
  const id = crypto.randomUUID();
  const now = nowIso();
  await env.DB.prepare("insert into focus_sessions (id, coach_id, date, duree_minutes, created_at) values (?, ?, ?, ?, ?)")
    .bind(id, auth.id, now.slice(0, 10), minutes, now)
    .run();
  return json(await env.DB.prepare("select * from focus_sessions where id = ?").bind(id).first(), 201);
}

async function focusCountToday(env, auth) {
  requireCoach(auth);
  const r = await env.DB.prepare("select count(*) as n from focus_sessions where coach_id = ? and date = ?")
    .bind(auth.id, nowIso().slice(0, 10))
    .first();
  return json({ count: r.n });
}

/* ------------------------------ routeur ------------------------------ */

async function route(request, env) {
  const url = new URL(request.url);
  const method = request.method;
  const path = url.pathname.replace(/\/+$/, "");

  if (method !== "GET" && method !== "HEAD") {
    const origin = request.headers.get("Origin");
    if (origin) {
      const host = new URL(origin).host;
      // En développement local seulement, le proxy Vite transmet l'hôte d'origine.
      const isLocal = url.hostname === "127.0.0.1" || url.hostname === "localhost";
      const allowed = [url.host, request.headers.get("Host"), isLocal ? request.headers.get("X-Forwarded-Host") : null].filter(Boolean);
      if (!allowed.includes(host)) throw new HttpError(403, "Origine non autorisée.");
    }
  }

  // Routes publiques
  if (path === "/api/auth/signup-coach" && method === "POST") return handleSignupCoach(request, env);
  if (path === "/api/auth/signup-client" && method === "POST") return handleSignupClient(request, env);
  if (path === "/api/auth/login" && method === "POST") return handleLogin(request, env);
  if (path === "/api/auth/logout" && method === "POST") return handleLogout(request, env);
  if (path === "/api/auth/invitation" && method === "GET") return handleInvitationInfo(url, env);
  if (path === "/api/auth/activate" && method === "POST") return handleActivate(request, env);

  const auth = await getAuth(request, env);

  if (path === "/api/auth/me" && method === "GET") return json(auth ? { role: auth.role, profile: auth.profile } : { role: null, profile: null });
  if (path === "/api/auth/change-password" && method === "POST") return handleChangePassword(request, env, auth);

  if (path === "/api/clients") {
    if (method === "GET") return listClients(env, auth);
    if (method === "POST") return createClient(request, env, auth);
  }
  let m = path.match(/^\/api\/clients\/([\w-]+)$/);
  if (m && method === "PATCH") return patchClient(request, env, auth, m[1]);
  if (m && method === "DELETE") return supprimerClientEnAttente(env, auth, m[1]);
  m = path.match(/^\/api\/clients\/([\w-]+)\/accepter$/);
  if (m && method === "POST") return accepterClient(env, auth, m[1]);
  m = path.match(/^\/api\/clients\/([\w-]+)\/invite$/);
  if (m && method === "POST") return inviteClient(request, env, auth, m[1]);
  m = path.match(/^\/api\/clients\/([\w-]+)\/note$/);
  if (m && method === "GET") return getNote(env, auth, m[1], "client_notes");
  if (m && method === "PUT") return putNote(request, env, auth, m[1], "client_notes", "note_client");
  m = path.match(/^\/api\/clients\/([\w-]+)\/private-note$/);
  if (m && method === "GET") return getNote(env, auth, m[1], "coach_client_notes");
  if (m && method === "PUT") return putNote(request, env, auth, m[1], "coach_client_notes", "note_privee");

  if (path === "/api/tasks") {
    if (method === "GET") return listOwned(request, env, auth, "tasks", "desc", toTask);
    if (method === "POST") return createTask(request, env, auth);
  }
  m = path.match(/^\/api\/tasks\/([\w-]+)$/);
  if (m && method === "PATCH") return patchTask(request, env, auth, m[1]);
  if (m && method === "DELETE") return deleteTask(env, auth, m[1]);

  if (path === "/api/habits") {
    if (method === "GET") return listOwned(request, env, auth, "habits", "asc", toHabit);
    if (method === "POST") return createHabit(request, env, auth);
  }
  m = path.match(/^\/api\/habits\/([\w-]+)$/);
  if (m && method === "PATCH") return patchHabit(request, env, auth, m[1]);
  if (m && method === "DELETE") return deleteHabit(env, auth, m[1]);

  if (path === "/api/focus" && method === "POST") return logFocus(request, env, auth);
  if (path === "/api/focus/today" && method === "GET") return focusCountToday(env, auth);

  const h = { HttpError, json, readBody, str, requireAuth, requireCoach, nowIso, clientIp, throttleCheck, throttleFail, clientAccess };
  const demandes = await handleDemandes({ request, env, auth, path, method, h });
  if (demandes) return demandes;
  const dossiers = await handleDossiers({ request, env, auth, path, method, h });
  if (dossiers) return dossiers;
  const modules = await handleModules({ request, env, auth, path, method, h });
  if (modules) return modules;
  const fiches = await handleFiches({ request, env, auth, path, method, h });
  if (fiches) return fiches;
  const points = await handlePoints({ request, env, auth, path, method, h });
  if (points) return points;
  const compta = await handleCompta({ request, env, auth, path, method, h });
  if (compta) return compta;
  const planning = await handlePlanning({ request, env, auth, path, method, h });
  if (planning) return planning;
  const push = await handlePush({ request, env, auth, path, method, h });
  if (push) return push;
  const autoDiag = await handleAutoDiagnostic({ request, env, auth, path, method, h });
  if (autoDiag) return autoDiag;
  const messages = await handleMessages({ request, env, auth, path, method, h });
  if (messages) return messages;
  const bilan = await handleBilan({ request, env, auth, path, method, h });
  if (bilan) return bilan;
  const dev = await handleDev({ request, env, auth, path, method, h: { ...h, emailTaken, validEmail, toClient, CLIENT_COLS } });
  if (dev) return dev;

  const parcours = await handleParcours({
    request,
    env,
    auth,
    url,
    path,
    method,
    h,
  });
  if (parcours) return parcours;

  throw new HttpError(404, "Route introuvable.");
}

function secured(response) {
  const r = new Response(response.body, response);
  r.headers.set("X-Content-Type-Options", "nosniff");
  r.headers.set("X-Frame-Options", "DENY");
  r.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  r.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  return r;
}

export default {
  async fetch(request, env) {
    try {
      return secured(await route(request, env));
    } catch (err) {
      if (err instanceof HttpError) return secured(json({ error: err.message }, err.status));
      console.error(err);
      return secured(json({ error: "Erreur serveur." }, 500));
    }
  },
};
