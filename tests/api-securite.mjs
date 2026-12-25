// Test de sécurité de l'API SYNCHRO : « qui peut voir quoi ».
// Usage : node tests/api-securite.mjs http://127.0.0.1:8787
// Crée des comptes jetables (domaine @test.invalid) puis les supprime (voir --nettoyage).
const BASE = process.argv[2] || "http://127.0.0.1:8787";
const run = Date.now().toString(36);
let ok = 0, ko = 0;

function check(name, cond, extra = "") {
  if (cond) { ok++; console.log("  ✓", name); } else { ko++; console.log("  ✗ ÉCHEC :", name, extra); }
}

class Session {
  cookie = "";
  async call(method, path, body, headers = {}) {
    const res = await fetch(BASE + path, {
      method,
      headers: { "CF-Connecting-IP": "198.51.100.1", ...(body ? { "Content-Type": "application/json" } : {}), ...(this.cookie ? { Cookie: this.cookie } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
    const set = res.headers.get("set-cookie");
    if (set) this.cookie = set.split(";")[0].endsWith("=") ? "" : set.split(";")[0];
    const text = await res.text();
    let data = null; try { data = JSON.parse(text); } catch {}
    return { status: res.status, data, text };
  }
}

const A = new Session(), B = new Session(), C = new Session(), anon = new Session();
const emailA = `coach-a-${run}@test.invalid`, emailB = `coach-b-${run}@test.invalid`, emailC = `client-c-${run}@test.invalid`;
const pw = "motdepasse-test-123";

console.log("\n1. Création des comptes");
let r = await A.call("POST", "/api/auth/signup-coach", { code: process.env.CODE_COACH, email: emailA, password: pw, nom: "Coach A" });
check("coach A créé", r.status === 201);
const coachAId = r.data?.profile?.id;
r = await B.call("POST", "/api/auth/signup-coach", { code: process.env.CODE_COACH, email: emailB, password: pw, nom: "Coach B" });
check("coach B créé", r.status === 201);
r = await A.call("POST", "/api/clients", { nom: "Client C", email: emailC, telephone: "+33600000000", focus: "Test" });
check("coach A crée le client C", r.status === 201);
const clientId = r.data?.id;
r = await A.call("POST", "/api/clients", { nom: "Doublon", email: emailC });
check("email déjà utilisé refusé", r.status === 409);
r = await B.call("POST", "/api/clients", { nom: "Doublon", email: emailA });
check("email d'un coach refusé pour un client", r.status === 409);

console.log("\n2. Invitation et activation");
r = await B.call("POST", `/api/clients/${clientId}/invite`);
check("coach B ne peut pas inviter le client de A", r.status === 404);
r = await A.call("POST", `/api/clients/${clientId}/invite`);
check("coach A obtient un lien", r.status === 200 && r.data?.url?.includes("/activer?token="));
const token = new URL(r.data.url).searchParams.get("token");
r = await anon.call("GET", `/api/auth/invitation?token=${token}`);
check("le lien est reconnu (nom du client)", r.status === 200 && r.data?.nom === "Client C");
r = await anon.call("GET", `/api/auth/invitation?token=${"x".repeat(43)}`);
check("un faux lien est refusé", r.status === 404);
r = await C.call("POST", "/api/auth/activate", { token, password: "court" , consent: true });
check("mot de passe trop court refusé", r.status === 400);
r = await C.call("POST", "/api/auth/activate", { token, password: pw, consent: false });
check("activation sans consentement refusée", r.status === 400);
r = await C.call("POST", "/api/auth/activate", { token, password: pw, consent: true });
check("activation réussie", r.status === 200 && r.data?.role === "client");
r = await anon.call("POST", "/api/auth/activate", { token, password: pw, consent: true });
check("le lien ne marche qu'une fois", r.status === 404);
r = await C.call("GET", "/api/auth/me");
check("le client est reconnu comme client", r.data?.role === "client" && r.data?.profile?.consent_auto_contact === true);
check("aucun hash de mot de passe n'est renvoyé", !r.text.includes("password_hash") && !r.text.includes("pbkdf2"));

console.log("\n3. Un client ne voit que ses données");
r = await A.call("POST", "/api/tasks", { owner_type: "client", owner_id: clientId, titre: "Tâche du coach pour C" });
check("coach A assigne une tâche à C", r.status === 201);
const taskC = r.data?.id;
r = await A.call("POST", "/api/tasks", { owner_type: "coach", owner_id: coachAId, titre: "Tâche privée du coach A" });
check("coach A crée sa tâche privée", r.status === 201);
const taskA = r.data?.id;
r = await C.call("GET", `/api/tasks?owner_type=client&owner_id=${clientId}`);
check("C lit ses tâches", r.status === 200 && r.data.length === 1);
r = await C.call("GET", `/api/tasks?owner_type=coach&owner_id=${coachAId}`);
check("C ne lit PAS les tâches privées du coach", r.status === 403);
r = await C.call("PATCH", `/api/tasks/${taskA}`, { fait: true });
check("C ne modifie PAS une tâche du coach", r.status === 403);
r = await C.call("PATCH", `/api/tasks/${taskC}`, { fait: true });
check("C coche sa propre tâche", r.status === 200 && r.data?.fait === true);
r = await C.call("GET", "/api/clients");
check("C ne liste PAS les clients", r.status === 403);
r = await C.call("PATCH", `/api/clients/${clientId}`, { statut: "pause", nom: "Pirate" });
check("C ne change PAS son statut/nom", r.status === 400);
r = await C.call("PATCH", `/api/clients/${clientId}`, { telephone: "+33611111111" });
check("C change son téléphone", r.status === 200 && r.data?.telephone === "+33611111111");
r = await C.call("GET", `/api/clients/${clientId}/private-note`);
check("C ne lit PAS la note privée du coach", r.status === 403);
r = await C.call("PUT", `/api/clients/${clientId}/private-note`, { note_privee: "x" });
check("C n'écrit PAS la note privée", r.status === 403);
r = await C.call("POST", `/api/clients/${clientId}/invite`);
check("C ne génère PAS de lien", r.status === 403);
r = await C.call("POST", "/api/focus", { duree_minutes: 25 });
check("C n'accède PAS au focus du coach", r.status === 403);
r = await C.call("PUT", `/api/clients/${clientId}/note`, { note_client: "Bonjour coach" });
check("C écrit son message au coach", r.status === 200);

console.log("\n4. Un coach ne voit pas les clients d'un autre coach");
r = await A.call("PUT", `/api/clients/${clientId}/private-note`, { note_privee: "Secret du coach A" });
check("coach A écrit sa note privée", r.status === 200);
r = await B.call("GET", "/api/clients");
check("coach B ne voit aucun client", r.status === 200 && r.data.length === 0);
for (const [m, p, b] of [
  ["GET", `/api/tasks?owner_type=client&owner_id=${clientId}`],
  ["GET", `/api/habits?owner_type=client&owner_id=${clientId}`],
  ["GET", `/api/clients/${clientId}/note`],
  ["GET", `/api/clients/${clientId}/private-note`],
  ["PUT", `/api/clients/${clientId}/private-note`, { note_privee: "intrus" }],
  ["PATCH", `/api/clients/${clientId}`, { statut: "pause" }],
]) {
  r = await B.call(m, p, b);
  check(`coach B refusé : ${m} ${p.split("?")[0].replace(clientId, ":client")}`, r.status === 404 || r.status === 403, `statut ${r.status}`);
}
r = await B.call("PATCH", `/api/tasks/${taskC}`, { fait: false });
check("coach B ne modifie PAS la tâche du client de A", r.status === 403 || r.status === 404);
r = await B.call("DELETE", `/api/tasks/${taskC}`);
check("coach B ne supprime PAS la tâche du client de A", r.status === 403 || r.status === 404);
r = await B.call("GET", `/api/tasks?owner_type=coach&owner_id=${coachAId}`);
check("coach B ne lit PAS les tâches privées de A", r.status === 403);
r = await A.call("GET", `/api/clients/${clientId}/note`);
check("coach A lit le message du client", r.data?.note_client === "Bonjour coach");

console.log("\n5. Sans connexion, rien n'est accessible");
for (const p of ["/api/clients", `/api/tasks?owner_type=client&owner_id=${clientId}`, `/api/clients/${clientId}/note`, "/api/focus/today"]) {
  r = await anon.call("GET", p);
  check(`anonyme refusé : ${p.split("?")[0].replace(clientId, ":client")}`, r.status === 401);
}
r = await anon.call("GET", "/api/auth/me");
check("anonyme : /me répond « personne »", r.status === 200 && r.data?.role === null);

console.log("\n6. Connexion, déconnexion, protection");
r = await anon.call("POST", "/api/auth/login", { email: emailC, password: "mauvais-mot-de-passe" });
check("mauvais mot de passe refusé", r.status === 401);
r = await anon.call("POST", "/api/auth/login", { email: "inconnu@test.invalid", password: "mauvais-mot-de-passe" });
check("compte inconnu : même message", r.status === 401 && r.data?.error === "Email ou mot de passe incorrect.");
const C2 = new Session();
r = await C2.call("POST", "/api/auth/login", { email: emailC, password: pw });
check("le client se reconnecte", r.status === 200 && r.data?.role === "client");
await C2.call("POST", "/api/auth/logout");
r = await C2.call("GET", "/api/auth/me");
check("après déconnexion : plus de session", r.data?.role === null);
r = await A.call("POST", "/api/clients", { nom: "X", email: `x-${run}@test.invalid` }, { Origin: "https://pirate.example" });
check("requête venant d'un autre site refusée", r.status === 403);
const T = new Session();
let last;
for (let i = 0; i < 9; i++) last = await T.call("POST", "/api/auth/login", { email: `brute-${run}@test.invalid`, password: "x".repeat(10) });
check("blocage après trop d'essais", last.status === 429);

console.log("\n7. Réinitialisation du mot de passe par le coach");
r = await A.call("POST", `/api/clients/${clientId}/invite`);
check("lien de type « reset » pour un client déjà activé", r.data?.kind === "reset");
const tok2 = new URL(r.data.url).searchParams.get("token");
const C3 = new Session();
r = await C3.call("POST", "/api/auth/activate", { token: tok2, password: "nouveau-mot-de-passe-1" });
check("nouveau mot de passe sans re-consentement", r.status === 200);
r = await anon.call("POST", "/api/auth/login", { email: emailC, password: pw });
check("l'ancien mot de passe ne marche plus", r.status === 401);

console.log(`\nRésultat : ${ok} réussis, ${ko} échecs`);
console.log(`Comptes de test créés : ${emailA}, ${emailB}, ${emailC}`);
process.exit(ko ? 1 : 0);
