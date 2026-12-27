// Tests des notifications push de Mon agenda (migration 0017, worker/push.js) + signature VAPID.
// Le client enregistre/retire l'appareil à prévenir (lui seul) ; l'envoi réel se teste sur un vrai téléphone.
// Usage : node tests/api-push.mjs <urlDeBase>   (CODE_COACH=... si le code d'inscription est exigé)
import { importerClePrivee, signerVapid } from "../synchro-rappels/vapid.js";

const BASE = process.argv[2] || "http://127.0.0.1:8787";
const run = Date.now().toString(36);
const pw = "motdepasse-test-123";
const IP = "198.51.100.13";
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

const A = new S(), C = new S(), D = new S(), anon = new S();
console.log("\nNotifications push — base :", BASE);

async function clientActive(coach, label) {
  const r = await coach.call("POST", "/api/clients", { nom: `Push ${label}`, email: `push-${label}-${run}@test.invalid`, profil: "solo" });
  const id = r.data?.id;
  const inv = await coach.call("POST", `/api/clients/${id}/invite`, {});
  const sess = new S();
  await sess.call("POST", "/api/auth/activate", { token: new URL(inv.data.url).searchParams.get("token"), password: pw, consent: true });
  return { id, sess };
}

let r = await A.call("POST", "/api/auth/signup-coach", { code: process.env.CODE_COACH, email: `push-a-${run}@test.invalid`, password: pw, nom: "Coach Push A" });
check("consultant A créé", r.status === 201, `statut ${r.status}`);

const c1 = await clientActive(A, "c1"); const cid = c1.id; Object.assign(C, c1.sess);
const c2 = await clientActive(A, "c2"); const cid2 = c2.id; Object.assign(D, c2.sess);

const endpoint = `https://fcm.googleapis.com/fcm/send/exemple-${run}`;
const abo = { endpoint, keys: { p256dh: "clePublique-test", auth: "secret-test" } };

// Anonyme refusé.
r = await anon.call("PUT", `/api/clients/${cid}/push`, abo);
check("anonyme refusé (401)", r.status === 401, `statut ${r.status}`);

// Création de l'abonnement par le client.
r = await C.call("PUT", `/api/clients/${cid}/push`, abo);
check("abonnement créé (201)", r.status === 201, `statut ${r.status}`);

// Rejeu du même endpoint = mise à jour, pas de doublon (200).
r = await C.call("PUT", `/api/clients/${cid}/push`, abo);
check("même endpoint rejoué (200, pas de doublon)", r.status === 200, `statut ${r.status}`);

// Endpoint invalide.
r = await C.call("PUT", `/api/clients/${cid}/push`, { endpoint: "pas-une-url" });
check("endpoint invalide refusé (400)", r.status === 400, `statut ${r.status}`);

// Le consultant n'est pas « self » : refusé.
r = await A.call("PUT", `/api/clients/${cid}/push`, abo);
check("consultant refusé sur /push (403)", r.status === 403, `statut ${r.status}`);

// Isolement : un autre client ne peut pas toucher l'abonnement d'un autre.
r = await D.call("PUT", `/api/clients/${cid}/push`, abo);
check("autre client refusé (403)", r.status === 403, `statut ${r.status}`);

// Suppression par le client, puis idempotente.
r = await C.call("DELETE", `/api/clients/${cid}/push`, { endpoint });
check("suppression OK", r.status === 200 && r.data?.supprime === true, `statut ${r.status}`);
r = await C.call("DELETE", `/api/clients/${cid}/push`, { endpoint });
check("suppression idempotente", r.status === 200, `statut ${r.status}`);

// Isolement confirmé : D a son propre dossier, ne voit pas celui de C.
r = await D.call("PUT", `/api/clients/${cid2}/push`, abo);
check("client D gère son propre agenda (201/200)", r.status === 201 || r.status === 200, `statut ${r.status}`);

// Signature VAPID (hors réseau) : jeton à 3 parties, signature de 64 octets.
const paire = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const pkcs8 = Buffer.from(await crypto.subtle.exportKey("pkcs8", paire.privateKey)).toString("base64");
const cle = await importerClePrivee(pkcs8);
const jeton = await signerVapid(cle, "https://fcm.googleapis.com", "mailto:test@synchro.app");
const parties = jeton.split(".");
check("jeton VAPID en 3 parties", parties.length === 3, `parties ${parties.length}`);
const sig = Buffer.from(parties[2].replace(/-/g, "+").replace(/_/g, "/"), "base64");
check("signature VAPID de 64 octets (ES256)", sig.length === 64, `octets ${sig.length}`);

console.log(`\nPush : ${ok} réussis, ${ko} échecs`);
process.exit(ko ? 1 : 0);
