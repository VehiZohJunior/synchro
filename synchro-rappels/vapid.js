// Signature VAPID (RFC 8292) pour l'envoi Web Push sans charge utile, via WebCrypto.
// Pas de dépendance : disponible dans les Workers Cloudflare et dans Node 20+ (crypto.subtle global).

const octetsDepuisB64 = (b64) => {
  const brut = atob(b64.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(brut.length);
  for (let i = 0; i < brut.length; i++) out[i] = brut.charCodeAt(i);
  return out;
};

const b64urlDepuisOctets = (octets) => {
  let s = "";
  for (const o of octets) s += String.fromCharCode(o);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

const b64url = (texte) => b64urlDepuisOctets(new TextEncoder().encode(texte));

/** Importe la clé privée VAPID (PKCS8 base64) en clé de signature ECDSA P-256. */
export function importerClePrivee(pkcs8Base64) {
  return crypto.subtle.importKey(
    "pkcs8",
    octetsDepuisB64(pkcs8Base64),
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"]
  );
}

/** Construit un jeton JWT VAPID signé ES256 pour une audience (origine du service de push). */
export async function signerVapid(clePrivee, audience, sujet, maintenant = Date.now()) {
  const entete = b64url(JSON.stringify({ typ: "JWT", alg: "ES256" }));
  const charge = b64url(JSON.stringify({ aud: audience, exp: Math.floor(maintenant / 1000) + 12 * 3600, sub: sujet }));
  const aSigner = `${entete}.${charge}`;
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    clePrivee,
    new TextEncoder().encode(aSigner)
  );
  return `${aSigner}.${b64urlDepuisOctets(new Uint8Array(signature))}`;
}

/** En-tête Authorization complet pour un endpoint donné. */
export async function enteteVapid(clePrivee, clePublique, endpoint, sujet) {
  const audience = new URL(endpoint).origin;
  const jeton = await signerVapid(clePrivee, audience, sujet);
  return `vapid t=${jeton}, k=${clePublique}`;
}
