// Tests de Mon agenda (migration 0014, worker/planning.js).
// Le client gère toutes ses activités ; le consultant propriétaire peut en ajouter et ne gérer que les siennes.
// Usage : node tests/api-planning.mjs <urlDeBase>   (CODE_COACH=... si le code d'inscription est exigé)
import { occurrencesSerie, decalerMois, MAX_OCCURRENCES } from "../shared/planning.js";
const BASE = process.argv[2] || "http://127.0.0.1:8787";
const run = Date.now().toString(36);
const pw = "motdepasse-test-123";
const IP = "198.51.100.11";
let ok = 0, ko = 0;
const check = (n, c, extra = "") => { if (c) { ok++; console.log("  ✓", n); } else { ko++; console.log("  ✗ ÉCHEC :", n, extra); } };
const uuid = () => globalThis.crypto.randomUUID();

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
console.log("\nMon agenda — base :", BASE);

async function clientActive(coach, label) {
  const r = await coach.call("POST", "/api/clients", { nom: `Agenda ${label}`, email: `agenda-${label}-${run}@test.invalid`, profil: "solo" });
  const id = r.data?.id;
  const inv = await coach.call("POST", `/api/clients/${id}/invite`, {});
  const sess = new S();
  await sess.call("POST", "/api/auth/activate", { token: new URL(inv.data.url).searchParams.get("token"), password: pw, consent: true });
  return { id, sess };
}

let r = await A.call("POST", "/api/auth/signup-coach", { code: process.env.CODE_COACH, email: `agenda-a-${run}@test.invalid`, password: pw, nom: "Coach Agenda A" });
check("consultant A créé", r.status === 201, `statut ${r.status}`);
r = await B.call("POST", "/api/auth/signup-coach", { code: process.env.CODE_COACH, email: `agenda-b-${run}@test.invalid`, password: pw, nom: "Coach Agenda B" });
check("consultant B créé", r.status === 201);

const c1 = await clientActive(A, "c1"); const cid = c1.id; Object.assign(C, c1.sess);
const c2 = await clientActive(A, "c2"); const cid2 = c2.id; Object.assign(D, c2.sess);
check("deux clients activés", !!cid && !!cid2);

const base = `/api/clients/${cid}/activites`;

console.log("\n1. Création et relecture");
r = await C.call("GET", base);
check("agenda vide au départ", r.status === 200 && Array.isArray(r.data) && r.data.length === 0);
const a1 = uuid();
r = await C.call("PUT", `${base}/${a1}`, { titre: "Appeler le fournisseur", date: "2027-01-15", heure: "09:30", note: "avant la livraison", rappel_jours_avant: 3 });
check("activité créée (201, auteur client)", r.status === 201 && r.data?.auteur === "client" && r.data?.titre === "Appeler le fournisseur", `statut ${r.status}`);
check("champs enregistrés", r.data?.date === "2027-01-15" && r.data?.heure === "09:30" && r.data?.rappel_jours_avant === 3 && r.data?.statut === "a_faire" && r.data?.fait_le === null);
const cree1 = r.data?.created_at;
r = await C.call("PUT", `${base}/${a1}`, { titre: "Appeler le fournisseur (corrigé)", date: "2027-01-16", rappel_jours_avant: 0 });
check("même id rejoué → 200, created_at conservé", r.status === 200 && r.data?.created_at === cree1 && r.data?.titre === "Appeler le fournisseur (corrigé)" && r.data?.date === "2027-01-16");

console.log("\n2. Marquer comme fait");
r = await C.call("PUT", `${base}/${a1}`, { titre: "Appeler le fournisseur (corrigé)", date: "2027-01-16", statut: "fait" });
check("passage à « fait » pose fait_le", r.status === 200 && r.data?.statut === "fait" && !!r.data?.fait_le);
const faitLe1 = r.data?.fait_le;
r = await C.call("PUT", `${base}/${a1}`, { titre: "Appeler le fournisseur (corrigé)", date: "2027-01-16", statut: "fait" });
check("rejeu « fait » garde le même fait_le", r.data?.fait_le === faitLe1);
r = await C.call("PUT", `${base}/${a1}`, { titre: "Appeler le fournisseur (corrigé)", date: "2027-01-16", statut: "a_faire" });
check("retour à « à faire » efface fait_le", r.data?.statut === "a_faire" && r.data?.fait_le === null);

console.log("\n3. Validations");
r = await C.call("PUT", `${base}/${uuid()}`, { titre: "   ", date: "2027-01-15" });
check("titre vide → refusé (400)", r.status === 400);
r = await C.call("PUT", `${base}/${uuid()}`, { titre: "x", date: "pas-une-date" });
check("date invalide → refusé (400)", r.status === 400);
r = await C.call("PUT", `${base}/${uuid()}`, { titre: "x", date: "2027-13-40" });
check("date hors calendrier → refusé (400)", r.status === 400);
r = await C.call("PUT", `${base}/${uuid()}`, { titre: "x", date: "2027-01-15", heure: "25:99" });
check("heure invalide → refusé (400)", r.status === 400);
r = await C.call("PUT", `${base}/${uuid()}`, { titre: "x", date: "2027-01-15", note: "x".repeat(1001) });
check("note trop longue → refusé (400)", r.status === 400);
r = await C.call("PUT", `${base}/${uuid()}`, { titre: "x", date: "2027-01-15", rappel_jours_avant: 2 });
check("rappel hors liste → refusé (400)", r.status === 400);
r = await C.call("PUT", `${base}/${uuid()}`, { titre: "x", date: "2027-01-15", statut: "annule" });
check("statut invalide → refusé (400)", r.status === 400);
r = await C.call("PUT", `${base}/pas-un-uuid`, { titre: "x", date: "2027-01-15" });
check("identifiant non-UUID → refusé (400)", r.status === 400);

console.log("\n4. Liste et heure facultative");
const a2 = uuid();
r = await C.call("PUT", `${base}/${a2}`, { titre: "Relire le tableau de caisse", date: "2027-01-20" });
check("activité sans heure acceptée (heure = null)", r.status === 201 && r.data?.heure === null);
r = await C.call("GET", base);
check("la liste contient les deux activités", r.status === 200 && r.data.length === 2);

console.log("\n5. Suppression");
r = await C.call("DELETE", `${base}/${a2}`);
check("activité supprimée (200)", r.status === 200 && r.data?.supprime === true);
r = await C.call("GET", base);
check("elle a disparu de la liste", !r.data.some((x) => x.id === a2));
r = await C.call("DELETE", `${base}/${a2}`);
check("re-supprimer est sans effet (200)", r.status === 200);

console.log("\n6. Cloisonnement");
r = await anon.call("GET", base);
check("non connecté → 401", r.status === 401);
r = await B.call("PUT", `${base}/${uuid()}`, { titre: "x", date: "2027-01-15" });
check("un consultant étranger ne crée pas d'activité (404)", r.status === 404);
r = await A.call("GET", base);
check("le consultant propriétaire lit l'agenda (200)", r.status === 200 && Array.isArray(r.data));
r = await C.call("GET", `/api/clients/${cid2}/activites`);
check("un client ne lit pas l'agenda d'un autre (403)", r.status === 403);
r = await B.call("GET", base);
check("un consultant ne lit pas l'agenda du client d'un autre (404)", r.status === 404);
const aChezD = uuid();
r = await D.call("PUT", `/api/clients/${cid2}/activites/${aChezD}`, { titre: "chez c2", date: "2027-01-15" });
check("c2 crée une activité chez lui", r.status === 201);
r = await C.call("PUT", `${base}/${aChezD}`, { titre: "vol d'identifiant", date: "2027-01-15" });
check("un identifiant d'un autre dossier → 404", r.status === 404);

console.log("\n7. Activités récurrentes (série)");
const serie = uuid();
const aSerie = uuid();
r = await C.call("PUT", `${base}/${aSerie}`, { titre: "Point hebdo", date: "2027-02-01", rappel_jours_avant: 1, serie_id: serie });
check("occurrence créée avec serie_id (201)", r.status === 201 && r.data?.serie_id === serie, `statut ${r.status}`);
r = await C.call("PUT", `${base}/${aSerie}`, { titre: "Point hebdo", date: "2027-02-01", statut: "fait" });
check("serie_id conservé quand on omet le champ (bascule fait)", r.status === 200 && r.data?.serie_id === serie);
r = await C.call("PUT", `${base}/${uuid()}`, { titre: "x", date: "2027-02-01", serie_id: "pas-un-uuid" });
check("serie_id invalide → refusé (400)", r.status === 400);
r = await C.call("PUT", `${base}/${uuid()}`, { titre: "ponctuelle", date: "2027-02-02" });
check("activité sans série → serie_id null", r.status === 201 && r.data?.serie_id === null);

console.log("\n8. Le consultant ajoute des activités (D)");
const aCoach = uuid();
r = await A.call("PUT", `${base}/${aCoach}`, { titre: "Envoyer le tableau de caisse", date: "2027-03-01", rappel_jours_avant: 1 });
check("le consultant propriétaire crée une activité (201, auteur coach)", r.status === 201 && r.data?.auteur === "coach", `statut ${r.status}`);
r = await C.call("GET", base);
check("le client voit l'activité ajoutée par le consultant", r.data.some((x) => x.id === aCoach && x.auteur === "coach"));
r = await A.call("PUT", `${base}/${a1}`, { titre: "modif par le coach", date: "2027-01-16" });
check("le consultant ne modifie pas une activité du client (403)", r.status === 403);
r = await A.call("DELETE", `${base}/${a1}`);
check("le consultant ne supprime pas une activité du client (403)", r.status === 403);
r = await C.call("PUT", `${base}/${aCoach}`, { titre: "Envoyer le tableau de caisse", date: "2027-03-01", statut: "fait" });
check("le client peut agir sur l'activité du consultant (reste auteur coach)", r.status === 200 && r.data?.statut === "fait" && r.data?.auteur === "coach");
r = await A.call("DELETE", `${base}/${aCoach}`);
check("le consultant supprime son propre ajout (200)", r.status === 200 && r.data?.supprime === true);
r = await C.call("GET", base);
check("l'activité du consultant a bien disparu", !r.data.some((x) => x.id === aCoach));

console.log("\n9. Calcul des occurrences (logique partagée)");
check("hebdo : une par semaine, fin incluse", JSON.stringify(occurrencesSerie("2027-02-01", "semaine", "2027-02-22")) === JSON.stringify(["2027-02-01", "2027-02-08", "2027-02-15", "2027-02-22"]));
check("mensuel : même quantième chaque mois", JSON.stringify(occurrencesSerie("2027-01-15", "mois", "2027-03-15")) === JSON.stringify(["2027-01-15", "2027-02-15", "2027-03-15"]));
check("mensuel : 31 → dernier jour du mois court", decalerMois("2027-01-31", 1) === "2027-02-28");
check("fin avant début → aucune occurrence", occurrencesSerie("2027-02-10", "semaine", "2027-02-01").length === 0);
check("fréquence inconnue → aucune occurrence", occurrencesSerie("2027-02-01", "annee", "2030-01-01").length === 0);
check("plafond respecté", occurrencesSerie("2020-01-01", "semaine", "2030-01-01").length === MAX_OCCURRENCES);

console.log(`\nRésultat : ${ok} réussis, ${ko} échecs`);
process.exit(ko ? 1 : 0);
