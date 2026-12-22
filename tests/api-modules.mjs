// Tests des modules d'accompagnement (module 1 « La caisse mélangée ») :
// lancement, actions datées, questionnaire noté, repères, droits d'accès, retrait.
// Usage : node tests/api-modules.mjs <urlDeBase>   (CODE_COACH=... si le code d'inscription est exigé)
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
      headers: { ...(body !== undefined ? { "Content-Type": "application/json" } : {}), ...(this.cookie ? { Cookie: this.cookie } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const set = res.headers.get("set-cookie");
    if (set) this.cookie = set.split(";")[0];
    let data = null; try { data = await res.json(); } catch {}
    return { status: res.status, data };
  }
}
const A = new S(), B = new S(), CA = new S(), anon = new S();
const signup = (s, l) => s.call("POST", "/api/auth/signup-coach", { code: process.env.CODE_COACH, email: `${l}-${run}@test.invalid`, password: pw, nom: `Consultant ${l}` });
async function clientFor(coach, sess, l, extra) {
  const r = await coach.call("POST", "/api/clients", { nom: `Client ${l}`, email: `${l}-${run}@test.invalid`, ...extra });
  if (sess) {
    const inv = await coach.call("POST", `/api/clients/${r.data.id}/invite`);
    await sess.call("POST", "/api/auth/activate", { token: new URL(inv.data.url).searchParams.get("token"), password: pw, consent: true });
  }
  return r.data.id;
}
const MOD = "caisse-melangee";
const toutBon = { q1: "oui", q2: "non", q3: "oui", q4: "oui", q5: "oui", q6: "oui", q7: "oui", q8: "non", q9: "oui" };

console.log("\n1. Lancer le module");
await signup(A, "mod-a"); await signup(B, "mod-b");
const cid = await clientFor(A, CA, "mod-ent", { profil: "entreprise", entreprise: "Quincaillerie Test" });
const soloId = await clientFor(A, null, "mod-solo", { profil: "solo" });
await A.call("POST", `/api/clients/${cid}/actions`, { titre: "Action hors module", domaine: "gestion" });
let r = await A.call("POST", `/api/clients/${cid}/modules`, { module: MOD, lance_le: "2026-12-28" });
check("module lancé pour une entreprise : 12 actions", r.status === 201 && r.data.actions_creees === 12 && r.data.statut === "en_cours", JSON.stringify(r.data));
const mid = r.data.id;
r = await A.call("POST", `/api/clients/${soloId}/modules`, { module: MOD, lance_le: "2026-12-28" });
check("module lancé pour un solo : 11 actions (sans « qui peut sortir l'argent »)", r.status === 201 && r.data.actions_creees === 11);
const midSolo = r.data.id;
r = await A.call("POST", `/api/clients/${cid}/modules`, { module: MOD });
check("relancer le même module → refusé", r.status === 409);
r = await A.call("POST", `/api/clients/${cid}/modules`, { module: "inexistant" });
check("module inconnu → refusé", r.status === 400);
r = await A.call("POST", `/api/clients/${soloId}/modules`, { module: MOD, lance_le: "28/12/2026" });
check("date de lancement invalide → refusée", r.status === 400 || r.status === 409);

console.log("\n2. Actions datées dans le plan");
let actions = (await A.call("GET", `/api/clients/${cid}/actions`)).data;
const modActions = actions.filter((a) => a.module === MOD);
check("12 actions du module + l'action hors module", modActions.length === 12 && actions.length === 13);
const a1 = modActions.find((a) => a.titre.startsWith("Noter pendant 7 jours"));
const a11 = modActions.find((a) => a.titre.startsWith("Faire le premier bilan"));
check("semaine 1 → échéance au 7e jour (2027-01-03)", a1?.echeance === "2027-01-03", a1?.echeance);
check("semaine 6 → échéance au 42e jour (2027-02-07)", a11?.echeance === "2027-02-07", a11?.echeance);
check("domaine Comptabilité, priorité et responsable repris", a1?.domaine === "comptabilite" && a1?.priorite === "haute" && a1?.responsable === "client");
const soloActions = (await A.call("GET", `/api/clients/${soloId}/actions`)).data;
check("solo : pas d'action « désigner qui peut sortir de l'argent »", !soloActions.some((a) => a.titre.startsWith("Désigner qui peut")));

console.log("\n3. Questionnaire noté");
r = await A.call("POST", `/api/modules-client/${mid}/questionnaire`, { reponses: { q1: "oui" } });
check("questionnaire incomplet → refusé", r.status === 400);
r = await A.call("POST", `/api/modules-client/${mid}/questionnaire`, { reponses: { ...toutBon, q1: "peut-être" } });
check("réponse inconnue → refusée", r.status === 400);
r = await A.call("POST", `/api/modules-client/${mid}/questionnaire`, { reponses: { ...toutBon, q9: undefined } });
check("entreprise : la question 9 est obligatoire", r.status === 400);
// Départ : q1 non, q2 oui, q3 non, q4 parfois, q5 parfois, q6 non, q7 non, q8 parfois, q9 non → 3 points sur 18 = 17 % → note 1
const depart = { q1: "non", q2: "oui", q3: "non", q4: "parfois", q5: "parfois", q6: "non", q7: "non", q8: "parfois", q9: "non" };
r = await A.call("POST", `/api/modules-client/${mid}/questionnaire`, { reponses: depart, date: "2026-12-28" });
check("départ : 3 points sur 18 (17 %) → note 1", r.status === 201 && r.data.score.points === 3 && r.data.score.max === 18 && r.data.evaluations.comptabilite.note === 1, JSON.stringify(r.data?.score));
check("titre « diagnostic de départ », non partagé par défaut", r.data.titre === "La caisse mélangée — diagnostic de départ" && r.data.partage === false);
const diagDepart = r.data.id;
r = await A.call("POST", `/api/modules-client/${mid}/questionnaire`, { reponses: { ...toutBon, q6: "parfois" }, date: "2027-02-08", partage: true });
check("fin : 17 points sur 18 (94 %) → note 5, « point de contrôle »", r.status === 201 && r.data.score.points === 17 && r.data.evaluations.comptabilite.note === 5 && r.data.titre.endsWith("point de contrôle"));
r = await A.call("POST", `/api/modules-client/${midSolo}/questionnaire`, { reponses: { q1: "oui", q2: "non", q3: "oui", q4: "oui", q5: "non", q6: "non", q7: "non", q8: "non" } });
check("solo : 8 questions, 10 points sur 16 (63 %) → note 4", r.status === 201 && r.data.score.max === 16 && r.data.score.points === 10 && r.data.evaluations.comptabilite.note === 4, JSON.stringify(r.data?.score));
let diags = (await A.call("GET", `/api/clients/${cid}/diagnostics`)).data;
check("le consultant relit les réponses enregistrées", diags.find((d) => d.id === diagDepart)?.reponses?.q4 === "parfois");
diags = (await CA.call("GET", `/api/clients/${cid}/diagnostics`)).data;
check("le client ne voit que le questionnaire partagé", diags.length === 1 && diags[0].evaluations.comptabilite.note === 5);

console.log("\n4. Repères chiffrés");
r = await A.call("POST", `/api/modules-client/${mid}/reperes`, { repere: "r9", valeur_depart: 1 });
check("repère inconnu → refusé", r.status === 400);
r = await A.call("POST", `/api/modules-client/${mid}/reperes`, { repere: "r1", valeur_depart: "abc" });
check("valeur de départ invalide → refusée", r.status === 400);
r = await A.call("POST", `/api/modules-client/${mid}/reperes`, { repere: "r1", valeur_depart: "85000" });
check("suivi commencé : nom, unité, sens et cible du catalogue", r.status === 201 && r.data.valeur_depart === 85000 && r.data.valeur_cible === 0 && r.data.sens === "baisse" && r.data.unite === "FCFA", JSON.stringify(r.data));
const indId = r.data.id;
r = await A.call("POST", `/api/modules-client/${mid}/reperes`, { repere: "r1", valeur_depart: 1 });
check("même repère deux fois → refusé", r.status === 409);
r = await A.call("POST", `/api/indicateurs/${indId}/mesures`, { date: "2027-01-31", valeur: 20000 });
check("mesure ajoutée au repère", r.status === 201);
const res = (await A.call("GET", "/api/console/resultats")).data.find((c) => c.client_id === cid);
check("résultats clients : repère à 76 % du chemin", res?.indicateurs?.[0]?.progression === 76, JSON.stringify(res?.indicateurs));
check("résultats clients : diagnostic 1 → 5", res?.diagnostic?.moyenne_depart === 1 && res?.diagnostic?.moyenne_actuelle === 5, JSON.stringify(res?.diagnostic));

console.log("\n5. Droits d'accès");
r = await CA.call("GET", `/api/clients/${cid}/modules`);
check("le client voit ses modules (pour ses fiches outils)", r.status === 200 && r.data.length === 1 && r.data[0].module === MOD);
r = await CA.call("POST", `/api/clients/${cid}/modules`, { module: MOD });
check("le client ne peut pas lancer un module", r.status === 403);
r = await CA.call("POST", `/api/modules-client/${mid}/questionnaire`, { reponses: toutBon, partage: true });
check("le client ne peut pas remplir le questionnaire", r.status === 403);
r = await CA.call("POST", `/api/modules-client/${mid}/reperes`, { repere: "r2", valeur_depart: 0 });
check("le client ne peut pas créer de repère", r.status === 403);
r = await CA.call("PATCH", `/api/modules-client/${mid}`, { statut: "termine" });
check("le client ne peut pas clore le module", r.status === 403);
r = await CA.call("DELETE", `/api/modules-client/${mid}`);
check("le client ne peut pas retirer le module", r.status === 403);
r = await CA.call("GET", `/api/clients/${soloId}/modules`);
check("le client ne voit pas les modules d'un autre client", r.status === 403 || r.status === 404);
r = await CA.call("PATCH", `/api/actions/${a1.id}`, { statut: "fait" });
check("le client fait avancer une action du module", r.status === 200 && r.data.statut === "fait");
r = await CA.call("PATCH", `/api/actions/${a1.id}`, { titre: "Changé" });
check("le client ne peut pas réécrire une action du module", r.status === 403);
r = await B.call("GET", `/api/clients/${cid}/modules`);
check("un autre consultant : modules introuvables", r.status === 404);
r = await B.call("POST", `/api/modules-client/${mid}/questionnaire`, { reponses: toutBon });
check("un autre consultant : questionnaire introuvable", r.status === 404);
r = await B.call("DELETE", `/api/modules-client/${mid}`);
check("un autre consultant : impossible de retirer", r.status === 404);
r = await anon.call("GET", `/api/clients/${cid}/modules`);
check("visiteur non connecté → refusé", r.status === 401);
r = await anon.call("POST", `/api/modules-client/${mid}/reperes`, { repere: "r2", valeur_depart: 0 });
check("visiteur non connecté : création refusée", r.status === 401);

console.log("\n6. Clore puis retirer");
r = await A.call("PATCH", `/api/modules-client/${mid}`, { statut: "fini" });
check("statut inconnu → refusé", r.status === 400);
r = await A.call("PATCH", `/api/modules-client/${mid}`, { statut: "termine" });
check("module marqué terminé", r.status === 200 && r.data.statut === "termine");
r = await A.call("DELETE", `/api/modules-client/${mid}`);
check("module retiré", r.status === 200);
actions = (await A.call("GET", `/api/clients/${cid}/actions`)).data;
check("ses actions sont retirées, l'action hors module reste", actions.length === 1 && actions[0].titre === "Action hors module");
check("ses questionnaires et repères sont retirés", (await A.call("GET", `/api/clients/${cid}/diagnostics`)).data.length === 0 && (await A.call("GET", `/api/clients/${cid}/indicateurs`)).data.length === 0);
r = await A.call("POST", `/api/clients/${cid}/modules`, { module: MOD });
check("après retrait, le module peut être relancé", r.status === 201);

console.log("\n7. Module 2 « La trésorerie à l'aveugle »");
const MOD2 = "tresorerie-aveugle";
r = await A.call("POST", `/api/clients/${cid}/modules`, { module: MOD2, lance_le: "2027-01-04" });
check("module 2 lancé pour une entreprise : 14 actions", r.status === 201 && r.data.actions_creees === 14, JSON.stringify(r.data));
const mid2 = r.data.id;
r = await A.call("POST", `/api/clients/${soloId}/modules`, { module: MOD2, lance_le: "2027-01-04" });
check("module 2 pour un solo : 13 actions (sans « annoncer à l'équipe »)", r.status === 201 && r.data.actions_creees === 13);
const mid2Solo = r.data.id;
actions = (await A.call("GET", `/api/clients/${cid}/actions`)).data.filter((a) => a.module === MOD2);
check("actions du module 2 en Gestion, semaine 1 au 2027-01-10", actions.length === 14 && actions.every((a) => a.domaine === "gestion") && actions.find((a) => a.titre.startsWith("Compter l'argent"))?.echeance === "2027-01-10");
check("les deux modules coexistent dans le plan", (await A.call("GET", `/api/clients/${cid}/modules`)).data.length === 2);
const bon2 = { q1: "oui", q2: "oui", q3: "non", q4: "oui", q5: "oui", q6: "oui", q7: "non", q8: "oui", q9: "oui", q10: "non" };
r = await A.call("POST", `/api/modules-client/${mid2}/questionnaire`, { reponses: { ...bon2, q10: undefined } });
check("module 2, entreprise : la question 10 est obligatoire", r.status === 400);
r = await A.call("POST", `/api/modules-client/${mid2}/questionnaire`, { reponses: { ...bon2, q3: "oui", q7: "oui", q9: "parfois" } });
check("module 2 : 15 points sur 20 (75 %) → note 4 en Gestion", r.status === 201 && r.data.score.points === 15 && r.data.score.max === 20 && r.data.evaluations.gestion.note === 4 && r.data.titre === "La trésorerie à l'aveugle — diagnostic de départ", JSON.stringify(r.data?.score));
r = await A.call("POST", `/api/modules-client/${mid2Solo}/questionnaire`, { reponses: { ...bon2, q10: undefined } });
check("module 2, solo : 9 questions, 18 sur 18 → note 5", r.status === 201 && r.data.score.max === 18 && r.data.evaluations.gestion.note === 5);
r = await A.call("POST", `/api/modules-client/${mid2}/reperes`, { repere: "r3", valeur_depart: 0 });
check("réserve : sans montant visé → refusé", r.status === 400);
r = await A.call("POST", `/api/modules-client/${mid2}/reperes`, { repere: "r3", valeur_depart: 0, valeur_cible: "300000" });
check("réserve : montant visé fixé avec le client", r.status === 201 && r.data.valeur_cible === 300000 && r.data.sens === "hausse");
r = await A.call("POST", `/api/modules-client/${mid2}/reperes`, { repere: "r1", valeur_depart: 450000, valeur_cible: 999 });
check("repère à cible fixe : la cible du catalogue l'emporte", r.status === 201 && r.data.valeur_cible === 0);
r = await A.call("POST", `/api/modules-client/${mid2}/questionnaire`, { reponses: bon2 });
check("questionnaire du module 2 n'écrase pas celui du module 1", r.status === 201 && (await A.call("GET", `/api/clients/${cid}/diagnostics`)).data.filter((d) => d.module === MOD2).length === 2);
r = await CA.call("POST", `/api/modules-client/${mid2}/reperes`, { repere: "r2", valeur_depart: 0 });
check("module 2 : le client ne peut pas créer de repère", r.status === 403);
r = await B.call("GET", `/api/clients/${cid}/modules`);
check("module 2 : invisible pour un autre consultant", r.status === 404);

console.log("\n8. Module 3 « Les prix mal calculés »");
const MOD3 = "prix-mal-calcules";
r = await A.call("POST", `/api/clients/${cid}/modules`, { module: MOD3, lance_le: "2027-01-11" });
check("module 3 lancé pour une entreprise : 14 actions", r.status === 201 && r.data.actions_creees === 14, JSON.stringify(r.data));
const mid3 = r.data.id;
r = await A.call("POST", `/api/clients/${soloId}/modules`, { module: MOD3, lance_le: "2027-01-11" });
check("module 3 pour un solo : 13 actions (sans « informer l'équipe »)", r.status === 201 && r.data.actions_creees === 13);
const mid3Solo = r.data.id;
actions = (await A.call("GET", `/api/clients/${cid}/actions`)).data.filter((a) => a.module === MOD3);
check("actions du module 3 en Gestion, semaine 5 au 2027-02-14", actions.length === 14 && actions.every((a) => a.domaine === "gestion") && actions.find((a) => a.titre.startsWith("Annoncer les nouveaux prix"))?.echeance === "2027-02-14");
check("trois modules en parallèle pour le même client", (await A.call("GET", `/api/clients/${cid}/modules`)).data.length === 3);
const bon3 = { q1: "oui", q2: "oui", q3: "oui", q4: "oui", q5: "oui", q6: "non", q7: "oui", q8: "non", q9: "oui", q10: "non" };
r = await A.call("POST", `/api/modules-client/${mid3}/questionnaire`, { reponses: { ...bon3, q10: undefined } });
check("module 3, entreprise : la question 10 est obligatoire", r.status === 400);
r = await A.call("POST", `/api/modules-client/${mid3}/questionnaire`, { reponses: { ...bon3, q1: "non", q2: "non", q6: "oui", q7: "parfois", q8: "parfois" } });
check("module 3 : 12 points sur 20 (60 %) → note 4", r.status === 201 && r.data.score.points === 12 && r.data.evaluations.gestion.note === 4 && r.data.titre === "Les prix mal calculés — diagnostic de départ", JSON.stringify(r.data?.score));
r = await A.call("POST", `/api/modules-client/${mid3Solo}/questionnaire`, { reponses: { ...bon3, q10: undefined, q2: "non", q3: "non", q4: "non", q5: "non", q7: "non", q9: "non" } });
check("module 3, solo : 9 questions, 6 sur 18 (33 %) → note 2", r.status === 201 && r.data.score.max === 18 && r.data.score.points === 6 && r.data.evaluations.gestion.note === 2, JSON.stringify(r.data?.score));
r = await A.call("POST", `/api/modules-client/${mid3}/reperes`, { repere: "r1", valeur_depart: 12 });
check("marge moyenne : sans but fixé → refusé", r.status === 400);
r = await A.call("POST", `/api/modules-client/${mid3}/reperes`, { repere: "r1", valeur_depart: 12, valeur_cible: 30 });
check("marge moyenne : but fixé avec le client", r.status === 201 && r.data.valeur_cible === 30 && r.data.unite === "%");
r = await A.call("POST", `/api/modules-client/${mid3}/reperes`, { repere: "r2", valeur_depart: 3 });
check("produits vendus à perte : cible 0, doit baisser", r.status === 201 && r.data.valeur_cible === 0 && r.data.sens === "baisse");
r = await A.call("POST", `/api/modules-client/${mid3}/reperes`, { repere: "r3", valeur_depart: 80 });
check("chiffre d'affaires / minimum : cible 100 %", r.status === 201 && r.data.valeur_cible === 100);
r = await CA.call("POST", `/api/modules-client/${mid3}/questionnaire`, { reponses: bon3 });
check("module 3 : le client ne peut pas remplir le questionnaire", r.status === 403);

console.log("\n9. Module 4 « Les obligations oubliées »");
const MOD4 = "obligations-oubliees";
r = await A.call("POST", `/api/clients/${cid}/modules`, { module: MOD4, lance_le: "2027-01-18" });
check("module 4 lancé pour une entreprise : 14 actions", r.status === 201 && r.data.actions_creees === 14, JSON.stringify(r.data));
const mid4 = r.data.id;
r = await A.call("POST", `/api/clients/${soloId}/modules`, { module: MOD4, lance_le: "2027-01-18" });
check("module 4 pour un solo : 13 actions (sans « désigner un responsable »)", r.status === 201 && r.data.actions_creees === 13);
const mid4Solo = r.data.id;
actions = (await A.call("GET", `/api/clients/${cid}/actions`)).data.filter((a) => a.module === MOD4);
check("actions du module 4 en Gestion, semaine 3 au 2027-02-07", actions.length === 14 && actions.every((a) => a.domaine === "gestion") && actions.find((a) => a.titre.startsWith("Construire le calendrier"))?.echeance === "2027-02-07");
check("quatre modules en parallèle pour le même client", (await A.call("GET", `/api/clients/${cid}/modules`)).data.length === 4);
const bon4 = { q1: "oui", q2: "oui", q3: "non", q4: "oui", q5: "oui", q6: "oui", q7: "oui", q8: "non", q9: "oui", q10: "non" };
r = await A.call("POST", `/api/modules-client/${mid4}/questionnaire`, { reponses: { ...bon4, q10: undefined } });
check("module 4, entreprise : la question 10 est obligatoire", r.status === 400);
r = await A.call("POST", `/api/modules-client/${mid4}/questionnaire`, { reponses: { ...bon4, q1: "non", q3: "oui", q4: "non", q8: "oui", q10: "oui", q5: "parfois" } });
check("module 4 : 9 points sur 20 (45 %) → note 3", r.status === 201 && r.data.score.points === 9 && r.data.evaluations.gestion.note === 3 && r.data.titre === "Les obligations oubliées — diagnostic de départ", JSON.stringify(r.data?.score));
r = await A.call("POST", `/api/modules-client/${mid4Solo}/questionnaire`, { reponses: { ...bon4, q10: undefined, q1: "non", q2: "non", q3: "oui", q4: "non", q5: "non", q6: "non", q7: "non", q8: "oui", q9: "parfois" } });
check("module 4, solo : 9 questions, 1 sur 18 (6 %) → note 1", r.status === 201 && r.data.score.max === 18 && r.data.score.points === 1 && r.data.evaluations.gestion.note === 1, JSON.stringify(r.data?.score));
r = await A.call("POST", `/api/modules-client/${mid4}/reperes`, { repere: "r1", valeur_depart: 3 });
check("échéances manquées : cible 0, doit baisser", r.status === 201 && r.data.valeur_cible === 0 && r.data.sens === "baisse");
r = await A.call("POST", `/api/modules-client/${mid4}/reperes`, { repere: "r2", valeur_depart: 75000 });
check("pénalités : en FCFA, cible 0", r.status === 201 && r.data.unite === "FCFA" && r.data.valeur_cible === 0);
r = await A.call("POST", `/api/modules-client/${mid4}/reperes`, { repere: "r3", valeur_depart: 0 });
check("mise de côté : cible 100 %, doit monter", r.status === 201 && r.data.valeur_cible === 100 && r.data.sens === "hausse");
r = await CA.call("GET", `/api/clients/${cid}/modules`);
check("le client voit ses 4 modules", r.status === 200 && r.data.length === 4);

console.log("\n10. Module 5 « Les dépenses mal choisies »");
const MOD5 = "depenses-mal-choisies";
r = await A.call("POST", `/api/clients/${cid}/modules`, { module: MOD5, lance_le: "2027-01-25" });
check("module 5 lancé pour une entreprise : 14 actions", r.status === 201 && r.data.actions_creees === 14, JSON.stringify(r.data));
const mid5 = r.data.id;
r = await A.call("POST", `/api/clients/${soloId}/modules`, { module: MOD5, lance_le: "2027-01-25" });
check("module 5 pour un solo : 13 actions (sans « qui peut engager une dépense »)", r.status === 201 && r.data.actions_creees === 13);
const mid5Solo = r.data.id;
actions = (await A.call("GET", `/api/clients/${cid}/actions`)).data.filter((a) => a.module === MOD5);
check("actions du module 5 en Gestion, semaine 4 au 2027-02-21", actions.length === 14 && actions.every((a) => a.domaine === "gestion") && actions.find((a) => a.titre.startsWith("Fixer ensemble un budget"))?.echeance === "2027-02-21");
check("cinq modules en parallèle pour le même client", (await A.call("GET", `/api/clients/${cid}/modules`)).data.length === 5);
const bon5 = { q1: "oui", q2: "oui", q3: "non", q4: "non", q5: "oui", q6: "non", q7: "oui", q8: "oui", q9: "oui", q10: "non" };
r = await A.call("POST", `/api/modules-client/${mid5}/questionnaire`, { reponses: { ...bon5, q10: undefined } });
check("module 5, entreprise : la question 10 est obligatoire", r.status === 400);
r = await A.call("POST", `/api/modules-client/${mid5}/questionnaire`, { reponses: { ...bon5, q3: "oui", q8: "non", q9: "parfois" } });
check("module 5 : 15 points sur 20 (75 %) → note 4", r.status === 201 && r.data.score.points === 15 && r.data.evaluations.gestion.note === 4 && r.data.titre === "Les dépenses mal choisies — diagnostic de départ", JSON.stringify(r.data?.score));
r = await A.call("POST", `/api/modules-client/${mid5Solo}/questionnaire`, { reponses: { ...bon5, q10: undefined, q1: "non", q2: "non", q3: "oui", q4: "oui" } });
check("module 5, solo : 9 questions, 10 sur 18 (56 %) → note 3", r.status === 201 && r.data.score.max === 18 && r.data.score.points === 10 && r.data.evaluations.gestion.note === 3, JSON.stringify(r.data?.score));
r = await A.call("POST", `/api/modules-client/${mid5}/reperes`, { repere: "r2", valeur_depart: 0 });
check("économies : sans but fixé → refusé", r.status === 400);
r = await A.call("POST", `/api/modules-client/${mid5}/reperes`, { repere: "r2", valeur_depart: 0, valeur_cible: 50000 });
check("économies : but fixé avec le client", r.status === 201 && r.data.valeur_cible === 50000 && r.data.sens === "hausse");
r = await A.call("POST", `/api/modules-client/${mid5}/reperes`, { repere: "r3", valeur_depart: 130 });
check("dépenses / budget : cible 100 %, doit baisser", r.status === 201 && r.data.valeur_cible === 100 && r.data.sens === "baisse");
r = await CA.call("POST", `/api/modules-client/${mid5}/reperes`, { repere: "r1", valeur_depart: 0 });
check("module 5 : le client ne peut pas créer de repère", r.status === 403);

console.log("\n11. Module 6 « Le dirigeant qui fait tout »");
const MOD6 = "dirigeant-fait-tout";
r = await A.call("POST", `/api/clients/${cid}/modules`, { module: MOD6, lance_le: "2027-02-01" });
check("module 6 lancé pour une entreprise : 14 actions", r.status === 201 && r.data.actions_creees === 14, JSON.stringify(r.data));
const mid6 = r.data.id;
r = await A.call("POST", `/api/clients/${soloId}/modules`, { module: MOD6, lance_le: "2027-02-01" });
check("module 6 pour un solo : 13 actions", r.status === 201 && r.data.actions_creees === 13);
const mid6Solo = r.data.id;
actions = (await A.call("GET", `/api/clients/${cid}/actions`)).data.filter((a) => a.module === MOD6);
check("actions du module 6 en Leadership, semaine 4 au 2027-02-28", actions.length === 14 && actions.every((a) => a.domaine === "leadership") && actions.find((a) => a.titre.startsWith("Bloquer chaque semaine"))?.echeance === "2027-02-28");
check("entreprise : actions « personne qui la reprendra », pas « comment la confier »", actions.some((a) => a.titre.startsWith("Choisir pour chacune la personne")) && !actions.some((a) => a.titre.startsWith("Choisir pour chacune comment")));
let actionsSolo = (await A.call("GET", `/api/clients/${soloId}/actions`)).data.filter((a) => a.module === MOD6);
check("solo : actions « comment la confier » et « aide choisie », sans « qui décide »", actionsSolo.some((a) => a.titre.startsWith("Choisir pour chacune comment")) && actionsSolo.some((a) => a.titre.startsWith("Mettre en place l'aide")) && !actionsSolo.some((a) => a.titre.startsWith("Fixer par écrit les décisions")));
const bon6 = { q1: "oui", q2: "oui", q3: "non", q4: "non", q5: "oui", q6: "oui", q7: "non", q8: "oui", q9: "oui" };
r = await A.call("POST", `/api/modules-client/${mid6}/questionnaire`, { reponses: bon6 });
check("module 6, entreprise : la question 10 est obligatoire", r.status === 400);
r = await A.call("POST", `/api/modules-client/${mid6}/questionnaire`, { reponses: { ...bon6, q10: "oui", q2: "non", q3: "oui", q4: "oui", q8: "parfois" } });
check("module 6, entreprise : 11 points sur 20 (55 %) → note 3 en Leadership", r.status === 201 && r.data.score.points === 11 && r.data.score.max === 20 && r.data.evaluations.leadership.note === 3 && r.data.titre === "Le dirigeant qui fait tout — diagnostic de départ", JSON.stringify(r.data?.score));
r = await A.call("POST", `/api/modules-client/${mid6Solo}/questionnaire`, { reponses: { ...bon6, q10: "non" } });
check("module 6, solo : la question 11 est obligatoire", r.status === 400);
r = await A.call("POST", `/api/modules-client/${mid6Solo}/questionnaire`, { reponses: { ...bon6, q11: "oui" } });
check("module 6, solo : 10 questions, 20 sur 20 → note 5", r.status === 201 && r.data.score.max === 20 && r.data.score.points === 20 && r.data.evaluations.leadership.note === 5, JSON.stringify(r.data?.score));
r = await A.call("POST", `/api/modules-client/${mid6}/reperes`, { repere: "r1", valeur_depart: 70 });
check("heures travaillées : sans but fixé → refusé", r.status === 400);
r = await A.call("POST", `/api/modules-client/${mid6}/reperes`, { repere: "r1", valeur_depart: 70, valeur_cible: 50 });
check("heures travaillées : but fixé, doit baisser", r.status === 201 && r.data.valeur_cible === 50 && r.data.sens === "baisse" && r.data.unite === "heures");
r = await A.call("POST", `/api/modules-client/${mid6}/reperes`, { repere: "r2", valeur_depart: 0 });
check("tâches confiées : cible 6", r.status === 201 && r.data.valeur_cible === 6);
r = await A.call("POST", `/api/modules-client/${mid6}/reperes`, { repere: "r3", valeur_depart: 0 });
check("heures de pilotage : cible 2", r.status === 201 && r.data.valeur_cible === 2);

console.log("\n12. Module 7 « Le pilotage au jour le jour »");
const MOD7 = "pilotage-jour-le-jour";
r = await A.call("POST", `/api/clients/${cid}/modules`, { module: MOD7, lance_le: "2027-02-08" });
check("module 7 lancé pour une entreprise : 14 actions", r.status === 201 && r.data.actions_creees === 14, JSON.stringify(r.data));
const mid7 = r.data.id;
r = await A.call("POST", `/api/clients/${soloId}/modules`, { module: MOD7, lance_le: "2027-02-08" });
check("module 7 pour un solo : 13 actions (sans réunion d'équipe)", r.status === 201 && r.data.actions_creees === 13);
const mid7Solo = r.data.id;
actions = (await A.call("GET", `/api/clients/${cid}/actions`)).data.filter((a) => a.module === MOD7);
check("actions du module 7 en Leadership, semaine 3 au 2027-02-28", actions.length === 14 && actions.every((a) => a.domaine === "leadership") && actions.find((a) => a.titre.startsWith("Choisir ensemble les 5 chiffres"))?.echeance === "2027-02-28");
const bon7 = { q1: "oui", q2: "oui", q3: "non", q4: "oui", q5: "oui", q6: "oui", q7: "non", q8: "oui", q9: "non" };
r = await A.call("POST", `/api/modules-client/${mid7}/questionnaire`, { reponses: { ...bon7, q11: "oui" } });
check("module 7, entreprise : la question 10 est obligatoire", r.status === 400);
r = await A.call("POST", `/api/modules-client/${mid7}/questionnaire`, { reponses: { ...bon7, q10: "non", q1: "non", q3: "oui", q6: "parfois" } });
check("module 7, entreprise : 13 points sur 20 (65 %) → note 4 en Leadership", r.status === 201 && r.data.score.points === 13 && r.data.evaluations.leadership.note === 4 && r.data.titre === "Le pilotage au jour le jour — diagnostic de départ", JSON.stringify(r.data?.score));
r = await A.call("POST", `/api/modules-client/${mid7Solo}/questionnaire`, { reponses: { ...bon7, q11: "non", q2: "non", q4: "non", q5: "non", q8: "parfois" } });
check("module 7, solo : 10 questions, 11 sur 20 (55 %) → note 3", r.status === 201 && r.data.score.max === 20 && r.data.score.points === 11 && r.data.evaluations.leadership.note === 3, JSON.stringify(r.data?.score));
r = await A.call("POST", `/api/modules-client/${mid7}/reperes`, { repere: "r1", valeur_depart: 15, valeur_cible: 5 });
check("heures d'urgence : but fixé, doit baisser", r.status === 201 && r.data.valeur_cible === 5 && r.data.sens === "baisse");
r = await A.call("POST", `/api/modules-client/${mid7}/reperes`, { repere: "r2", valeur_depart: 0 });
check("tableau de bord rempli : cible 100 %", r.status === 201 && r.data.valeur_cible === 100);
r = await B.call("POST", `/api/modules-client/${mid7}/reperes`, { repere: "r3", valeur_depart: 0 });
check("module 7 : un autre consultant ne peut pas y toucher", r.status === 404);

console.log("\n13. Module 8 « La pression de l'entourage »");
const MOD8 = "pression-entourage";
r = await A.call("POST", `/api/clients/${cid}/modules`, { module: MOD8, lance_le: "2027-02-15" });
check("module 8 lancé pour une entreprise : 14 actions", r.status === 201 && r.data.actions_creees === 14, JSON.stringify(r.data));
const mid8 = r.data.id;
r = await A.call("POST", `/api/clients/${soloId}/modules`, { module: MOD8, lance_le: "2027-02-15" });
check("module 8 pour un solo : 13 actions", r.status === 201 && r.data.actions_creees === 13);
const mid8Solo = r.data.id;
actions = (await A.call("GET", `/api/clients/${cid}/actions`)).data.filter((a) => a.module === MOD8);
check("actions du module 8 en Leadership, semaine 2 au 2027-02-28", actions.length === 14 && actions.every((a) => a.domaine === "leadership") && actions.find((a) => a.titre.startsWith("Fixer ensemble un budget « solidarité »"))?.echeance === "2027-02-28");
actionsSolo = (await A.call("GET", `/api/clients/${soloId}/actions`)).data.filter((a) => a.module === MOD8);
check("solo : règle du stock, sans embauche ni point sur les postes", actionsSolo.some((a) => a.titre.startsWith("Écrire la règle du stock")) && !actionsSolo.some((a) => a.titre.includes("embauche")) && !actionsSolo.some((a) => a.titre.startsWith("Faire le point sur chaque poste")));
const bon8 = { q1: "oui", q2: "non", q3: "oui", q4: "non", q5: "non", q6: "oui", q7: "oui", q8: "oui", q9: "non" };
r = await A.call("POST", `/api/modules-client/${mid8}/questionnaire`, { reponses: { ...bon8, q11: "non" } });
check("module 8, entreprise : la question 10 est obligatoire", r.status === 400);
r = await A.call("POST", `/api/modules-client/${mid8}/questionnaire`, { reponses: { ...bon8, q10: "parfois", q2: "oui", q3: "non", q7: "non", q9: "oui" } });
check("module 8, entreprise : 11 points sur 20 (55 %) → note 3", r.status === 201 && r.data.score.points === 11 && r.data.evaluations.leadership.note === 3 && r.data.titre === "La pression de l'entourage — diagnostic de départ", JSON.stringify(r.data?.score));
r = await A.call("POST", `/api/modules-client/${mid8Solo}/questionnaire`, { reponses: { ...bon8, q11: "oui", q1: "non", q2: "oui", q3: "non", q4: "oui", q6: "non", q7: "non", q9: "oui" } });
check("module 8, solo : 10 questions, 4 sur 20 (20 %) → note 2", r.status === 201 && r.data.score.max === 20 && r.data.score.points === 4 && r.data.evaluations.leadership.note === 2, JSON.stringify(r.data?.score));
r = await A.call("POST", `/api/modules-client/${mid8}/reperes`, { repere: "r1", valeur_depart: 120000 });
check("argent sorti pour l'entourage : cible 0 FCFA", r.status === 201 && r.data.valeur_cible === 0 && r.data.unite === "FCFA");
r = await A.call("POST", `/api/modules-client/${mid8}/reperes`, { repere: "r2", valeur_depart: 160 });
check("aides / budget : cible 100 %, doit baisser", r.status === 201 && r.data.valeur_cible === 100 && r.data.sens === "baisse");
r = await CA.call("PATCH", `/api/modules-client/${mid8}`, { statut: "termine" });
check("module 8 : le client ne peut pas le terminer", r.status === 403);

console.log("\n14. Nettoyage");
for (const [id, nom] of [[cid, "Client mod-ent"], [soloId, "Client mod-solo"]]) {
  r = await A.call("DELETE", `/api/dev/clients/${id}`, { confirmation: nom });
  check(`dossier de test supprimé (${nom})`, r.status === 200, JSON.stringify(r.data));
}
check("la suppression du client emporte ses modules", (await A.call("GET", `/api/clients/${cid}/modules`)).status === 404);

console.log(`\nRésultat : ${ok} réussis, ${ko} échoués\n`);
process.exit(ko ? 1 : 0);
