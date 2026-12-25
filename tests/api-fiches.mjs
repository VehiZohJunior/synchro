// Tests des fiches outils remplies (migration 0008, worker/fiches.js).
// Client et consultant remplissent les fiches des modules lancés pour ce client : lignes de tableau,
// formulaires (exemplaires) et document (blancs/cases). PUT idempotent par identifiant d'appareil.
// Usage : node tests/api-fiches.mjs <urlDeBase>   (CODE_COACH=... si le code d'inscription est exigé)
const BASE = process.argv[2] || "http://127.0.0.1:8787";
const run = Date.now().toString(36);
const pw = "motdepasse-test-123";
const IP = "198.51.100.10";
let ok = 0, ko = 0;
const check = (n, c, extra = "") => { if (c) { ok++; console.log("  ✓", n); } else { ko++; console.log("  ✗ ÉCHEC :", n, extra); } };
const uuid = () => globalThis.crypto.randomUUID();
const MOD = "caisse-melangee";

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

const A = new S(), B = new S(), C = new S(), anon = new S();
console.log("\nFiches outils — base :", BASE);

// --- Mise en place : consultant A (+ B pour l'isolation), un client activé, le module lancé.
async function clientActive(coach, label) {
  const r = await coach.call("POST", "/api/clients", { nom: `Fiche ${label}`, email: `fiche-${label}-${run}@test.invalid`, profil: "solo" });
  const id = r.data?.id;
  const inv = await coach.call("POST", `/api/clients/${id}/invite`, {});
  const sess = new S();
  await sess.call("POST", "/api/auth/activate", { token: new URL(inv.data.url).searchParams.get("token"), password: pw, consent: true });
  return { id, sess };
}

let r = await A.call("POST", "/api/auth/signup-coach", { code: process.env.CODE_COACH, email: `fiche-a-${run}@test.invalid`, password: pw, nom: "Coach Fiche A" });
check("consultant A créé", r.status === 201, `statut ${r.status}`);
r = await B.call("POST", "/api/auth/signup-coach", { code: process.env.CODE_COACH, email: `fiche-b-${run}@test.invalid`, password: pw, nom: "Coach Fiche B" });
check("consultant B créé", r.status === 201);

const c1 = await clientActive(A, "c1"); const cid = c1.id; Object.assign(C, c1.sess);
const c2 = await clientActive(A, "c2"); const cid2 = c2.id;
check("deux clients activés", !!cid && !!cid2);
r = await A.call("POST", `/api/clients/${cid}/modules`, { module: MOD, lance_le: "2026-12-28" });
check("module lancé pour le client 1", r.status === 201, `statut ${r.status}`);
r = await A.call("POST", `/api/clients/${cid2}/modules`, { module: MOD, lance_le: "2026-12-28" });
check("module lancé pour le client 2", r.status === 201);

const base = `/api/clients/${cid}/fiches`;

console.log("\n1. Lignes de tableau (cahier de caisse)");
r = await C.call("GET", base);
check("aucune fiche remplie au départ", r.status === 200 && r.data?.lignes?.length === 0 && r.data?.saisies?.length === 0);
const l1 = uuid();
r = await C.call("PUT", `${base}/${MOD}/cahier-caisse/lignes/${l1}`, { partie: "ligne", valeurs: { Date: "2026-12-28", "Libellé": "Vente", "Entrée": "50 000", "Vérifié le soir": true } });
check("ligne enregistrée (201, auteur client)", r.status === 201 && r.data?.auteur === "client", `statut ${r.status}`);
check("case cochée → « oui »", r.data?.valeurs?.["Vérifié le soir"] === "oui");
const cree1 = r.data?.created_at;
r = await C.call("PUT", `${base}/${MOD}/cahier-caisse/lignes/${l1}`, { partie: "ligne", valeurs: { Date: "2026-12-28", "Libellé": "Vente corrigée", "Entrée": "60 000" } });
check("même id rejoué → mise à jour, created_at conservé", r.status === 200 && r.data?.created_at === cree1 && r.data?.valeurs?.["Libellé"] === "Vente corrigée");
r = await C.call("PUT", `${base}/${MOD}/cahier-caisse/lignes/${l1}`, { partie: "exemplaire", valeurs: {} });
check("changer la nature (ligne→exemplaire) refusé (400)", r.status === 400);
r = await C.call("PUT", `${base}/${MOD}/cahier-caisse/lignes/${uuid()}`, { partie: "ligne", valeurs: { "Colonne inventée": "x" } });
check("colonne inconnue → refusé (400)", r.status === 400);
r = await C.call("PUT", `${base}/${MOD}/cahier-caisse/lignes/${uuid()}`, { partie: "ligne", valeurs: { "Libellé": "x".repeat(601) } });
check("case trop longue → refusé (400)", r.status === 400);
r = await C.call("PUT", `${base}/${MOD}/cahier-caisse/lignes/pas-un-uuid`, { partie: "ligne", valeurs: { "Libellé": "x" } });
check("identifiant non-UUID → refusé (400)", r.status === 400);

console.log("\n2. Formulaire (bon de sortie, exemplaires)");
const e1 = uuid();
r = await C.call("PUT", `${base}/${MOD}/bon-sortie/lignes/${e1}`, { partie: "exemplaire", valeurs: { Date: "2026-12-28", Montant: "20 000", Motif: "Avance" } });
check("exemplaire enregistré (201)", r.status === 201 && r.data?.partie === "exemplaire");

console.log("\n3. Document à compléter (calcul de la rémunération)");
r = await C.call("PUT", `${base}/${MOD}/calcul-remuneration`, { patch: { blancs: { e0_0: "100 000" } } });
check("un blanc enregistré (200)", r.status === 200 && r.data?.document?.blancs?.e0_0 === "100 000", `statut ${r.status}`);
r = await C.call("PUT", `${base}/${MOD}/calcul-remuneration`, { patch: { blancs: { e1_0: "90 000" } } });
check("2e blanc fusionné dans le document", r.data?.document?.blancs?.e0_0 === "100 000" && r.data?.document?.blancs?.e1_0 === "90 000");
r = await C.call("PUT", `${base}/${MOD}/calcul-remuneration`, { patch: { blancs: { e0_0: "" } } });
check("blanc vidé → effacé du document", r.data?.document?.blancs?.e0_0 === undefined && r.data?.document?.blancs?.e1_0 === "90 000");
r = await C.call("PUT", `${base}/${MOD}/calcul-remuneration`, { patch: { blancs: { e9_0: "x" } } });
check("blanc inexistant → refusé (400)", r.status === 400);
r = await C.call("PUT", `${base}/${MOD}/calcul-remuneration`, { patch: "pas un objet" });
check("patch non-objet → refusé (400)", r.status === 400);

console.log("\n4. Fiche d'un module non lancé / fiche inconnue");
r = await C.call("PUT", `${base}/tresorerie-aveugle/suivi-tresorerie/lignes/${uuid()}`, { partie: "ligne", valeurs: { x: "y" } });
check("fiche d'un module non lancé → 404", r.status === 404);
r = await C.call("PUT", `${base}/${MOD}/fiche-inexistante/lignes/${uuid()}`, { partie: "ligne", valeurs: { x: "y" } });
check("fiche inconnue → 404", r.status === 404);

console.log("\n5. Le consultant remplit aussi, et relit tout");
const l2 = uuid();
r = await A.call("PUT", `${base}/${MOD}/cahier-caisse/lignes/${l2}`, { partie: "ligne", valeurs: { Date: "2026-12-29", "Libellé": "Note du consultant" } });
check("le consultant enregistre une ligne (auteur coach)", r.status === 201 && r.data?.auteur === "coach");
r = await C.call("GET", base);
check("le client relit : 3 lignes, 1 document", r.data?.lignes?.length === 3 && r.data?.saisies?.length === 1);

console.log("\n6. Suppression de ligne");
r = await C.call("DELETE", `${base}/${MOD}/cahier-caisse/lignes/${l1}`);
check("ligne supprimée (200)", r.status === 200);
r = await C.call("GET", base);
check("la ligne a disparu", !r.data?.lignes?.some((x) => x.id === l1));
r = await C.call("DELETE", `${base}/${MOD}/cahier-caisse/lignes/${l1}`);
check("re-supprimer est sans effet (200)", r.status === 200);

console.log("\n7. Cloisonnement");
r = await anon.call("GET", base);
check("non connecté → 401", r.status === 401);
r = await C.call("GET", `/api/clients/${cid2}/fiches`);
check("un client ne lit pas les fiches d'un autre (403)", r.status === 403);
r = await A.call("PUT", `/api/clients/${cid2}/fiches/${MOD}/cahier-caisse/lignes/${l2}`, { partie: "ligne", valeurs: { "Libellé": "x" } });
check("une ligne n'appartient pas à la fiche d'un autre client (404)", r.status === 404);
r = await B.call("GET", base);
check("un consultant ne lit pas les fiches du client d'un autre (404)", r.status === 404);

console.log(`\nRésultat : ${ok} réussis, ${ko} échecs`);
process.exit(ko ? 1 : 0);
