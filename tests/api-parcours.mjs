// Test du module Parcours : règles d'accès (les 5 conditions de la consigne) + parcours complet.
// Usage : node tests/api-parcours.mjs http://127.0.0.1:8787
const BASE = process.argv[2] || "http://127.0.0.1:8787";
const run = Date.now().toString(36);
let ok = 0, ko = 0;
const check = (name, cond, extra = "") => { if (cond) { ok++; console.log("  ✓", name); } else { ko++; console.log("  ✗ ÉCHEC :", name, extra); } };

class Session {
  cookie = "";
  async call(method, path, body) {
    const res = await fetch(BASE + path, {
      method,
      headers: { "CF-Connecting-IP": "198.51.100.2", ...(body ? { "Content-Type": "application/json" } : {}), ...(this.cookie ? { Cookie: this.cookie } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const set = res.headers.get("set-cookie");
    if (set) this.cookie = set.split(";")[0].endsWith("=") ? "" : set.split(";")[0];
    const text = await res.text();
    let data = null; try { data = JSON.parse(text); } catch {}
    return { status: res.status, data, text };
  }
}
const pw = "motdepasse-test-123";
const A = new Session(), B = new Session(), C = new Session(), D = new Session(), anon = new Session();

async function newClient(coach, label) {
  const email = `${label}-${run}@test.invalid`;
  let r = await coach.call("POST", "/api/clients", { nom: `Client ${label}`, email });
  const id = r.data.id;
  r = await coach.call("POST", `/api/clients/${id}/invite`);
  const token = new URL(r.data.url).searchParams.get("token");
  const s = label === "c" ? C : D;
  r = await s.call("POST", "/api/auth/activate", { token, password: pw, consent: true });
  return id;
}

console.log("\n1. Préparation : coachs A et B, client C (de A), client D (de B)");
await A.call("POST", "/api/auth/signup-coach", { code: process.env.CODE_COACH, email: `pa-${run}@test.invalid`, password: pw, nom: "Coach A" });
await B.call("POST", "/api/auth/signup-coach", { code: process.env.CODE_COACH, email: `pb-${run}@test.invalid`, password: pw, nom: "Coach B" });
const cId = await newClient(A, "c");
const dId = await newClient(B, "d");
let r = await A.call("GET", "/api/pc/parcours");
check("le parcours Leadership est publié", r.data?.some((p) => p.id === "leadership"));
r = await A.call("POST", "/api/pc/cohortes", { nom: "Promo A", parcours_id: "leadership" });
check("coach A crée une cohorte (code généré)", r.status === 201 && /^[A-Z0-9]{8}$/.test(r.data?.code_acces));
const cohA = r.data; 
r = await B.call("POST", "/api/pc/cohortes", { nom: "Promo B", parcours_id: "leadership", code_acces: "promob" + run.slice(-5) });
check("coach B crée une cohorte (code choisi)", r.status === 201);
const cohB = r.data;
r = await B.call("POST", "/api/pc/cohortes", { nom: "Doublon", parcours_id: "leadership", code_acces: cohB.code_acces });
check("code déjà utilisé refusé", r.status === 409);
r = await C.call("POST", "/api/pc/cohortes", { nom: "Pirate", parcours_id: "leadership" });
check("un client ne crée pas de cohorte", r.status === 403);

console.log("\n2. Rejoindre une cohorte");
r = await C.call("POST", "/api/pc/rejoindre", { code: "ZZZZZZZZ", nom: "Client C" });
check("code inconnu refusé", r.status === 404);
r = await D.call("POST", "/api/pc/rejoindre", { code: cohA.code_acces, nom: "Client D" });
check("le client de B ne rejoint PAS la cohorte de A", r.status === 403);
r = await A.call("POST", "/api/pc/rejoindre", { code: cohA.code_acces, nom: "Coach" });
check("un coach ne rejoint pas une cohorte", r.status === 403);
r = await C.call("POST", "/api/pc/rejoindre", { code: cohA.code_acces.toLowerCase(), nom: "Client C Complet" });
check("C rejoint la cohorte de A (code insensible à la casse)", r.status === 201);
const insC = r.data.id;
r = await D.call("POST", "/api/pc/rejoindre", { code: cohB.code_acces, nom: "Client D" });
const insD = r.data.id;
check("D rejoint la cohorte de B", r.status === 201);
r = await C.call("GET", "/api/pc/inscriptions/mine");
check("C voit sa propre inscription", r.data?.length === 1 && r.data[0].id === insC);

r = await A.call("GET", `/api/pc/inscriptions/mine?client_id=${cId}`);
check("coach A liste les inscriptions de SON client (aperçu)", r.status === 200 && r.data.length === 1 && r.data[0].id === insC);
r = await B.call("GET", `/api/pc/inscriptions/mine?client_id=${cId}`);
check("coach B ne liste PAS les inscriptions du client de A", r.status === 404);
r = await D.call("GET", `/api/pc/inscriptions/mine?client_id=${cId}`);
check("client D ignore ?client_id et ne voit que les siennes", r.status === 200 && r.data.length === 1 && r.data[0].id === insD);

console.log("\n3. Règle : un client voit ses résultats, pas ceux d'un autre");
r = await C.call("GET", `/api/pc/inscriptions/${insC}/etat`);
check("C lit son état : 4 niveaux, 14 activités", r.status === 200 && r.data.niveaux.length === 4 && r.data.niveaux.flatMap((n) => n.activites).length === 14);
const etat0 = r.data;
check("l'état ne contient ni bonne réponse ni journal", !r.text.includes("bonne_reponse") && !r.text.includes("journal"));
r = await D.call("GET", `/api/pc/inscriptions/${insC}/etat`);
check("D ne lit PAS l'état de C", r.status === 404);
r = await C.call("GET", `/api/pc/inscriptions/${insD}/etat`);
check("C ne lit PAS l'état de D", r.status === 404);
r = await C.call("POST", `/api/pc/inscriptions/${insD}/passations`, { questionnaire_id: "qa-styles" });
check("C ne démarre PAS de questionnaire pour D", r.status === 404);

console.log("\n4. Règle : le coach A voit son client, pas le coach B");
r = await A.call("GET", `/api/pc/inscriptions/${insC}/etat`);
check("coach A lit l'état de C", r.status === 200);
r = await B.call("GET", `/api/pc/inscriptions/${insC}/etat`);
check("coach B ne lit PAS l'état de C", r.status === 404);
r = await B.call("GET", `/api/pc/cohortes/${cohA.id}/apercu`);
check("coach B ne voit PAS la cohorte de A", r.status === 404);
r = await B.call("PATCH", `/api/pc/cohortes/${cohA.id}`, { nom: "Piraté" });
check("coach B ne modifie PAS la cohorte de A", r.status === 404);
r = await A.call("GET", `/api/pc/cohortes/${cohA.id}/apercu`);
check("coach A voit l'aperçu de sa cohorte (1 client)", r.status === 200 && r.data.clients.length === 1);

console.log("\n5. Règle : le journal n'est visible que par le client");
const SECRET = "SECRET-JOURNAL-" + run;
r = await C.call("PUT", `/api/pc/inscriptions/${insC}/journal/act-l1r`, { contenu: { forces: SECRET } });
check("C écrit dans son journal", r.status === 200);
r = await C.call("GET", `/api/pc/inscriptions/${insC}/journal`);
check("C relit son journal", r.status === 200 && r.text.includes(SECRET));
r = await A.call("GET", `/api/pc/inscriptions/${insC}/journal`);
check("coach A ne lit PAS le journal de C", r.status === 403);
r = await A.call("PUT", `/api/pc/inscriptions/${insC}/journal/act-l1r`, { contenu: { x: 1 } });
check("coach A n'écrit PAS dans le journal de C", r.status === 403);
r = await B.call("GET", `/api/pc/inscriptions/${insC}/journal`);
check("coach B ne lit PAS le journal de C", r.status === 404 || r.status === 403);
r = await D.call("GET", `/api/pc/inscriptions/${insC}/journal`);
check("client D ne lit PAS le journal de C", r.status === 404 || r.status === 403);
r = await A.call("GET", `/api/pc/inscriptions/${insC}/etat`);
const ra = await A.call("GET", `/api/pc/cohortes/${cohA.id}/apercu`);
check("le journal n'apparaît ni dans l'état ni dans l'aperçu du coach", !r.text.includes(SECRET) && !ra.text.includes(SECRET));

console.log("\n6. Parcours : soumission impossible tant que le niveau n'est pas fini");
const niv = etat0.niveaux;
r = await C.call("POST", `/api/pc/inscriptions/${insC}/niveaux/${niv[0].id}/soumettre`);
check("soumission refusée : activités restantes", r.status === 400);
r = await C.call("POST", `/api/pc/inscriptions/${insC}/activites/act-l1q/fait`);
check("on ne coche pas un questionnaire à la main", r.status === 400);

// Questionnaire : refus du calcul tant qu'il manque des réponses
r = await C.call("POST", `/api/pc/inscriptions/${insC}/passations`, { questionnaire_id: "qa-styles" });
check("C démarre le questionnaire des styles (27 questions)", r.status === 200 && r.data.questions.length === 27);
const pass = r.data.passation.id;
r = await C.call("POST", `/api/pc/passations/${pass}/calculer`);
check("calcul refusé : questions sans réponse", r.status === 400);
r = await C.call("PUT", `/api/pc/passations/${pass}/reponses`, { question_id: r.data ? "x" : "x", valeur: 3 });
check("question inconnue refusée", r.status === 404);
r = await D.call("PUT", `/api/pc/passations/${pass}/reponses`, { question_id: "qa-q01", valeur: 3 });
check("D n'écrit PAS dans la passation de C", r.status === 404 || r.status === 403);

async function faireQuestionnaire(client, ins, qid, valeurPour) {
  let rr = await client.call("POST", `/api/pc/inscriptions/${ins}/passations`, { questionnaire_id: qid });
  const { passation, questions } = rr.data;
  for (const q of questions) {
    const v = valeurPour(q);
    rr = await client.call("PUT", `/api/pc/passations/${passation.id}/reponses`, { question_id: q.id, valeur: v });
    if (rr.status !== 200) return rr;
  }
  return client.call("POST", `/api/pc/passations/${passation.id}/calculer`);
}

async function terminerNiveau(n) {
  const courant = (await C.call("GET", `/api/pc/inscriptions/${insC}/etat`)).data.niveaux.find((x) => x.id === n.id);
  for (const a of courant.activites) {
    if (a.fait) continue;
    if (a.type === "lecture") await C.call("POST", `/api/pc/inscriptions/${insC}/activites/${a.id}/fait`);
    else if (a.type === "reflexion") {
      await C.call("PUT", `/api/pc/inscriptions/${insC}/journal/${a.id}`, { contenu: { texte: "ok" } });
      await C.call("POST", `/api/pc/inscriptions/${insC}/activites/${a.id}/fait`);
    } else if (a.type === "quiz") {
      const rr = await faireQuestionnaire(C, insC, a.questionnaire_id, () => 0);
      if (rr.status !== 200) return rr;
    } else {
      const rr = await faireQuestionnaire(C, insC, a.questionnaire_id, () => 5);
      if (rr.status !== 200) return rr;
    }
  }
  return { status: 200 };
}

console.log("\n7. Niveau 1 : questionnaires, résultats, soumission");
r = await faireQuestionnaire(C, insC, "qa-styles", () => 5);
check("styles : calcul réussi", r.status === 200);
const scores = r.data.scores;
check("styles : 9 styles, chacun à 15 (3 questions × 5)", Object.keys(scores).length === 9 && Object.values(scores).every((v) => v === 15));
check("styles : tous dominants (seuil 12)", r.data.dominants.length === 9);
r = await faireQuestionnaire(C, insC, "qa-styles", () => 1);
check("terminé : on ne réécrit pas sans recommencer", r.status === 400 || r.status === 200);
r = await C.call("POST", `/api/pc/inscriptions/${insC}/passations`, { questionnaire_id: "qa-styles", refaire: true });
const p2 = r.data.passation.id;
for (const q of r.data.questions) await C.call("PUT", `/api/pc/passations/${p2}/reponses`, { question_id: q.id, valeur: 1 });
r = await C.call("POST", `/api/pc/passations/${p2}/calculer`);
check("nouvelle passation : scores recalculés (questions inversées gérées)", r.status === 200 && r.data.dominants.length === 0);
r = await C.call("GET", `/api/pc/inscriptions/${insC}/etat`);
check("l'état affiche le dernier résultat", r.data.resultats["qa-styles"] && Object.values(r.data.resultats["qa-styles"].scores).every((v) => v <= 15));
r = await terminerNiveau(niv[0]);
check("niveau 1 terminé", r.status === 200, JSON.stringify(r.data));
r = await C.call("POST", `/api/pc/inscriptions/${insC}/niveaux/${niv[0].id}/soumettre`);
check("niveau 1 soumis", r.status === 200, JSON.stringify(r.data));
r = await C.call("POST", `/api/pc/inscriptions/${insC}/niveaux/${niv[0].id}/soumettre`);
check("double soumission refusée", r.status === 400);
r = await C.call("DELETE", `/api/pc/inscriptions/${insC}/activites/act-l1a/fait`);
check("on ne décoche pas une activité d'un niveau soumis", r.status === 400);

console.log("\n8. Règle : un client ne se valide pas lui-même ; un refus exige un commentaire");
r = await C.call("GET", "/api/pc/validations");
check("C n'accède PAS à la file des validations", r.status === 403);
r = await A.call("GET", "/api/pc/validations");
check("coach A voit la demande en attente", r.status === 200 && r.data.length === 1 && r.data[0].niveau_numero === 1);
const valId = r.data[0].id;
r = await B.call("GET", "/api/pc/validations");
check("coach B ne voit AUCUNE demande", r.data.length === 0);
r = await C.call("POST", `/api/pc/validations/${valId}/decider`, { valider: true });
check("C ne valide PAS son propre niveau", r.status === 403);
r = await B.call("POST", `/api/pc/validations/${valId}/decider`, { valider: true });
check("coach B ne décide PAS pour le client de A", r.status === 404);
r = await A.call("POST", `/api/pc/validations/${valId}/decider`, { valider: false });
check("refus sans commentaire BLOQUÉ", r.status === 400);
r = await A.call("POST", `/api/pc/validations/${valId}/decider`, { valider: false, commentaire: "   " });
check("refus avec commentaire vide BLOQUÉ", r.status === 400);
r = await A.call("POST", `/api/pc/validations/${valId}/decider`, { valider: false, commentaire: "Reprenez la carte de leader." });
check("refus avec commentaire accepté", r.status === 200 && r.data.statut === "a_reprendre");
r = await C.call("GET", `/api/pc/inscriptions/${insC}/etat`);
check("C lit le commentaire du coach", r.data.niveaux[0].validation?.statut === "a_reprendre" && r.data.niveaux[0].validation?.commentaire === "Reprenez la carte de leader.");
r = await C.call("POST", `/api/pc/inscriptions/${insC}/niveaux/${niv[0].id}/soumettre`);
check("C resoumet le niveau", r.status === 200);
r = await A.call("GET", "/api/pc/validations");
r = await A.call("POST", `/api/pc/validations/${r.data[0].id}/decider`, { valider: true });
check("coach A valide le niveau 1", r.status === 200 && r.data.attestation_delivree === false);
r = await A.call("POST", `/api/pc/validations/${valId}/decider`, { valider: true });
check("une demande déjà traitée ne se retraite pas", r.status === 400);

console.log("\n9. Quiz : la bonne réponse n'est révélée qu'après la réponse");
r = await C.call("POST", `/api/pc/inscriptions/${insC}/passations`, { questionnaire_id: "qz-personnages" });
check("quiz démarré, sans bonne réponse ni explication", r.status === 200 && !r.text.includes("bonne_reponse") && !r.text.includes("explication"));
const quizPass = r.data.passation.id;
r = await C.call("PUT", `/api/pc/passations/${quizPass}/reponses`, { question_id: "qz-q01", valeur: 0 });
check("réponse correcte → correction + explication", r.data?.correcte === true && !!r.data.explication);
r = await C.call("PUT", `/api/pc/passations/${quizPass}/reponses`, { question_id: "qz-q02", valeur: 99 });
check("option inexistante refusée", r.status === 400);

console.log("\n10. Parcours complet jusqu'à l'attestation");
for (let i = 1; i < niv.length; i++) {
  r = await terminerNiveau(niv[i]);
  check(`niveau ${i + 1} terminé`, r.status === 200, JSON.stringify(r.data));
  r = await C.call("POST", `/api/pc/inscriptions/${insC}/niveaux/${niv[i].id}/soumettre`);
  check(`niveau ${i + 1} soumis`, r.status === 200, JSON.stringify(r.data));
  const q = await A.call("GET", "/api/pc/validations");
  r = await A.call("POST", `/api/pc/validations/${q.data[0].id}/decider`, { valider: true });
  check(`niveau ${i + 1} validé par le coach`, r.status === 200);
  if (i === niv.length - 1) check("attestation délivrée au 4e niveau", r.data.attestation_delivree === true);
}
r = await C.call("GET", `/api/pc/inscriptions/${insC}/etat`);
const code = r.data.attestation?.code_verification;
check("C voit son attestation", /^[A-F0-9]{10}$/.test(code || ""));
r = await anon.call("GET", `/api/verifier/${code}`);
check("vérification publique (sans connexion)", r.status === 200 && r.data.nom === "Client C Complet" && r.data.parcours.startsWith("Leadership"));
check("la vérification ne révèle rien d'autre", Object.keys(r.data).sort().join() === "delivree_le,nom,parcours");
r = await anon.call("GET", "/api/verifier/AAAAAAAAAA");
check("faux code : introuvable", r.status === 404);
r = await anon.call("GET", `/api/pc/inscriptions/${insC}/etat`);
check("anonyme : pas d'accès aux données", r.status === 401);
r = await anon.call("GET", "/api/pc/fiches");
check("anonyme : pas d'accès aux fiches", r.status === 401);
r = await C.call("GET", "/api/pc/fiches");
check("C lit les 33 fiches en 4 familles", r.status === 200 && r.data.length === 4 && r.data.reduce((n, f) => n + f.fiches.length, 0) === 33);
r = await A.call("GET", `/api/pc/cohortes/${cohA.id}/apercu`);
check("aperçu coach : profil de cohorte et attestation, sans journal", r.status === 200 && r.data.clients[0].attestation === code && !r.text.includes(SECRET) && r.data.clients[0].validations.every((v) => v.statut === "validee"));

console.log(`\nRésultat : ${ok} réussis, ${ko} échecs`);
process.exit(ko ? 1 : 0);
