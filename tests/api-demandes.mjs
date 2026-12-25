// Tests des demandes de diagnostic (formulaire du site public).
// Usage : node tests/api-demandes.mjs <urlDeBase>   (CODE_COACH=... si le code d'inscription est exigé)
const BASE = process.argv[2] || "http://127.0.0.1:8787";
const run = Date.now().toString(36);
let ok = 0, ko = 0;
const check = (n, c, extra = "") => { if (c) { ok++; console.log("  ✓", n); } else { ko++; console.log("  ✗ ÉCHEC :", n, extra); } };

class S {
  cookie = "";
  constructor(ip) { this.ip = ip; }
  async call(method, path, body, headers = {}) {
    const res = await fetch(BASE + path, {
      method,
      headers: { "CF-Connecting-IP": "198.51.100.4", ...(body !== undefined ? { "Content-Type": "application/json" } : {}), ...(this.cookie ? { Cookie: this.cookie } : {}), ...headers },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const set = res.headers.get("set-cookie");
    if (set) this.cookie = set.split(";")[0];
    let data = null; try { data = await res.json(); } catch {}
    return { status: res.status, data };
  }
}
const visiteur = new S(), coach = new S(), client = new S(), coachB = new S();
const base = { profil: "entreprise", nom: "Awa Test", entreprise: "Atelier Test", fonction: "Gérante", telephone: "+225 07 00 00 00 01", email: "", domaines: ["organisation", "comptabilite"], message: "Nous manquons d'organisation.", consentement: true };

console.log("\n1. Envoi depuis le site public");
let r = await visiteur.call("POST", "/api/demandes", { ...base, nom: `Awa ${run}` });
check("demande entreprise acceptée (201)", r.status === 201, JSON.stringify(r.data));
r = await visiteur.call("POST", "/api/demandes", { profil: "solo", nom: `Koffi ${run}`, entreprise: "NE DOIT PAS ÊTRE GARDÉ", email: `solo-${run}@test.invalid`, domaines: ["productivite"], message: "", consentement: true });
check("demande solo acceptée", r.status === 201, JSON.stringify(r.data));
r = await visiteur.call("POST", "/api/demandes", { ...base, consentement: false });
check("sans consentement → refusée", r.status === 400);
r = await visiteur.call("POST", "/api/demandes", { ...base, telephone: "", email: "" });
check("sans téléphone ni email → refusée", r.status === 400);
r = await visiteur.call("POST", "/api/demandes", { ...base, entreprise: "" });
check("entreprise sans nom d'entreprise → refusée", r.status === 400);
r = await visiteur.call("POST", "/api/demandes", { ...base, profil: "autre" });
check("profil inconnu → refusé", r.status === 400);
r = await visiteur.call("POST", "/api/demandes", { ...base, domaines: ["organisation", "piratage"] });
check("domaine inconnu → refusé", r.status === 400);
r = await visiteur.call("POST", "/api/demandes", { ...base, domaines: "organisation" });
check("domaines pas en liste → refusé", r.status === 400);
r = await visiteur.call("POST", "/api/demandes", { ...base, message: "x".repeat(3001) });
check("message trop long → refusé", r.status === 400);
r = await visiteur.call("POST", "/api/demandes", { ...base, email: "pas-un-email" });
check("email invalide → refusé", r.status === 400);
r = await visiteur.call("POST", "/api/demandes", { ...base, nom: `ROBOT ${run}`, site_web: "http://spam.example" });
check("robot (piège rempli) : réponse « reçu » mais rien n'est enregistré", r.status === 201);
r = await visiteur.call("POST", "/api/demandes", base, { Origin: "https://site-pirate.example" });
check("envoi depuis un autre site → refusé", r.status === 403);

console.log("\n2. Lecture réservée au cabinet");
r = await visiteur.call("GET", "/api/demandes");
check("visiteur non connecté → 401", r.status === 401);
r = await coach.call("POST", "/api/auth/signup-coach", { code: process.env.CODE_COACH, email: `dem-coach-${run}@test.invalid`, password: "motdepasse-test-123", nom: "Consultant test" });
check("consultant créé", r.status === 201);
r = await coach.call("POST", "/api/clients", { nom: "Client D", email: `dem-client-${run}@test.invalid` });
const cid = r.data.id;
r = await coach.call("POST", `/api/clients/${cid}/invite`);
const token = new URL(r.data.url).searchParams.get("token");
await client.call("POST", "/api/auth/activate", { token, password: "motdepasse-test-123", consent: true });
r = await client.call("GET", "/api/demandes");
check("un client ne voit pas les demandes → 403", r.status === 403);

r = await coach.call("GET", "/api/demandes");
const mine = (r.data || []).filter((d) => d.nom.endsWith(run));
check("le consultant voit les demandes", r.status === 200 && mine.length === 2, JSON.stringify(mine.map((d) => d.nom)));
check("la demande du robot n'a pas été enregistrée", !(r.data || []).some((d) => d.nom === `ROBOT ${run}`));
const solo = mine.find((d) => d.profil === "solo");
const ent = mine.find((d) => d.profil === "entreprise");
check("solo : aucun nom d'entreprise conservé", solo && solo.entreprise === "" && solo.fonction === "");
check("domaines relus en liste", Array.isArray(ent?.domaines) && ent.domaines.join() === "organisation,comptabilite");
check("statut de départ « nouvelle »", ent?.statut === "nouvelle");

console.log("\n3. Suivi");
r = await coach.call("PATCH", `/api/demandes/${ent.id}`, { statut: "contactee", note: "Appel prévu jeudi" });
check("changer le statut et la note", r.status === 200 && r.data.statut === "contactee" && r.data.note === "Appel prévu jeudi");
r = await coach.call("PATCH", `/api/demandes/${ent.id}`, { statut: "validee" });
check("statut inconnu → refusé", r.status === 400);
r = await client.call("PATCH", `/api/demandes/${ent.id}`, { statut: "classee" });
check("un client ne peut pas modifier une demande", r.status === 403);
r = await client.call("DELETE", `/api/demandes/${ent.id}`);
check("un client ne peut pas supprimer une demande", r.status === 403);
r = await coach.call("PATCH", "/api/demandes/00000000-0000-4000-8000-000000000000", { statut: "classee" });
check("demande inexistante → 404", r.status === 404);
for (const d of mine) {
  r = await coach.call("DELETE", `/api/demandes/${d.id}`);
  check(`suppression de la demande de test (${d.profil})`, r.status === 200);
}

console.log("\n4. Limite anti-abus");
let last;
for (let i = 0; i < 4; i++) last = await new S().call("POST", "/api/demandes", { ...base, nom: `Flood ${i} ${run}` });
check("trop d'envois depuis la même adresse → 429", last.status === 429, String(last.status));
const flood = ((await coach.call("GET", "/api/demandes")).data || []).filter((d) => d.nom.startsWith("Flood") && d.nom.endsWith(run));
for (const d of flood) await coach.call("DELETE", `/api/demandes/${d.id}`);

console.log(`\nRésultat : ${ok} réussis, ${ko} échecs`);
process.exit(ko ? 1 : 0);
