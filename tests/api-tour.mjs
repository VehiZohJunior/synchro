// Tests de la Tour de contrôle : console dev (veille, dépannage, modification, suppression)
// et résultats de tous les clients (espace admin). Un client ne doit jamais atteindre ces routes.
// Usage : node tests/api-tour.mjs <urlDeBase>   (CODE_COACH=... si le code d'inscription est exigé)
const BASE = process.argv[2] || "http://127.0.0.1:8787";
const run = Date.now().toString(36);
const pw = "motdepasse-test-123";
let ok = 0, ko = 0;
const check = (n, c, extra = "") => { if (c) { ok++; console.log("  ✓", n); } else { ko++; console.log("  ✗ ÉCHEC :", n, extra); } };

class S {
  cookie = "";
  async call(method, path, body) {
    const res = await fetch(BASE + path, {
      method,
      headers: { "CF-Connecting-IP": "198.51.100.6", ...(body !== undefined ? { "Content-Type": "application/json" } : {}), ...(this.cookie ? { Cookie: this.cookie } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const set = res.headers.get("set-cookie");
    if (set) this.cookie = set.split(";")[0];
    let data = null; try { data = await res.json(); } catch {}
    return { status: res.status, data };
  }
}
const A = new S(), B = new S(), CA = new S(), CA2 = new S(), anon = new S();
const signup = (s, l) => s.call("POST", "/api/auth/signup-coach", { code: process.env.CODE_COACH, email: `${l}-${run}@test.invalid`, password: pw, nom: `Consultant ${l}` });
const lien = async (coach, id) => new URL((await coach.call("POST", `/api/clients/${id}/invite`)).data.url).searchParams.get("token");

console.log("\n1. Mise en place");
await signup(A, "tour-a"); await signup(B, "tour-b");
const emailC = `tour-c-${run}@test.invalid`;
let r = await A.call("POST", "/api/clients", { nom: `Kader ${run}`, email: emailC, profil: "entreprise", entreprise: "Atelier Test", domaines: ["gestion"] });
const cid = r.data.id;
await CA.call("POST", "/api/auth/activate", { token: await lien(A, cid), password: pw, consent: true });
r = await CA.call("GET", "/api/auth/me");
check("le client est connecté", r.data?.role === "client");
check("la dernière connexion n'est pas encore remplie (activation)", r.data.profile.derniere_connexion === null);
r = await CA2.call("POST", "/api/auth/login", { email: emailC, password: pw });
check("connexion du client par mot de passe", r.status === 200);
r = await B.call("POST", "/api/clients", { nom: "Client de B", email: `tour-cb-${run}@test.invalid` });
const cidB = r.data.id;

console.log("\n2. Un client ou un visiteur ne voit pas la console");
for (const p of ["/api/dev/etat", "/api/dev/clients", `/api/dev/clients/${cid}`]) {
  r = await CA.call("GET", p);
  check(`client : GET ${p.replace(cid, ":id")} → 404 (comme une adresse inconnue)`, r.status === 404);
  r = await anon.call("GET", p);
  check(`visiteur : GET ${p.replace(cid, ":id")} → 404`, r.status === 404);
}
r = await CA.call("POST", `/api/dev/clients/${cid}/reveil`);
check("client : ne peut pas se sortir lui-même de veille", r.status === 404);
r = await CA.call("GET", "/api/console/resultats");
check("client : pas d'accès aux résultats du cabinet", r.status === 403);
r = await CA.call("GET", "/api/auth/me");
check("la fiche du client ne contient pas le motif de veille", !("veille_motif" in r.data.profile));

console.log("\n2 bis. Chaque porte n'ouvre que son espace");
r = await new S().call("POST", "/api/auth/login", { email: emailC, password: pw, espace: "tour" });
check("un client ne passe pas par la porte de la tour (même message qu'un mauvais mot de passe)", r.status === 401 && r.data.error === "Email ou mot de passe incorrect.");
r = await new S().call("POST", "/api/auth/login", { email: `tour-a-${run}@test.invalid`, password: pw, espace: "client" });
check("le consultant n'entre pas par la porte client", r.status === 401);
r = await new S().call("POST", "/api/auth/login", { email: `tour-a-${run}@test.invalid`, password: pw, espace: "tour" });
check("le consultant entre par la porte de la tour", r.status === 200 && r.data.role === "coach");
r = await new S().call("POST", "/api/auth/login", { email: emailC, password: pw, espace: "client" });
check("le client entre par la porte client", r.status === 200 && r.data.role === "client");

console.log("\n3. Veille technique");
r = await A.call("GET", "/api/dev/etat");
check("état du système", r.status === 200 && r.data.base.ok === true && typeof r.data.base.latence_ms === "number");
check("comptes comptés pour ce consultant seulement", r.data.comptes.clients === 1);
check("liste des migrations", Array.isArray(r.data.migrations) && r.data.migrations.some((x) => /0006/.test(x.name)));
r = await A.call("GET", "/api/dev/clients");
const fiche = r.data.find((c) => c.id === cid);
check("vue technique du client", fiche && fiche.sessions_actives >= 2 && fiche.activated_at && fiche.derniere_connexion);
check("aucun client d'un autre consultant", !r.data.some((c) => c.id === cidB));

console.log("\n4. Dépannage");
await A.call("POST", `/api/dev/clients/${cid}/debloquer`);
for (let i = 0; i < 2; i++) await anon.call("POST", "/api/auth/login", { email: emailC, password: "mauvais-mot-de-passe" });
r = await A.call("GET", "/api/dev/clients");
check("échecs de connexion récents visibles", r.data.find((c) => c.id === cid).echecs_recents === 2);
r = await A.call("POST", `/api/dev/clients/${cid}/debloquer`);
check("débloquer les connexions", r.status === 200);
r = await A.call("GET", "/api/dev/clients");
check("plus d'échecs après déblocage", r.data.find((c) => c.id === cid).echecs_recents === 0);
r = await A.call("POST", `/api/dev/clients/${cid}/reparer`);
check("réparer le dossier", r.status === 200 && Array.isArray(r.data.corrections) && r.data.corrections.length >= 1);
r = await A.call("POST", `/api/dev/clients/${cid}/deconnecter`);
check("déconnecter le client partout", r.status === 200);
r = await CA.call("GET", "/api/auth/me");
check("la session du client est fermée", r.data.role === null);
r = await B.call("POST", `/api/dev/clients/${cid}/deconnecter`);
check("consultant B ne dépanne pas le client de A", r.status === 404);

console.log("\n5. Mise en veille");
await CA.call("POST", "/api/auth/login", { email: emailC, password: pw });
r = await A.call("POST", `/api/dev/clients/${cid}/veille`, { motif: "Impayé de décembre" });
check("mettre en veille", r.status === 200 && r.data.en_veille === true);
r = await CA.call("GET", "/api/auth/me");
check("la session en cours est coupée", r.data.role === null);
r = await CA.call("POST", "/api/auth/login", { email: emailC, password: pw });
check("connexion refusée avec un message neutre", r.status === 403 && /suspendu/.test(r.data.error || r.data.message || JSON.stringify(r.data)) && !/console|veille|tour/i.test(JSON.stringify(r.data)));
r = await CA.call("POST", "/api/auth/login", { email: emailC, password: "mauvais-mot-de-passe" });
check("mauvais mot de passe : même réponse qu'avant (rien ne trahit la veille)", r.status === 401);
r = await A.call("POST", `/api/clients/${cid}/invite`);
check("pas de lien d'accès pendant la veille", r.status === 409);
r = await A.call("GET", "/api/dev/clients");
check("motif et date de veille visibles dans la console", r.data.find((c) => c.id === cid).veille_motif === "Impayé de décembre");
r = await A.call("POST", `/api/dev/clients/${cid}/reveil`);
check("sortir de veille", r.status === 200 && r.data.en_veille === false);
r = await CA.call("POST", "/api/auth/login", { email: emailC, password: pw });
check("le client peut de nouveau se connecter", r.status === 200);

console.log("\n6. Modifier le compte");
const nouvelEmail = `tour-c2-${run}@test.invalid`;
r = await A.call("PATCH", `/api/dev/clients/${cid}`, { email: nouvelEmail, telephone: "+225 01 02 03 04 05" });
check("changer l'email de connexion", r.status === 200 && r.data.email === nouvelEmail);
r = await A.call("PATCH", `/api/dev/clients/${cid}`, { email: `tour-a-${run}@test.invalid` });
check("email déjà pris → refusé", r.status === 409);
r = await A.call("PATCH", `/api/dev/clients/${cid}`, { email: "pas-un-email" });
check("email invalide → refusé", r.status === 400);
r = await new S().call("POST", "/api/auth/login", { email: nouvelEmail, password: pw });
check("connexion avec le nouvel email", r.status === 200);
r = await B.call("PATCH", `/api/dev/clients/${cid}`, { nom: "Piraté" });
check("consultant B ne modifie pas le client de A", r.status === 404);

console.log("\n7. Résultats de tous les clients (espace admin)");
await A.call("POST", `/api/clients/${cid}/actions`, { titre: "Faire l'inventaire" });
const act = (await A.call("POST", `/api/clients/${cid}/actions`, { titre: "Action en retard", echeance: "2020-01-01" })).data;
await CA.call("PATCH", `/api/actions/${act.id}`, { statut: "fait" });
await A.call("POST", `/api/clients/${cid}/diagnostics`, { titre: "Initial", date: "2026-12-01", evaluations: { gestion: { note: 2 }, organisation: { note: 1 } } });
await A.call("POST", `/api/clients/${cid}/diagnostics`, { titre: "Étape", date: "2026-12-20", evaluations: { gestion: { note: 4 }, organisation: { note: 3 } } });
const ind = (await A.call("POST", `/api/clients/${cid}/indicateurs`, { nom: "CA mensuel", unite: "FCFA", valeur_depart: 100, valeur_cible: 200 })).data;
await A.call("POST", `/api/indicateurs/${ind.id}/mesures`, { date: "2026-12-21", valeur: 150 });
r = await A.call("GET", "/api/console/resultats");
const res = r.data.find((x) => x.client_id === cid);
check("résultats du client", r.status === 200 && res);
check("actions : 1 faite sur 2", res.actions.total === 2 && res.actions.faites === 1);
check("diagnostic : moyenne 1,5 → 3,5", res.diagnostic.moyenne_depart === 1.5 && res.diagnostic.moyenne_actuelle === 3.5);
check("indicateur : 50 % du chemin", res.indicateurs[0].progression === 50 && res.indicateurs[0].valeur_actuelle === 150);
r = await B.call("GET", "/api/console/resultats");
check("consultant B ne voit pas les résultats du client de A", !r.data.some((x) => x.client_id === cid));

console.log("\n8. Suppression");
r = await A.call("DELETE", `/api/dev/clients/${cid}`, { confirmation: "Mauvais nom" });
check("suppression refusée sans le nom exact", r.status === 400);
r = await B.call("DELETE", `/api/dev/clients/${cid}`, { confirmation: `Kader ${run}` });
check("consultant B ne supprime pas le client de A", r.status === 404);
r = await A.call("DELETE", `/api/dev/clients/${cid}`, { confirmation: `Kader ${run}` });
check("suppression avec le nom exact", r.status === 200);
r = await A.call("GET", `/api/clients/${cid}/actions`);
check("le dossier a disparu", r.status === 404);
r = await A.call("GET", `/api/indicateurs/${ind.id}/mesures`);
r = await new S().call("POST", "/api/auth/login", { email: nouvelEmail, password: pw });
check("le compte ne peut plus se connecter", r.status === 401);

console.log(`\nRésultat : ${ok} réussis, ${ko} échecs`);
process.exit(ko ? 1 : 0);
