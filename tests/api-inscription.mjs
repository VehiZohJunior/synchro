// Tests de l'auto-inscription du client : il crée son compte (« en attente »), l'espace reste fermé
// jusqu'à l'acceptation par la Tour de contrôle, puis acceptation / refus (migration 0013).
// Usage : node tests/api-inscription.mjs <urlDeBase>   (CODE_COACH=... si le code d'inscription est exigé)
const BASE = process.argv[2] || "http://127.0.0.1:8787";
const run = Date.now().toString(36);
const pw = "motdepasse-test-123";
const IP = "198.51.100.8"; // IP de test propre à ce fichier (limiteurs isolés, comme un vrai visiteur)
let ok = 0, ko = 0;
const check = (n, c, extra = "") => { if (c) { ok++; console.log("  ✓", n); } else { ko++; console.log("  ✗ ÉCHEC :", n, extra); } };

class S {
  cookie = "";
  async call(method, path, body) {
    const res = await fetch(BASE + path, {
      method,
      headers: { "CF-Connecting-IP": IP, ...(body !== undefined ? { "Content-Type": "application/json" } : {}), ...(this.cookie ? { Cookie: this.cookie } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const set = res.headers.get("set-cookie");
    if (set) this.cookie = set.split(";")[0];
    let data = null; try { data = await res.json(); } catch {}
    return { status: res.status, data };
  }
}

const inscription = (profilOuAutres) => ({ nom: "Client Insc", password: pw, consent: true, profil: "solo", ...profilOuAutres });

const A = new S(), anon = new S();

console.log("\nAuto-inscription du client — base :", BASE);

// Il faut au moins un consultant pour qu'une inscription soit possible (le client lui est rattaché).
let r = await A.call("POST", "/api/auth/signup-coach", { code: process.env.CODE_COACH, email: `insc-coach-${run}@test.invalid`, password: pw, nom: "Coach Insc" });
check("consultant de test créé", r.status === 201, `statut ${r.status}`);

console.log("\n1. Contrôles du formulaire d'inscription");
r = await anon.call("POST", "/api/auth/signup-client", inscription({ email: "" }));
check("email manquant → refusé", r.status === 400);
r = await anon.call("POST", "/api/auth/signup-client", inscription({ email: "pas-un-email" }));
check("email invalide → refusé", r.status === 400);
r = await anon.call("POST", "/api/auth/signup-client", inscription({ email: `insc-pw-${run}@test.invalid`, password: "court" }));
check("mot de passe trop court → refusé", r.status === 400);
r = await anon.call("POST", "/api/auth/signup-client", { nom: "X", email: `insc-nc-${run}@test.invalid`, password: pw, profil: "solo" });
check("consentement manquant → refusé", r.status === 400);
r = await anon.call("POST", "/api/auth/signup-client", inscription({ email: `insc-ent-${run}@test.invalid`, profil: "entreprise" }));
check("entreprise sans nom d'entreprise → refusé", r.status === 400);
r = await anon.call("POST", "/api/auth/signup-client", inscription({ email: `insc-dom-${run}@test.invalid`, domaines: ["piratage"] }));
check("domaine inconnu → refusé", r.status === 400);

console.log("\n2. Le client crée son compte : il naît « en attente »");
const C = new S();
const emailC = `insc-c-${run}@test.invalid`;
r = await C.call("POST", "/api/auth/signup-client", inscription({ email: emailC, focus: "remettre mes comptes en ordre", domaines: ["comptabilite", "leadership"] }));
check("inscription acceptée (201)", r.status === 201, `statut ${r.status}`);
check("rôle client renvoyé", r.data?.role === "client");
check("compte en attente de validation", r.data?.profile?.validation === "en_attente");
const cid = r.data?.profile?.id;
const ownerC = r.data?.profile?.coach_id;
check("rattaché à un consultant", !!ownerC);

r = await anon.call("POST", "/api/auth/signup-client", inscription({ email: emailC }));
check("même e-mail une 2e fois → refusé (409)", r.status === 409);

console.log("\n3. Tant qu'il n'est pas accepté, l'espace reste fermé");
r = await C.call("GET", `/api/clients/${cid}/compta`);
check("données du client inaccessibles (403)", r.status === 403);
r = await C.call("GET", "/api/auth/me");
check("mais il voit son propre statut", r.data?.role === "client" && r.data?.profile?.validation === "en_attente");
r = await C.call("POST", `/api/clients/${cid}/accepter`);
check("un client ne peut pas s'accepter lui-même", r.status === 401 || r.status === 403);

console.log("\n4. La Tour de contrôle accepte le compte");
r = await A.call("GET", "/api/clients");
const liste = Array.isArray(r.data) ? r.data : [];
const aPossede = liste.some((x) => x.id === cid);
if (aPossede) {
  check("le client en attente apparaît dans la liste du consultant", liste.find((x) => x.id === cid)?.validation === "en_attente");
  r = await A.call("POST", `/api/clients/${cid}/accepter`);
  check("acceptation → 200, compte accepté", r.status === 200 && r.data?.validation === "accepte", `statut ${r.status}`);
  r = await C.call("GET", `/api/clients/${cid}/compta`);
  check("après acceptation, l'espace s'ouvre (données accessibles)", r.status === 200, `statut ${r.status}`);
  r = await A.call("POST", `/api/clients/${cid}/accepter`);
  check("accepter une 2e fois → 409", r.status === 409);
  r = await A.call("DELETE", `/api/clients/${cid}`);
  check("supprimer un compte déjà accepté → refusé (409, passe par la console dev)", r.status === 409);
} else {
  // Le client s'est rattaché à un autre consultant (base de test partagée) : on vérifie l'isolation.
  r = await A.call("POST", `/api/clients/${cid}/accepter`);
  check("un consultant ne peut pas accepter le client d'un autre (404)", r.status === 404);
  r = await A.call("DELETE", `/api/clients/${cid}`);
  check("un consultant ne peut pas supprimer le client d'un autre (404)", r.status === 404);
}

console.log("\n5. Refus (suppression) d'une inscription en attente");
const C2 = new S();
const emailC2 = `insc-c2-${run}@test.invalid`;
r = await C2.call("POST", "/api/auth/signup-client", inscription({ email: emailC2 }));
const cid2 = r.data?.profile?.id;
check("2e inscription créée", r.status === 201 && !!cid2);
r = await A.call("GET", "/api/clients");
const aPossede2 = (Array.isArray(r.data) ? r.data : []).some((x) => x.id === cid2);
if (aPossede2) {
  r = await A.call("DELETE", `/api/clients/${cid2}`);
  check("refus → suppression (200)", r.status === 200);
  r = await anon.call("POST", "/api/auth/login", { email: emailC2, password: pw, espace: "client" });
  check("le compte refusé ne peut plus se connecter (401)", r.status === 401);
} else {
  r = await A.call("DELETE", `/api/clients/${cid2}`);
  check("isolation : pas de suppression du client d'un autre (404)", r.status === 404);
}

console.log("\n6. Garde-fous sur un client déjà accepté (créé par le consultant)");
r = await A.call("POST", "/api/clients", { nom: "Déjà accepté", email: `insc-acc-${run}@test.invalid`, profil: "solo" });
check("client créé par le consultant = accepté d'office", r.status === 201 && r.data?.validation === "accepte", `statut ${r.status}`);
const accId = r.data?.id;
r = await A.call("POST", `/api/clients/${accId}/accepter`);
check("accepter un client déjà accepté → 409", r.status === 409);
r = await A.call("DELETE", `/api/clients/${accId}`);
check("supprimer un client accepté via cette route → 409", r.status === 409);

console.log("\n7. Un compte en attente peut se connecter, mais reste gated");
const C3 = new S();
const emailC3 = `insc-c3-${run}@test.invalid`;
r = await C3.call("POST", "/api/auth/signup-client", inscription({ email: emailC3 }));
const cid3 = r.data?.profile?.id;
check("3e inscription créée (en attente)", r.status === 201 && r.data?.profile?.validation === "en_attente");
const C3b = new S();
r = await C3b.call("POST", "/api/auth/login", { email: emailC3, password: pw, espace: "client" });
check("connexion possible en attente (200)", r.status === 200, `statut ${r.status}`);
check("la connexion renvoie bien l'état « en attente »", r.data?.profile?.validation === "en_attente");
r = await C3b.call("GET", `/api/clients/${cid3}/compta`);
check("mais les données restent fermées (403)", r.status === 403);

console.log(`\nRésultat : ${ok} réussis, ${ko} échecs`);
process.exit(ko ? 1 : 0);
