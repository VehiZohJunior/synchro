// SYNCHRO — chiffrement Web Push (RFC 8291, Content-Encoding: aes128gcm) via WebCrypto.
// Permet d'envoyer un vrai message (le nom de l'activité) chiffré de bout en bout :
// seul le navigateur du client, avec ses clés d'abonnement (p256dh + auth), peut le lire.
// Pas de dépendance : disponible dans les Workers Cloudflare et dans Node 20+ (crypto.subtle global).

const octetsDepuisB64url = (b64) => {
  const brut = atob(b64.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(brut.length);
  for (let i = 0; i < brut.length; i++) out[i] = brut.charCodeAt(i);
  return out;
};

const concat = (...parts) => {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
};

const ENC = new TextEncoder();

// HKDF complet (extract + expand) via WebCrypto ; longueur demandée en octets.
async function hkdf(salt, ikm, info, longueur) {
  const cle = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, cle, longueur * 8);
  return new Uint8Array(bits);
}

/**
 * Chiffre `texte` pour un abonnement Web Push (clés p256dh + auth de l'appareil, en base64url).
 * Renvoie le corps binaire (Uint8Array) à POSTer avec l'en-tête Content-Encoding: aes128gcm.
 * `options.salt` (16 octets) et `options.asKeyPair` (paire ECDH P-256) servent uniquement aux
 * tests pour rendre le résultat déterministe ; en production ils sont tirés au hasard.
 */
export async function chiffrerWebPush(texte, p256dhB64, authB64, options = {}) {
  const uaPublic = octetsDepuisB64url(p256dhB64); // 65 octets : point P-256 non compressé
  const authSecret = octetsDepuisB64url(authB64); // 16 octets
  const salt = options.salt || crypto.getRandomValues(new Uint8Array(16));

  // Paire éphémère côté serveur (ECDH P-256).
  const asKeyPair =
    options.asKeyPair || (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]));
  const asPublic = new Uint8Array(await crypto.subtle.exportKey("raw", asKeyPair.publicKey)); // 65 octets

  // Secret ECDH partagé (coordonnée X, 32 octets).
  const uaPublicKey = await crypto.subtle.importKey("raw", uaPublic, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits({ name: "ECDH", public: uaPublicKey }, asKeyPair.privateKey, 256)
  );

  // IKM = HKDF(auth_secret, ecdh_secret, "WebPush: info\0" || ua_public || as_public)  — RFC 8291 §3.4.
  const keyInfo = concat(ENC.encode("WebPush: info\0"), uaPublic, asPublic);
  const ikm = await hkdf(authSecret, ecdhSecret, keyInfo, 32);

  // Clé de chiffrement et nonce — RFC 8188.
  const cekBytes = await hkdf(salt, ikm, ENC.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, ENC.encode("Content-Encoding: nonce\0"), 12);

  // Un seul enregistrement : texte + délimiteur de remplissage 0x02, chiffré en AES-128-GCM.
  const cek = await crypto.subtle.importKey("raw", cekBytes, { name: "AES-GCM" }, false, ["encrypt"]);
  const clair = concat(ENC.encode(texte), new Uint8Array([2]));
  const chiffre = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce, tagLength: 128 }, cek, clair)
  );

  // En-tête aes128gcm : salt(16) || rs(4, grand-boutiste) || idlen(1) || keyid = as_public(65) || ciphertext.
  const entete = new Uint8Array(16 + 4 + 1 + asPublic.length);
  entete.set(salt, 0);
  new DataView(entete.buffer).setUint32(16, 4096, false); // taille d'enregistrement
  entete[20] = asPublic.length; // 65
  entete.set(asPublic, 21);
  return concat(entete, chiffre);
}
