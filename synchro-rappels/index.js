// SYNCHRO — envoi des rappels « Mon agenda » (notifications push appli fermée).
// Déclenché à 7h, 12h, 18h (UTC = Abidjan). Pour chaque client ayant une activité à rappeler
// aujourd'hui, envoie à chacun de ses appareils abonnés une notification nommant l'activité
// (message chiffré de bout en bout, RFC 8291). Si les clés manquent, retombe sur un push sans
// contenu (le service worker affiche alors un message générique). Nettoie les abonnements expirés.

import { importerClePrivee, enteteVapid } from "./vapid.js";
import { chiffrerWebPush } from "./chiffrement.js";

// Message précis : le nom de l'activité quand il n'y en a qu'une, sinon un décompte.
function chargePour(titres) {
  if (titres.length === 1) {
    const t = titres[0] && titres[0].length > 100 ? titres[0].slice(0, 99) + "…" : titres[0] || "une activité";
    return { titre: "Rappel SYNCHRO", corps: `Pensez à : ${t}` };
  }
  return { titre: "Rappel SYNCHRO", corps: `Vous avez ${titres.length} activités à ne pas oublier aujourd'hui.` };
}

async function envoyerAUnAppareil(clePrivee, env, abo, charge) {
  let authorization;
  try {
    authorization = await enteteVapid(clePrivee, env.VAPID_PUBLIQUE, abo.endpoint, env.VAPID_SUJET);
  } catch {
    return; // endpoint illisible : on ignore
  }
  const headers = { Authorization: authorization, TTL: "86400", Urgency: "normal" };
  let body;
  if (abo.p256dh && abo.auth) {
    try {
      body = await chiffrerWebPush(JSON.stringify(charge), abo.p256dh, abo.auth);
      headers["Content-Encoding"] = "aes128gcm";
      headers["Content-Type"] = "application/octet-stream";
    } catch {
      body = undefined; // clés illisibles : push sans contenu (message générique)
    }
  }
  let res;
  try {
    res = await fetch(abo.endpoint, { method: "POST", headers, body });
  } catch {
    return; // réseau : réessai au prochain créneau
  }
  if (res.status === 404 || res.status === 410) {
    // Abonnement expiré/supprimé côté navigateur : on le retire.
    await env.DB.prepare("delete from push_abonnements where id = ?").bind(abo.id).run();
  }
}

export default {
  async scheduled(event, env) {
    const aujourdhui = new Date().toISOString().slice(0, 10);

    // Activités « à faire » dans leur fenêtre de rappel aujourd'hui, avec leur titre
    // (dateRappel = date - rappel_jours_avant ; on veut dateRappel <= aujourd'hui <= date).
    const { results: lignes } = await env.DB.prepare(
      `select client_id, titre from activites
       where statut = 'a_faire'
         and date >= ?
         and date(date, '-' || rappel_jours_avant || ' days') <= ?
       order by client_id, date`
    ).bind(aujourdhui, aujourdhui).all();

    if (!lignes.length) return;

    // Regrouper les titres par client.
    const parClient = new Map();
    for (const l of lignes) {
      if (!parClient.has(l.client_id)) parClient.set(l.client_id, []);
      parClient.get(l.client_id).push(l.titre);
    }

    const clePrivee = await importerClePrivee(env.VAPID_PRIVE);

    for (const [client_id, titres] of parClient) {
      const charge = chargePour(titres);
      const { results: abos } = await env.DB.prepare(
        "select id, endpoint, p256dh, auth from push_abonnements where client_id = ?"
      ).bind(client_id).all();
      for (const abo of abos) {
        await envoyerAUnAppareil(clePrivee, env, abo, charge);
      }
    }
  },
};
