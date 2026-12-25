// Tests de la messagerie client ↔ consultant (migration 0012).
// Le consultant crée un client, l'invite, le client active son compte : on a alors les deux côtés
// d'une vraie conversation, tous rattachés au même consultant (déterministe).
// Usage : node tests/api-messages.mjs <urlDeBase>   (CODE_COACH=... si le code d'inscription est exigé)
const BASE = process.argv[2] || "http://127.0.0.1:8787";
const run = Date.now().toString(36);
const pw = "motdepasse-test-123";
const IP = "198.51.100.9"; // IP de test propre à ce fichier (limiteurs isolés)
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

const A = new S(), B = new S(), C = new S(), anon = new S();
console.log("\nMessagerie client ↔ consultant — base :", BASE);

// --- Mise en place : consultant A, un 2e consultant B (pour l'isolation), un client activé rattaché à A.
let r = await A.call("POST", "/api/auth/signup-coach", { code: process.env.CODE_COACH, email: `mess-a-${run}@test.invalid`, password: pw, nom: "Coach Mess A" });
check("consultant A créé", r.status === 201, `statut ${r.status}`);
r = await B.call("POST", "/api/auth/signup-coach", { code: process.env.CODE_COACH, email: `mess-b-${run}@test.invalid`, password: pw, nom: "Coach Mess B" });
check("consultant B créé", r.status === 201, `statut ${r.status}`);

r = await A.call("POST", "/api/clients", { nom: "Client Mess", email: `mess-c-${run}@test.invalid`, profil: "solo" });
const cid = r.data?.id;
check("client créé par A", r.status === 201 && !!cid, `statut ${r.status}`);
r = await A.call("POST", "/api/clients", { nom: "Client Mess 2", email: `mess-c2-${run}@test.invalid`, profil: "solo" });
const cid2 = r.data?.id;
check("2e client créé par A", r.status === 201 && !!cid2);

r = await A.call("POST", `/api/clients/${cid}/invite`, {});
const token = (() => { try { return new URL(r.data.url).searchParams.get("token"); } catch { return null; } })();
check("invitation générée", r.status === 200 && !!token, `statut ${r.status}`);
r = await C.call("POST", "/api/auth/activate", { token, password: pw, consent: true });
check("le client active son compte (session ouverte)", r.status === 200 && r.data?.role === "client", `statut ${r.status}`);

const base = `/api/clients/${cid}/messages`;

console.log("\n1. Le client écrit — contrôles");
r = await C.call("GET", base);
check("conversation vide au départ", r.status === 200 && Array.isArray(r.data?.messages) && r.data.messages.length === 0);
r = await C.call("PUT", `${base}/pas-un-uuid`, { texte: "x" });
check("identifiant non-UUID → refusé (400)", r.status === 400);
const id1 = uuid();
r = await C.call("PUT", `${base}/${id1}`, { texte: "   " });
check("message vide → refusé (400)", r.status === 400);
r = await C.call("PUT", `${base}/${id1}`, { texte: "x".repeat(2001) });
check("message trop long → refusé (400)", r.status === 400);
r = await C.call("PUT", `${base}/${id1}`, { texte: "Bonjour consultant" });
check("message envoyé (201, auteur client)", r.status === 201 && r.data?.auteur === "client" && r.data?.texte === "Bonjour consultant", `statut ${r.status}`);
r = await C.call("PUT", `${base}/${id1}`, { texte: "texte modifié" });
check("même id rejoué → message inchangé (jamais modifié)", r.status === 200 && r.data?.texte === "Bonjour consultant");
r = await C.call("GET", base);
check("la conversation contient 1 message", r.data?.messages?.length === 1 && r.data.messages[0].auteur === "client");

console.log("\n2. Le consultant voit la conversation et répond");
r = await A.call("GET", "/api/coach/messages");
let conv = (Array.isArray(r.data) ? r.data : []).find((x) => x.client_id === cid);
check("la conversation remonte au tableau de bord du consultant", !!conv);
check("1 message non lu côté consultant", conv?.non_lus === 1, `non_lus=${conv?.non_lus}`);
check("aperçu : dernier message du client", conv?.dernier_auteur === "client" && conv?.dernier_texte === "Bonjour consultant");
const id2 = uuid();
r = await A.call("PUT", `${base}/${id2}`, { texte: "Bonjour, bien reçu." });
check("le consultant répond (201, auteur coach)", r.status === 201 && r.data?.auteur === "coach", `statut ${r.status}`);
r = await A.call("GET", "/api/coach/messages");
conv = (Array.isArray(r.data) ? r.data : []).find((x) => x.client_id === cid);
check("écrire vaut lecture → 0 non lu côté consultant", conv?.non_lus === 0, `non_lus=${conv?.non_lus}`);
r = await A.call("GET", base);
check("la conversation contient 2 messages", r.data?.messages?.length === 2);

console.log("\n3. Lu / non lus côté client");
r = await C.call("GET", base);
check("le client voit 1 message non lu (la réponse)", r.data?.messages.filter((x) => x.auteur === "coach").length === 1);
r = await C.call("PUT", `${base}/lu`);
check("« j'ai lu » enregistré", r.status === 200 && !!r.data?.lu_jusqua);
r = await C.call("GET", base);
check("le repère de lecture du client couvre la réponse", (r.data?.lu?.client || "") >= (r.data?.messages.find((x) => x.auteur === "coach")?.created_at || "zzz"));

console.log("\n4. Suppression : chacun ne retire que ses propres messages");
r = await C.call("DELETE", `${base}/${id2}`);
check("le client ne peut pas supprimer un message du consultant (403)", r.status === 403);
r = await A.call("DELETE", `${base}/${id1}`);
check("le consultant ne peut pas supprimer un message du client (403)", r.status === 403);
r = await C.call("DELETE", `${base}/${id1}`);
check("le client supprime son propre message (200)", r.status === 200);
r = await C.call("GET", base);
const supprime = r.data?.messages.find((x) => x.id === id1);
check("le message supprimé garde sa bulle, sans texte", supprime?.supprime === true && supprime?.texte === "");
r = await C.call("DELETE", `${base}/${id1}`);
check("re-supprimer est sans effet (200)", r.status === 200);

console.log("\n5. Cloisonnement");
r = await anon.call("GET", base);
check("non connecté → 401", r.status === 401);
r = await C.call("GET", `/api/clients/${cid2}/messages`);
check("un client ne lit pas la conversation d'un autre (403)", r.status === 403);
r = await A.call("PUT", `/api/clients/${cid2}/messages/${id1}`, { texte: "x" });
check("un message d'une conversation n'appartient pas à une autre (404)", r.status === 404);
r = await B.call("GET", base);
check("un consultant ne lit pas la conversation du client d'un autre (404)", r.status === 404);
r = await C.call("GET", "/api/coach/messages");
check("un client n'accède pas au tableau de bord du consultant (403)", r.status === 403);

console.log(`\nRésultat : ${ok} réussis, ${ko} échecs`);
process.exit(ko ? 1 : 0);
