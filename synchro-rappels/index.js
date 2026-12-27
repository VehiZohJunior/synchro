// SYNCHRO — envoi des rappels « Mon agenda » (notifications push appli fermée).
// Déclenché à 7h, 12h, 18h (UTC = Abidjan). Pour chaque client ayant une activité à rappeler
// aujourd'hui, envoie un push SANS contenu à chacun de ses appareils abonnés ; le service worker
// affiche alors un message générique. Nettoie les abonnements expirés (404/410).

import { importerClePrivee, enteteVapid } from "./vapid.js";

async function envoyerAUnAppareil(clePrivee, env, abo) {
  let authorization;
  try {
    authorization = await enteteVapid(clePrivee, env.VAPID_PUBLIQUE, abo.endpoint, env.VAPID_SUJET);
  } catch {
    return; // endpoint illisible : on ignore
  }
  let res;
  try {
    res = await fetch(abo.endpoint, {
      method: "POST",
      headers: { Authorization: authorization, TTL: "86400", Urgency: "normal" },
    });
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

    // Clients ayant au moins une activité « à faire » dans sa fenêtre de rappel aujourd'hui
    // (dateRappel = date - rappel_jours_avant ; on veut dateRappel <= aujourd'hui <= date).
    const { results: clients } = await env.DB.prepare(
      `select distinct client_id from activites
       where statut = 'a_faire'
         and date >= ?
         and date(date, '-' || rappel_jours_avant || ' days') <= ?`
    ).bind(aujourdhui, aujourdhui).all();

    if (!clients.length) return;

    const clePrivee = await importerClePrivee(env.VAPID_PRIVE);

    for (const { client_id } of clients) {
      const { results: abos } = await env.DB.prepare(
        "select id, endpoint from push_abonnements where client_id = ?"
      ).bind(client_id).all();
      for (const abo of abos) {
        await envoyerAUnAppareil(clePrivee, env, abo);
      }
    }
  },
};
