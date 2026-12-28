// Tests de la console du cabinet : dossiers clients, plan d'action, séances, diagnostics, indicateurs.
// Usage : node tests/api-dossiers.mjs <urlDeBase>   (CODE_COACH=... si le code d'inscription est exigé)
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
      headers: { "CF-Connecting-IP": "198.51.100.5", ...(body !== undefined ? { "Content-Type": "application/json" } : {}), ...(this.cookie ? { Cookie: this.cookie } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const set = res.headers.get("set-cookie");
    if (set) this.cookie = set.split(";")[0];
    let data = null; try { data = await res.json(); } catch {}
    return { status: res.status, data };
  }
}
const A = new S(), B = new S(), CA = new S(), CB = new S(), anon = new S();
const signup = (s, l) => s.call("POST", "/api/auth/signup-coach", { code: process.env.CODE_COACH, email: `${l}-${run}@test.invalid`, password: pw, nom: `Consultant ${l}` });
async function clientFor(coach, sess, l, extra) {
  const r = await coach.call("POST", "/api/clients", { nom: `Client ${l}`, email: `${l}-${run}@test.invalid`, ...extra });
  const inv = await coach.call("POST", `/api/clients/${r.data.id}/invite`);
  await sess.call("POST", "/api/auth/activate", { token: new URL(inv.data.url).searchParams.get("token"), password: pw, consent: true });
  return r;
}
const dans = (jours) => new Date(Date.now() + jours * 86400000).toISOString();

console.log("\n1. Fiche client Entreprise / Entrepreneur solo");
await signup(A, "dos-a"); await signup(B, "dos-b");
let r = await clientFor(A, CA, "dos-ent", { profil: "entreprise", entreprise: "Boulangerie Test", fonction: "Gérant", secteur: "Commerce", domaines: ["organisation", "comptabilite"], focus: "Remettre la caisse en ordre", date_debut: "2026-12-22" });
check("client entreprise créé", r.status === 201 && r.data.profil === "entreprise" && r.data.entreprise === "Boulangerie Test", JSON.stringify(r.data));
check("domaines relus en liste", Array.isArray(r.data.domaines) && r.data.domaines.length === 2);
const cid = r.data.id;
const rb = await clientFor(B, CB, "dos-cb", { profil: "solo" });
const cidB = rb.data.id;
r = await A.call("POST", "/api/clients", { nom: "Solo", email: `dos-solo-${run}@test.invalid`, profil: "solo", entreprise: "NE PAS GARDER", fonction: "X" });
check("solo : nom d'entreprise jamais enregistré", r.status === 201 && r.data.entreprise === "" && r.data.fonction === "");
const soloId = r.data.id;
r = await A.call("POST", "/api/clients", { nom: "X", email: `dos-x-${run}@test.invalid`, profil: "entreprise" });
check("entreprise sans nom d'entreprise → refusé", r.status === 400);
r = await A.call("POST", "/api/clients", { nom: "X", email: `dos-y-${run}@test.invalid`, profil: "autre" });
check("profil inconnu → refusé", r.status === 400);
r = await A.call("POST", "/api/clients", { nom: "X", email: `dos-z-${run}@test.invalid`, domaines: ["piratage"] });
check("domaine inconnu → refusé", r.status === 400);
r = await A.call("PATCH", `/api/clients/${soloId}`, { entreprise: "Tentative" });
check("solo : impossible d'ajouter un nom d'entreprise après coup", r.status === 200 && r.data.entreprise === "");
r = await A.call("PATCH", `/api/clients/${cid}`, { secteur: "Boulangerie", domaines: ["organisation", "gestion"] });
check("modifier secteur et domaines", r.status === 200 && r.data.secteur === "Boulangerie" && r.data.domaines.join() === "organisation,gestion");
r = await CA.call("PATCH", `/api/clients/${cid}`, { profil: "solo" });
check("le client ne peut pas changer son profil", r.status === 400 || r.status === 403);

console.log("\n2. Créer un dossier depuis une demande du site");
await anon.call("POST", "/api/demandes", { profil: "entreprise", nom: `Dem ${run}`, entreprise: "Atelier", email: `dem-${run}@test.invalid`, domaines: ["gestion"], consentement: true });
const dem = ((await A.call("GET", "/api/demandes")).data || []).find((d) => d.nom === `Dem ${run}`);
r = await A.call("POST", "/api/clients", { nom: dem.nom, email: dem.email, profil: "entreprise", entreprise: dem.entreprise, demande_id: dem.id });
check("dossier créé depuis la demande", r.status === 201 && r.data.demande_id === dem.id);
const dem2 = ((await A.call("GET", "/api/demandes")).data || []).find((d) => d.id === dem.id);
check("la demande passe en « accompagnée »", dem2?.statut === "accompagnee");
await A.call("DELETE", `/api/demandes/${dem.id}`);
r = await A.call("POST", "/api/clients", { nom: "X", email: `dos-w-${run}@test.invalid`, demande_id: "inexistante" });
check("demande d'origine inexistante → refusé", r.status === 400);

console.log("\n3. Plan d'action");
r = await A.call("POST", `/api/clients/${cid}/actions`, { titre: "Classer les factures de novembre", domaine: "comptabilite", responsable: "client", echeance: "2026-01-05", priorite: "haute" });
check("action créée", r.status === 201 && r.data.statut === "a_faire");
const act = r.data.id;
r = await A.call("POST", `/api/clients/${cid}/actions`, { titre: "Action en retard", echeance: "2020-01-01" });
const actRetard = r.data.id;
for (const [label, body] of [["échéance invalide", { titre: "x", echeance: "05/01/2026" }], ["responsable inconnu", { titre: "x", responsable: "voisin" }], ["domaine inconnu", { titre: "x", domaine: "piratage" }], ["sans titre", { titre: "" }], ["priorité inconnue", { titre: "x", priorite: "urgente" }]]) {
  r = await A.call("POST", `/api/clients/${cid}/actions`, body);
  check(`action : ${label} → refusée`, r.status === 400);
}
r = await CA.call("GET", `/api/clients/${cid}/actions`);
check("le client voit son plan d'action", r.status === 200 && r.data.length === 2);
r = await CA.call("PATCH", `/api/actions/${act}`, { statut: "fait" });
check("le client peut cocher son action", r.status === 200 && r.data.statut === "fait" && !!r.data.done_at);
r = await CA.call("PATCH", `/api/actions/${act}`, { titre: "Modifié par le client" });
check("le client ne peut pas modifier le texte d'une action", r.status === 403);
r = await CA.call("POST", `/api/clients/${cid}/actions`, { titre: "Action ajoutée par le client" });
check("le client ne peut pas créer d'action", r.status === 403);
r = await CA.call("DELETE", `/api/actions/${act}`);
check("le client ne peut pas supprimer d'action", r.status === 403);
r = await A.call("GET", `/api/clients/${cidB}/actions`);
check("consultant A ne voit pas le plan du client de B", r.status === 404);
r = await A.call("POST", `/api/clients/${cidB}/seances`, { debut: "2027-01-10T10:00" });
check("consultant A ne planifie pas de séance chez le client de B", r.status === 404);
r = await CB.call("GET", `/api/clients/${cid}/indicateurs`);
check("un client ne voit pas les indicateurs d'un autre client", r.status === 403 || r.status === 404);
r = await B.call("GET", `/api/clients/${cid}/actions`);
check("consultant B ne voit pas le plan du client de A", r.status === 404);
r = await B.call("PATCH", `/api/actions/${act}`, { statut: "a_faire" });
check("consultant B ne modifie pas une action du client de A", r.status === 404);
r = await CB.call("PATCH", `/api/actions/${act}`, { statut: "a_faire" });
check("un autre client ne modifie pas cette action", r.status === 404);
r = await A.call("PATCH", `/api/actions/${act}`, { statut: "en_cours" });
check("repasser en cours efface la date de fin", r.status === 200 && r.data.done_at === null);

console.log("\n4. Séances");
const debutFutur = dans(3).slice(0, 11) + "14:30";
r = await A.call("POST", `/api/clients/${cid}/seances`, { debut: debutFutur, duree_min: 90, mode: "visio", objet: "Point sur la trésorerie" });
check("séance planifiée", r.status === 201 && r.data.statut === "prevue");
const seance = r.data.id;
let fiche = (await A.call("GET", "/api/clients")).data.find((c) => c.id === cid);
check("la fiche affiche la prochaine séance", fiche.prochaine_seance !== "Non planifiée" && /14:30/.test(fiche.prochaine_seance), fiche.prochaine_seance);
r = await A.call("POST", `/api/clients/${cid}/seances`, { debut: dans(-2).slice(0, 11) + "09:00", objet: "Séance passée" });
const seancePassee = r.data.id;
for (const [label, body] of [["date invalide", { debut: "demain 14h" }], ["durée invalide", { debut: debutFutur, duree_min: 0 }], ["mode inconnu", { debut: debutFutur, mode: "pigeon" }]]) {
  r = await A.call("POST", `/api/clients/${cid}/seances`, body);
  check(`séance : ${label} → refusée`, r.status === 400);
}
r = await A.call("GET", "/api/console/apercu");
check("aperçu : séance à venir listée", r.status === 200 && r.data.seances_a_venir.some((s) => s.id === seance));
check("aperçu : séance passée à clôturer", r.data.seances_a_cloturer.some((s) => s.id === seancePassee));
check("aperçu : action en retard listée", r.data.actions_en_retard.some((a) => a.id === actRetard));
const agActivite = globalThis.crypto.randomUUID();
r = await CA.call("PUT", `/api/clients/${cid}/activites/${agActivite}`, { titre: "Relire la caisse (agenda)", date: dans(-3).slice(0, 10), rappel_jours_avant: 0 });
check("activité d'agenda en retard créée par le client", r.status === 201);
r = await A.call("GET", "/api/console/apercu");
check("aperçu : agenda des clients listé", Array.isArray(r.data.agenda) && r.data.agenda.some((x) => x.id === agActivite));
r = await A.call("PATCH", `/api/seances/${seancePassee}`, { statut: "faite", compte_rendu: "Caisse comptée chaque soir. Prochaine étape : fichier des dépenses." });
check("séance clôturée avec compte rendu", r.status === 200 && r.data.statut === "faite");
fiche = (await A.call("GET", "/api/clients")).data.find((c) => c.id === cid);
check("la fiche affiche la dernière séance", fiche.derniere_seance !== "Jamais", fiche.derniere_seance);
r = await CA.call("GET", `/api/clients/${cid}/seances`);
check("le client voit ses séances et le compte rendu", r.status === 200 && r.data.some((s) => s.compte_rendu.startsWith("Caisse")));
r = await CA.call("PATCH", `/api/seances/${seance}`, { statut: "annulee" });
check("le client ne peut pas modifier une séance", r.status === 403);
r = await B.call("GET", `/api/clients/${cid}/seances`);
check("consultant B ne voit pas les séances du client de A", r.status === 404);
r = await B.call("DELETE", `/api/seances/${seance}`);
check("consultant B ne supprime pas une séance du client de A", r.status === 404);
r = await B.call("GET", "/api/console/apercu");
check("l'aperçu de B ne montre rien du client de A", r.status === 200 && !r.data.seances_a_venir.some((s) => s.client_id === cid) && !r.data.actions_en_retard.some((a) => a.client_id === cid) && !r.data.agenda.some((x) => x.client_id === cid));
r = await CA.call("GET", "/api/console/apercu");
check("un client n'a pas accès à l'aperçu de la console", r.status === 403);

console.log("\n5. Diagnostics");
const evals = { organisation: { note: 2, constat: "Personne ne sait qui ouvre la boutique." }, comptabilite: { note: 1, constat: "Aucune pièce classée." } };
r = await A.call("POST", `/api/clients/${cid}/diagnostics`, { titre: "Diagnostic initial", date: "2026-12-22", evaluations: evals, synthese: "Priorité : la caisse.", partage: false });
check("diagnostic initial créé (non partagé)", r.status === 201 && r.data.partage === false && r.data.evaluations.comptabilite.note === 1);
const diag = r.data.id;
for (const [label, ev] of [["note 6", { organisation: { note: 6 } }], ["note 2.5", { organisation: { note: 2.5 } }], ["note texte", { organisation: { note: "2" } }], ["domaine inconnu", { piratage: { note: 3 } }], ["liste au lieu d'objet", [1, 2]]]) {
  r = await A.call("POST", `/api/clients/${cid}/diagnostics`, { titre: "x", date: "2026-12-22", evaluations: ev });
  check(`diagnostic : ${label} → refusé`, r.status === 400);
}
r = await CA.call("GET", `/api/clients/${cid}/diagnostics`);
check("diagnostic non partagé invisible pour le client", r.status === 200 && r.data.length === 0);
r = await A.call("PATCH", `/api/diagnostics/${diag}`, { partage: true });
check("partager le diagnostic", r.status === 200 && r.data.partage === true);
r = await CA.call("GET", `/api/clients/${cid}/diagnostics`);
check("diagnostic partagé visible pour le client", r.status === 200 && r.data.length === 1);
r = await CA.call("PATCH", `/api/diagnostics/${diag}`, { synthese: "Modifié par le client" });
check("le client ne peut pas modifier le diagnostic", r.status === 403);
r = await B.call("GET", `/api/clients/${cid}/diagnostics`);
check("consultant B ne voit pas le diagnostic", r.status === 404);
r = await CB.call("PATCH", `/api/diagnostics/${diag}`, { partage: false });
check("un autre client ne touche pas au diagnostic", r.status === 404);

console.log("\n6. Indicateurs de résultats");
r = await A.call("POST", `/api/clients/${cid}/indicateurs`, { nom: "Écart de caisse mensuel", unite: "FCFA", sens: "baisse", valeur_depart: 150000, valeur_cible: 10000 });
check("indicateur créé", r.status === 201 && r.data.valeur_depart === 150000);
const ind = r.data.id;
r = await A.call("POST", `/api/clients/${cid}/indicateurs`, { nom: "x", valeur_depart: "beaucoup" });
check("valeur non numérique → refusée", r.status === 400);
r = await A.call("POST", `/api/clients/${cid}/indicateurs`, { nom: "x", valeur_depart: 1, sens: "diagonale" });
check("sens inconnu → refusé", r.status === 400);
r = await A.call("POST", `/api/indicateurs/${ind}/mesures`, { date: "2026-12-29", valeur: "80000,5", note: "Après une semaine" });
check("mesure ajoutée (virgule acceptée)", r.status === 201 && r.data.valeur === 80000.5);
const mes = r.data.id;
r = await A.call("POST", `/api/indicateurs/${ind}/mesures`, { date: "hier", valeur: 1 });
check("mesure : date invalide → refusée", r.status === 400);
r = await CA.call("GET", `/api/clients/${cid}/indicateurs`);
check("le client voit ses indicateurs et mesures", r.status === 200 && r.data[0].mesures.length === 1);
r = await CA.call("POST", `/api/indicateurs/${ind}/mesures`, { date: "2026-12-30", valeur: 1 });
check("le client ne peut pas ajouter de mesure", r.status === 403);
r = await B.call("DELETE", `/api/mesures/${mes}`);
check("consultant B ne supprime pas une mesure du client de A", r.status === 404);
r = await B.call("PATCH", `/api/indicateurs/${ind}`, { nom: "piraté" });
check("consultant B ne modifie pas l'indicateur", r.status === 404);
r = await A.call("DELETE", `/api/mesures/${mes}`);
check("le consultant supprime une mesure", r.status === 200);
r = await A.call("DELETE", `/api/indicateurs/${ind}`);
check("le consultant supprime l'indicateur", r.status === 200);

console.log("\n7. Non connecté");
for (const p of [`/api/clients/${cid}/actions`, `/api/clients/${cid}/seances`, `/api/clients/${cid}/diagnostics`, `/api/clients/${cid}/indicateurs`, "/api/console/apercu"]) {
  r = await anon.call("GET", p);
  check(`GET ${p.replace(cid, ":id")} sans connexion → 401`, r.status === 401);
}

console.log(`\nRésultat : ${ok} réussis, ${ko} échecs`);
process.exit(ko ? 1 : 0);
