// Test d'attaques : tente de casser l'API comme le ferait un pirate.
// Usage : node tests/api-attaques.mjs <urlDeBase> [--limites]
// (CODE_COACH=... si le code d'inscription coach est exigé ; --limites teste aussi les blocages après trop d'essais)
const BASE = process.argv[2] || "http://127.0.0.1:8787";
const LIMITES = process.argv.includes("--limites");
const run = Date.now().toString(36);
const pw = "motdepasse-test-123";
let ok = 0, ko = 0;
const check = (n, c, extra = "") => { if (c) { ok++; console.log("  ✓", n); } else { ko++; console.log("  ✗ ÉCHEC :", n, extra); } };

class S {
  cookie = "";
  async call(method, path, body, { headers = {}, raw } = {}) {
    const res = await fetch(BASE + path, {
      method,
      headers: { "CF-Connecting-IP": "198.51.100.3", ...(body !== undefined && raw === undefined ? { "Content-Type": "application/json" } : {}), ...(this.cookie ? { Cookie: this.cookie } : {}), ...headers },
      body: raw !== undefined ? raw : body !== undefined ? JSON.stringify(body) : undefined,
    });
    const set = res.headers.get("set-cookie");
    if (set) this.cookie = set.split(";")[0];
    const text = await res.text();
    let data = null; try { data = JSON.parse(text); } catch {}
    return { status: res.status, data, text, headers: res.headers, set };
  }
}
const A = new S(), B = new S(), C = new S(), anon = new S();
const signup = (s, label) => s.call("POST", "/api/auth/signup-coach", { code: process.env.CODE_COACH, email: `${label}-${run}@test.invalid`, password: pw, nom: `Coach ${label}` });

console.log("\n1. Préparation");
let r = await signup(A, "atk-a");
check("coach A créé", r.status === 201, r.text);
r = await signup(B, "atk-b");
check("coach B créé", r.status === 201, r.text);
check("cookie de session : HttpOnly + SameSite", /HttpOnly/i.test(r.set || "") && /SameSite=Lax/i.test(r.set || ""));
r = await A.call("POST", "/api/clients", { nom: "Client X", email: `atk-c-${run}@test.invalid` });
const cid = r.data.id;
r = await A.call("POST", `/api/clients/${cid}/invite`);
const token = new URL(r.data.url).searchParams.get("token");
r = await C.call("POST", "/api/auth/activate", { token, password: pw, consent: true });
check("client activé", r.status === 200);
r = await A.call("POST", "/api/pc/cohortes", { nom: "Cohorte attaque", parcours_id: "leadership" });
const cohA = r.data;
r = await C.call("POST", "/api/pc/rejoindre", { code: cohA.code_acces, nom: "Client X" });
const ins = r.data.id;

console.log("\n2. En-têtes de sécurité sur l'API");
r = await anon.call("GET", "/api/auth/me");
check("X-Content-Type-Options: nosniff", r.headers.get("x-content-type-options") === "nosniff");
check("X-Frame-Options: DENY", r.headers.get("x-frame-options") === "DENY");
check("Strict-Transport-Security présent", /max-age=\d+/.test(r.headers.get("strict-transport-security") || ""));
check("réponses API jamais mises en cache", r.headers.get("cache-control") === "no-store");
r = await anon.call("GET", "/api/n-existe-pas");
check("route inconnue → 404 propre en JSON", r.status === 404 && !!r.data?.error);

console.log("\n3. Requêtes venant d'un autre site (CSRF)");
r = await A.call("POST", "/api/pc/cohortes", { nom: "Pirate", parcours_id: "leadership" }, { headers: { Origin: "https://site-pirate.example" } });
check("POST depuis un autre site refusé", r.status === 403);
r = await C.call("PUT", `/api/pc/inscriptions/${ins}/journal/act-l1r`, { contenu: { x: 1 } }, { headers: { Origin: "https://site-pirate.example" } });
check("écriture du journal depuis un autre site refusée", r.status === 403);
r = await A.call("POST", "/api/auth/logout", undefined, { headers: { Origin: "https://site-pirate.example" } });
check("déconnexion forcée depuis un autre site refusée", r.status === 403);

console.log("\n4. Données mal formées ou hostiles");
r = await A.call("POST", "/api/clients", undefined, { raw: "{pas du json" });
check("JSON cassé → 400", r.status === 400);
r = await A.call("POST", "/api/clients", undefined, { raw: "[1,2,3]" });
check("tableau au lieu d'un objet → 400", r.status === 400);
r = await A.call("PUT", `/api/clients/${cid}/private-note`, undefined, { raw: JSON.stringify({ note_privee: "x".repeat(150000) }) });
check("corps énorme → refusé (413)", r.status === 413, String(r.status));
r = await C.call("PUT", `/api/pc/inscriptions/${ins}/journal/act-l1r`, { contenu: { texte: "y".repeat(40000) } });
check("journal trop long → 413", r.status === 413);
r = await C.call("PUT", `/api/pc/inscriptions/${ins}/journal/act-l1r`, { contenu: "chaîne" });
check("journal : contenu non objet → 400", r.status === 400);
const SQLI = `Robert'); DROP TABLE clients;-- "<script>alert(1)</script>`;
r = await C.call("POST", "/api/pc/rejoindre", { code: cohA.code_acces, nom: SQLI });
check("nom avec injection SQL / HTML accepté comme simple texte", r.status === 200 || r.status === 201);
r = await A.call("GET", "/api/clients");
check("les tables existent toujours après l'injection", r.status === 200 && Array.isArray(r.data) && r.data.length === 1);
r = await C.call("GET", `/api/pc/inscriptions/${ins}/etat`);
check("le nom piégé est renvoyé tel quel (sans être exécuté côté serveur)", r.data?.inscription?.nom_affiche === SQLI);
r = await C.call("POST", "/api/pc/rejoindre", { code: "' OR '1'='1", nom: "Client X" });
check("code de cohorte piégé → simplement inconnu", r.status === 404);
r = await C.call("POST", `/api/pc/inscriptions/${ins}/passations`, { questionnaire_id: "qa-styles' OR 1=1 --" });
check("identifiant de questionnaire piégé → introuvable", r.status === 404);
const pr = await C.call("POST", `/api/pc/inscriptions/${ins}/passations`, { questionnaire_id: "qa-styles" });
const pid = pr.data.passation.id;
for (const bad of ["3", 3.5, null, [3], { v: 3 }, 999, -1, true]) {
  r = await C.call("PUT", `/api/pc/passations/${pid}/reponses`, { question_id: "qa-q01", valeur: bad });
  check(`réponse de type/valeur invalide (${JSON.stringify(bad)}) refusée`, r.status === 400, String(r.status));
}
r = await C.call("PATCH", `/api/clients/${cid}`, { __proto__: { admin: true }, coach_id: "autre", statut: "vip", email: "pirate@test.invalid", nom: "Piraté" });
check("un client ne peut pas modifier son profil sensible", r.status === 403 || r.status === 400 || (r.status === 200 && r.data?.nom !== "Piraté"));
r = await A.call("GET", "/api/clients");
check("coach_id et email du client inchangés", r.data[0].email === `atk-c-${run}@test.invalid`);

console.log("\n5. Accès à ce qui ne m'appartient pas (identifiants devinés)");
const fake = "00000000-0000-4000-8000-000000000000";
for (const [m, p] of [["GET", `/api/pc/inscriptions/${fake}/etat`], ["GET", `/api/pc/inscriptions/${fake}/journal`], ["GET", `/api/pc/cohortes/${fake}/apercu`], ["POST", `/api/pc/validations/${fake}/decider`]]) {
  r = await A.call(m, p, m === "POST" ? { valider: true } : undefined);
  check(`${m} ${p.replace(fake, ":id")} avec un faux identifiant → 404/403`, r.status === 404 || r.status === 403);
}
r = await B.call("GET", `/api/clients/${cid}/private-note`);
check("coach B ne lit pas la note privée du client de A", r.status === 404 || r.status === 403);
r = await C.call("GET", `/api/clients/${cid}/private-note`);
check("le client ne lit pas la note privée du coach sur lui", r.status === 403 || r.status === 404);
r = await B.call("POST", `/api/clients/${cid}/invite`);
check("coach B ne génère pas de lien pour le client de A", r.status === 404 || r.status === 403);
r = await B.call("PATCH", `/api/clients/${cid}`, { nom: "Piraté par B" });
check("coach B ne modifie pas le client de A", r.status === 404 || r.status === 403);

console.log("\n6. Fuites d'informations");
const dump = JSON.stringify([(await A.call("GET", "/api/clients")).text, (await C.call("GET", "/api/auth/me")).text, (await A.call("GET", "/api/auth/me")).text, (await anon.call("GET", `/api/verifier/AAAAAAAAAA`)).text]);
check("aucun mot de passe haché dans les réponses", !/pbkdf2|password_hash/.test(dump));
r = await anon.call("POST", "/api/auth/login", { email: `inconnu-${run}@test.invalid`, password: "xxxxxxxx" });
const r2 = await anon.call("POST", "/api/auth/login", { email: `atk-a-${run}@test.invalid`, password: "mauvais-mot-de-passe" });
check("même message pour compte inconnu et mauvais mot de passe", r.status === 401 && r2.status === 401 && r.data.error === r2.data.error);
r = await anon.call("GET", `/api/auth/invitation?token=${"a".repeat(43)}`);
check("faux lien d'activation → message neutre 404", r.status === 404);
r = await anon.call("POST", "/api/auth/activate", { token: token, password: pw, consent: true });
check("lien d'activation déjà utilisé ne marche plus", r.status === 404);
r = await anon.call("GET", "/api/pc/fiches");
check("contenus du parcours réservés aux connectés", r.status === 401);

console.log("\n7. Session");
const old = new S(); old.cookie = C.cookie;
await C.call("POST", "/api/auth/logout");
r = await old.call("GET", "/api/auth/me");
check("après déconnexion, l'ancien cookie ne donne plus accès", r.data?.role === null);
const fakeCookie = new S(); fakeCookie.cookie = "synchro_session=" + "A".repeat(43);
r = await fakeCookie.call("GET", "/api/pc/cohortes");
check("faux cookie de session → 401", r.status === 401);

if (LIMITES) {
  console.log("\n8. Blocages après trop d'essais (peut bloquer votre adresse 15 min sur /verifier)");
  let last;
  for (let i = 0; i < 35; i++) last = await anon.call("GET", `/api/verifier/ZZ${String(i).padStart(8, "0")}`);
  check("trop de codes d'attestation faux → 429", last.status === 429, String(last.status));
  if (process.env.CODE_COACH) {
    let rr;
    for (let i = 0; i < 7; i++) rr = await new S().call("POST", "/api/auth/signup-coach", { code: "mauvais-code", email: `x${i}-${run}@test.invalid`, password: pw, nom: "X" });
    check("trop de mauvais codes d'inscription → 429", rr.status === 429, String(rr.status));
    rr = await new S().call("POST", "/api/auth/signup-coach", { email: `y-${run}@test.invalid`, password: pw, nom: "Y" });
    check("inscription coach sans code refusée", rr.status === 403 || rr.status === 429);
  }
}

console.log(`\nRésultat : ${ok} réussis, ${ko} échecs`);
process.exit(ko ? 1 : 0);
