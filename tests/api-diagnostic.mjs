// Tests du Diagnostic (migrations 0015 + 0016, worker/diagnostic.js).
// Le client s'auto-évalue, entreprise par entreprise, en trois profondeurs (express 15, approfondi 30,
// complet = toutes les questions des modules selon le profil) ;
// PUT idempotent par identifiant d'appareil ; le consultant lit seulement.
// Usage : node tests/api-diagnostic.mjs <urlDeBase>
import { CAUSE_CLES, idsAttendus } from "../shared/diagnostic.js";

const BASE = process.argv[2] || "http://127.0.0.1:8787";
const run = Date.now().toString(36);
const pw = "motdepasse-test-123";
const IP = "198.51.100.12";
let ok = 0, ko = 0;
const check = (n, c, extra = "") => { if (c) { ok++; console.log("  ✓", n); } else { ko++; console.log("  ✗ ÉCHEC :", n, extra); } };
const uuid = () => globalThis.crypto.randomUUID();

// Un jeu de réponses complet (une par cause, express). Par défaut « oui ».
const reps = (val = "oui") => Object.fromEntries(CAUSE_CLES.map((k) => [k, val]));
// Un jeu complet pour une profondeur donnée (toutes les questions attendues).
const repsProf = (profondeur, val = "oui") => Object.fromEntries(idsAttendus(profondeur).map((id) => [id, val]));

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

const A = new S(), B = new S(), C = new S(), D = new S(), anon = new S();
console.log("\nDiagnostic express — base :", BASE);

async function clientActive(coach, label) {
  const r = await coach.call("POST", "/api/clients", { nom: `Diag ${label}`, email: `diag-${label}-${run}@test.invalid`, profil: "solo" });
  const id = r.data?.id;
  const inv = await coach.call("POST", `/api/clients/${id}/invite`, {});
  const sess = new S();
  await sess.call("POST", "/api/auth/activate", { token: new URL(inv.data.url).searchParams.get("token"), password: pw, consent: true });
  return { id, sess };
}

let r = await A.call("POST", "/api/auth/signup-coach", { code: process.env.CODE_COACH, email: `diag-a-${run}@test.invalid`, password: pw, nom: "Coach Diag A" });
check("consultant A créé", r.status === 201, `statut ${r.status}`);
r = await B.call("POST", "/api/auth/signup-coach", { code: process.env.CODE_COACH, email: `diag-b-${run}@test.invalid`, password: pw, nom: "Coach Diag B" });
check("consultant B créé", r.status === 201);

const c1 = await clientActive(A, "c1"); const cid = c1.id; Object.assign(C, c1.sess);
const c2 = await clientActive(A, "c2"); const cid2 = c2.id; Object.assign(D, c2.sess);
check("deux clients activés", !!cid && !!cid2);

const base = `/api/clients/${cid}/auto-diagnostics`;

console.log("\n1. Création et relecture");
r = await C.call("GET", base);
check("aucun diagnostic au départ", r.status === 200 && Array.isArray(r.data) && r.data.length === 0);
const d1 = uuid();
r = await C.call("PUT", `${base}/${d1}`, { entreprise: "Boutique Adjamé", reponses: reps("oui") });
check("diagnostic créé (201, entreprise)", r.status === 201 && r.data?.entreprise === "Boutique Adjamé", `statut ${r.status}`);
check("réponses enregistrées (JSON)", typeof r.data?.reponses === "string" && JSON.parse(r.data.reponses)["caisse-melangee"] === "oui");
const cree1 = r.data?.created_at;
r = await C.call("PUT", `${base}/${d1}`, { entreprise: "Boutique Adjamé (corrigé)", reponses: reps("non") });
check("même id rejoué → 200, created_at conservé", r.status === 200 && r.data?.created_at === cree1 && r.data?.entreprise === "Boutique Adjamé (corrigé)");

console.log("\n2. Validations");
r = await C.call("PUT", `${base}/${uuid()}`, { entreprise: "   ", reponses: reps() });
check("entreprise vide → refusé (400)", r.status === 400);
r = await C.call("PUT", `${base}/${uuid()}`, { entreprise: "x".repeat(161), reponses: reps() });
check("entreprise trop longue → refusé (400)", r.status === 400);
r = await C.call("PUT", `${base}/${uuid()}`, { entreprise: "x" });
check("réponses manquantes → refusé (400)", r.status === 400);
{
  const partiel = reps(); delete partiel[CAUSE_CLES[0]];
  r = await C.call("PUT", `${base}/${uuid()}`, { entreprise: "x", reponses: partiel });
  check("réponses incomplètes (14/15) → refusé (400)", r.status === 400);
}
{
  const faux = reps(); faux[CAUSE_CLES[0]] = "peut-etre";
  r = await C.call("PUT", `${base}/${uuid()}`, { entreprise: "x", reponses: faux });
  check("réponse invalide → refusé (400)", r.status === 400);
}
r = await C.call("PUT", `${base}/pas-un-uuid`, { entreprise: "x", reponses: reps() });
check("identifiant non-UUID → refusé (400)", r.status === 400);

console.log("\n3. Liste (plusieurs entreprises)");
const d2 = uuid();
r = await C.call("PUT", `${base}/${d2}`, { entreprise: "Transport", reponses: reps("parfois") });
check("2e entreprise acceptée (201)", r.status === 201 && r.data?.entreprise === "Transport");
r = await C.call("GET", base);
check("la liste contient les deux diagnostics", r.status === 200 && r.data.length === 2);

console.log("\n4. Suppression");
r = await C.call("DELETE", `${base}/${d2}`);
check("diagnostic supprimé (200)", r.status === 200 && r.data?.supprime === true);
r = await C.call("GET", base);
check("il a disparu de la liste", !r.data.some((x) => x.id === d2));
r = await C.call("DELETE", `${base}/${d2}`);
check("re-supprimer est sans effet (200)", r.status === 200);

console.log("\n5. Cloisonnement");
r = await anon.call("GET", base);
check("non connecté → 401", r.status === 401);
r = await A.call("PUT", `${base}/${uuid()}`, { entreprise: "x", reponses: reps() });
check("le consultant ne crée pas de diagnostic (403)", r.status === 403);
r = await A.call("GET", base);
check("le consultant propriétaire lit les diagnostics (200)", r.status === 200 && Array.isArray(r.data));
r = await C.call("GET", `/api/clients/${cid2}/auto-diagnostics`);
check("un client ne lit pas ceux d'un autre (403)", r.status === 403);
r = await B.call("GET", base);
check("un consultant ne lit pas ceux du client d'un autre (404)", r.status === 404);
const dChezD = uuid();
r = await D.call("PUT", `/api/clients/${cid2}/auto-diagnostics/${dChezD}`, { entreprise: "chez c2", reponses: reps() });
check("c2 crée un diagnostic chez lui", r.status === 201);
r = await C.call("PUT", `${base}/${dChezD}`, { entreprise: "vol d'identifiant", reponses: reps() });
check("un identifiant d'un autre dossier → 404", r.status === 404);

console.log("\n6. Diagnostic approfondi (30 questions)");
const prof30 = repsProf("approfondi");
check("l'approfondi attend bien 30 réponses", Object.keys(prof30).length === 30);
const dA = uuid();
r = await C.call("PUT", `${base}/${dA}`, { entreprise: "Grossiste", reponses: prof30, profondeur: "approfondi" });
check("approfondi créé (201, profondeur enregistrée)", r.status === 201 && r.data?.profondeur === "approfondi", `statut ${r.status}`);
check("les 30 réponses sont gardées", typeof r.data?.reponses === "string" && Object.keys(JSON.parse(r.data.reponses)).length === 30);
r = await C.call("PUT", `${base}/${uuid()}`, { entreprise: "x", reponses: reps(), profondeur: "approfondi" });
check("approfondi avec 15 réponses seulement → refusé (400)", r.status === 400);
r = await C.call("PUT", `${base}/${uuid()}`, { entreprise: "x", reponses: prof30, profondeur: "express" });
check("express avec 30 réponses → refusé (400)", r.status === 400);
r = await C.call("PUT", `${base}/${uuid()}`, { entreprise: "x", reponses: prof30, profondeur: "xxl" });
check("profondeur inconnue → refusé (400, pas d'express à 30)", r.status === 400);
r = await C.call("GET", base);
check("la liste renvoie la profondeur", r.data.some((x) => x.id === dA && x.profondeur === "approfondi"));

console.log("\n7. Bilan complet (toutes les questions, selon le profil)");
// Le client de test est « solo » : le bilan complet retire les questions réservées aux entreprises.
const complSolo = repsProf("complet", "oui"); // idsAttendus défaut profil = solo
const nbComplet = Object.keys(complSolo).length;
check("le bilan complet dépasse l'approfondi", nbComplet > 30, `${nbComplet} questions`);
const dC = uuid();
r = await C.call("PUT", `${base}/${dC}`, { entreprise: "Coopérative", reponses: complSolo, profondeur: "complet" });
check("bilan complet créé (201, profondeur complet)", r.status === 201 && r.data?.profondeur === "complet", `statut ${r.status}`);
check("toutes les réponses du profil solo sont gardées", typeof r.data?.reponses === "string" && Object.keys(JSON.parse(r.data.reponses)).length === nbComplet);
r = await C.call("PUT", `${base}/${uuid()}`, { entreprise: "x", reponses: repsProf("approfondi"), profondeur: "complet" });
check("complet avec seulement 30 réponses → refusé (400)", r.status === 400);

console.log(`\nRésultat : ${ok} réussis, ${ko} échecs`);
process.exit(ko ? 1 : 0);
