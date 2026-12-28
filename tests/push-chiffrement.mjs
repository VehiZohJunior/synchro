// Test pur (sans réseau) du chiffrement Web Push (RFC 8291).
// On simule un abonnement : on crée une paire ECDH « navigateur » (UA), on chiffre un message
// avec chiffrerWebPush, puis on le DÉCHIFFRE avec la clé privée du navigateur et on vérifie
// qu'on retrouve le texte exact. Valide toute la chaîne (ECDH + HKDF + AES-GCM + format aes128gcm).
// Node 20+ (crypto.subtle global). Lancer : node tests/push-chiffrement.mjs

import { chiffrerWebPush } from "../synchro-rappels/chiffrement.js";

let reussis = 0,
  echecs = 0;
const check = (nom, ok, info) => {
  if (ok) {
    reussis++;
    console.log("  ✓", nom);
  } else {
    echecs++;
    console.log("  ✗", nom, info ? "— " + info : "");
  }
};

const ENC = new TextEncoder();
const DEC = new TextDecoder();
const concat = (...ps) => {
  const n = ps.reduce((a, p) => a + p.length, 0);
  const o = new Uint8Array(n);
  let k = 0;
  for (const p of ps) {
    o.set(p, k);
    k += p.length;
  }
  return o;
};
const b64url = (octets) => {
  let s = "";
  for (const o of octets) s += String.fromCharCode(o);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

async function hkdf(salt, ikm, info, lon) {
  const cle = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, cle, lon * 8));
}

// Déchiffre côté « navigateur » avec sa clé privée ECDH (rôles inversés par rapport au serveur).
async function dechiffrer(corps, uaPrivee, uaPublic, authSecret) {
  const salt = corps.slice(0, 16);
  const idlen = corps[20];
  const asPublic = corps.slice(21, 21 + idlen);
  const chiffre = corps.slice(21 + idlen);
  const asKey = await crypto.subtle.importKey("raw", asPublic, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: asKey }, uaPrivee, 256));
  const keyInfo = concat(ENC.encode("WebPush: info\0"), uaPublic, asPublic);
  const ikm = await hkdf(authSecret, ecdh, keyInfo, 32);
  const cekBytes = await hkdf(salt, ikm, ENC.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, ENC.encode("Content-Encoding: nonce\0"), 12);
  const cek = await crypto.subtle.importKey("raw", cekBytes, { name: "AES-GCM" }, false, ["decrypt"]);
  const clair = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: nonce, tagLength: 128 }, cek, chiffre));
  const n = clair.length && clair[clair.length - 1] === 2 ? clair.length - 1 : clair.length; // retirer le délimiteur 0x02
  return DEC.decode(clair.slice(0, n));
}

async function nouvelAbonnement() {
  const paire = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const uaPublic = new Uint8Array(await crypto.subtle.exportKey("raw", paire.publicKey));
  const authSecret = crypto.getRandomValues(new Uint8Array(16));
  return { privee: paire.privateKey, uaPublic, authSecret, p256dh: b64url(uaPublic), auth: b64url(authSecret) };
}

console.log("\nChiffrement Web Push (RFC 8291)");
const texte = JSON.stringify({ titre: "Rappel SYNCHRO", corps: "Pensez à : appeler le fournisseur" });
const a = await nouvelAbonnement();
const corps = await chiffrerWebPush(texte, a.p256dh, a.auth);

check("en-tête : idlen = 65 (clé publique serveur)", corps[20] === 65);
check("le corps contient l'en-tête (86) + le ciphertext", corps.length > 86);

const retrouve = await dechiffrer(corps, a.privee, a.uaPublic, a.authSecret);
check("aller-retour : le navigateur retrouve le texte exact", retrouve === texte, retrouve);

// Une autre paire de clés ne doit PAS pouvoir déchiffrer.
const b = await nouvelAbonnement();
let refuse = false;
try {
  await dechiffrer(corps, b.privee, b.uaPublic, b.authSecret);
} catch {
  refuse = true;
}
check("une autre clé ne peut pas déchiffrer (GCM échoue)", refuse);

// Deux chiffrements du même texte diffèrent (salt + clé éphémère aléatoires).
const corps2 = await chiffrerWebPush(texte, a.p256dh, a.auth);
check("deux envois du même texte produisent des corps différents", b64url(corps) !== b64url(corps2));

console.log(`\nRésultat : ${reussis} réussis, ${echecs} échecs`);
process.exit(echecs ? 1 : 0);
