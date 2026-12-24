// SYNCHRO — « Ma comptabilité » (journal de gestion du client, rempli par le client et/ou son consultant).
// Enregistrements : PUT idempotent (identifiant créé par l'appareil → renvoi sans doublon, saisie sans réseau).
// Les bilans sont calculés à l'écran à partir des enregistrements (shared/compta.js).

import { NETTOYEURS, COLLECTIONS, nettoyerDepart, MAX_ELEMENTS } from "../shared/compta.js";

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const lire = (s) => {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
};

export async function handleCompta({ request, env, auth, path, method, h }) {
  const { HttpError, json, readBody, nowIso, clientAccess } = h;
  if (!path.startsWith("/api/clients/") || !path.includes("/compta")) return null;
  const auteurDe = (mode) => (mode === "coach" ? "coach" : "client");
  const valider = (fn, v) => {
    try {
      return fn(v);
    } catch (e) {
      throw new HttpError(400, e.message);
    }
  };

  let m = path.match(/^\/api\/clients\/([\w-]+)\/compta$/);
  if (m && method === "GET") {
    await clientAccess(env, auth, m[1]);
    const [el, dep] = await env.DB.batch([
      env.DB.prepare("select id, coll, valeurs, auteur, created_at, updated_at from compta_elements where client_id = ?").bind(m[1]),
      env.DB.prepare("select valeurs, auteur, updated_at from compta_depart where client_id = ?").bind(m[1]),
    ]);
    const d = dep.results[0];
    return json({
      elements: el.results.map((r) => ({ ...r, valeurs: lire(r.valeurs) })).filter((r) => r.valeurs),
      depart: d ? { ...lire(d.valeurs), auteur: d.auteur, updated_at: d.updated_at } : null,
    });
  }

  m = path.match(/^\/api\/clients\/([\w-]+)\/compta\/depart$/);
  if (m && method === "PUT") {
    const mode = await clientAccess(env, auth, m[1]);
    const v = valider(nettoyerDepart, (await readBody(request)).valeurs);
    const now = nowIso();
    await env.DB.prepare(
      "insert into compta_depart (client_id, valeurs, auteur, updated_at) values (?, ?, ?, ?) on conflict (client_id) do update set valeurs = excluded.valeurs, auteur = excluded.auteur, updated_at = excluded.updated_at"
    ).bind(m[1], JSON.stringify(v), auteurDe(mode), now).run();
    return json({ ...v, auteur: auteurDe(mode), updated_at: now });
  }

  m = path.match(/^\/api\/clients\/([\w-]+)\/compta\/(mouvement|engagement|opportunite|charge|epargne)\/([^/]+)$/);
  if (m && (method === "PUT" || method === "DELETE")) {
    const [, clientId, coll, id] = m;
    if (!COLLECTIONS.includes(coll) || !ID.test(id)) throw new HttpError(400, "Identifiant invalide.");
    const mode = await clientAccess(env, auth, clientId);
    const exist = await env.DB.prepare("select client_id, coll, created_at from compta_elements where id = ?").bind(id).first();
    if (exist && (exist.client_id !== clientId || exist.coll !== coll)) throw new HttpError(404, "Introuvable.");

    if (method === "DELETE") {
      if (!exist) return json({ ok: true }); // déjà supprimé, ou jamais arrivé : sans risque
      const stmts = [env.DB.prepare("delete from compta_elements where id = ?").bind(id)];
      // Une créance/dette supprimée : ses paiements restent (l'argent a bien bougé) mais ne lui sont plus rattachés.
      if (coll === "engagement") {
        stmts.push(
          env.DB.prepare("update compta_elements set valeurs = json_set(valeurs, '$.lien_id', '') where client_id = ? and coll = 'mouvement' and json_extract(valeurs, '$.lien_id') = ?").bind(clientId, id)
        );
      }
      await env.DB.batch(stmts);
      return json({ ok: true });
    }

    const v = valider(NETTOYEURS[coll], (await readBody(request)).valeurs);
    if (coll === "mouvement" && v.lien_id) {
      const eng = await env.DB.prepare("select valeurs from compta_elements where id = ? and client_id = ? and coll = 'engagement'").bind(v.lien_id, clientId).first();
      const type = eng && lire(eng.valeurs)?.type;
      if (!type) throw new HttpError(400, "La créance ou la dette liée est introuvable.");
      if ((type === "creance" && v.sens !== "entree") || (type === "dette" && v.sens !== "sortie")) throw new HttpError(400, "Ce paiement ne correspond pas à la créance ou à la dette choisie.");
    }
    const now = nowIso();
    if (!exist) {
      const n = await env.DB.prepare("select count(*) as n from compta_elements where client_id = ?").bind(clientId).first();
      if (n.n >= MAX_ELEMENTS) throw new HttpError(400, "La comptabilité de ce client est pleine. Contactez votre consultant.");
    }
    await env.DB.prepare(
      `insert into compta_elements (id, client_id, coll, valeurs, auteur, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?)
       on conflict (id) do update set valeurs = excluded.valeurs, auteur = excluded.auteur, updated_at = excluded.updated_at`
    ).bind(id, clientId, coll, JSON.stringify(v), auteurDe(mode), exist?.created_at || now, now).run();
    return json({ id, coll, valeurs: v, auteur: auteurDe(mode), created_at: exist?.created_at || now, updated_at: now }, exist ? 200 : 201);
  }

  return null;
}
