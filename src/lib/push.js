// SYNCHRO — notifications push « Mon agenda » (rappels appli fermée), côté navigateur.
// Le client active l'appareil sur lequel il veut être prévenu ; l'envoi des rappels à heures fixes
// est fait par le worker « synchro-rappels ». Ici : demander la permission, s'abonner, prévenir le serveur.
import { http } from "./http";
import { VAPID_PUBLIQUE } from "./pushCle";

export const pushSupporte = () =>
  typeof window !== "undefined" &&
  "serviceWorker" in navigator &&
  "PushManager" in window &&
  "Notification" in window;

function cleEnOctets(base64url) {
  const base64 = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const brut = atob(base64);
  const out = new Uint8Array(brut.length);
  for (let i = 0; i < brut.length; i++) out[i] = brut.charCodeAt(i);
  return out;
}

async function registration() {
  if (!pushSupporte()) return null;
  // Le service worker est enregistré au démarrage (main.jsx) avec la portée /espace.
  return navigator.serviceWorker.getRegistration("/espace").then((r) => r || navigator.serviceWorker.ready);
}

/** État actuel : supporté ? permission ? déjà abonné sur cet appareil ? */
export async function etatPush() {
  if (!pushSupporte()) return { supporte: false, permission: "unsupported", abonne: false };
  const reg = await registration();
  const abo = reg ? await reg.pushManager.getSubscription() : null;
  return { supporte: true, permission: Notification.permission, abonne: !!abo };
}

/** Active les rappels sur cet appareil. Renvoie {ok} ou lève une erreur claire. */
export async function activerPush(clientId) {
  if (!pushSupporte()) throw new Error("Cet appareil ne gère pas les notifications.");
  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new Error("Vous avez refusé les notifications. Vous pouvez les réautoriser dans les réglages du téléphone.");
  const reg = await registration();
  if (!reg) throw new Error("Notifications indisponibles pour le moment.");
  let abo = await reg.pushManager.getSubscription();
  if (!abo) {
    abo = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: cleEnOctets(VAPID_PUBLIQUE) });
  }
  const j = abo.toJSON();
  await http("PUT", `/api/clients/${clientId}/push`, { endpoint: j.endpoint, keys: j.keys });
  return { ok: true };
}

/** Coupe les rappels sur cet appareil. */
export async function couperPush(clientId) {
  const reg = await registration();
  const abo = reg ? await reg.pushManager.getSubscription() : null;
  const endpoint = abo?.endpoint;
  if (abo) await abo.unsubscribe().catch(() => {});
  if (endpoint) await http("DELETE", `/api/clients/${clientId}/push`, { endpoint }).catch(() => {});
  return { ok: true };
}
