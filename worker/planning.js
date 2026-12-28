// SYNCHRO — Mon agenda (migration 0014).
// Le client note ses activités datées pour ne pas les oublier ; les rappels s'affichent dans l'appli.
// PUT idempotent par identifiant créé par l'appareil (renvoi sans doublon même après une coupure réseau).
// Le client gère toutes ses activités. Le consultant propriétaire peut en AJOUTER (auteur = 'coach')
// et ne modifier/supprimer que les siennes ; il ne touche jamais celles créées par le client.

import { estDate, estHeure, RAPPEL_JOURS, MAX_TITRE, MAX_NOTE, MAX_ACTIVITES_PAR_CLIENT } from "../shared/planning.js";

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export async function handlePlanning({ request, env, auth, path, method, h }) {
  const { HttpError, json, readBody, nowIso, clientAccess } = h;
  if (!path.startsWith("/api/clients/") || !path.includes("/activites")) return null;

  // Liste de l'agenda : le client voit tout ; le consultant lit (aperçu).
  let m = path.match(/^\/api\/clients\/([\w-]+)\/activites$/);
  if (m && method === "GET") {
    await clientAccess(env, auth, m[1]);
    const { results } = await env.DB.prepare(
      "select * from activites where client_id = ? order by date, coalesce(heure, ''), created_at"
    ).bind(m[1]).all();
    return json(results);
  }

  // Créer ou mettre à jour une activité (le client seulement).
  m = path.match(/^\/api\/clients\/([\w-]+)\/activites\/([\w-]+)$/);
  if (m && (method === "PUT" || method === "DELETE")) {
    const [, clientId, id] = m;
    const mode = await clientAccess(env, auth, clientId); // "self" (le client) ou "coach" (le consultant propriétaire)
    if (!ID.test(id)) throw new HttpError(400, "Identifiant invalide.");

    const existante = await env.DB.prepare("select * from activites where id = ?").bind(id).first();
    // Un identifiant déjà utilisé par un autre dossier n'existe pas pour celui-ci.
    if (existante && existante.client_id !== clientId) throw new HttpError(404, "Activité introuvable.");
    // Le consultant peut ajouter des activités et ne modifier/supprimer que les siennes ;
    // il ne touche jamais celles créées par le client.
    if (mode === "coach" && existante && existante.auteur !== "coach") throw new HttpError(403, "Cette activité appartient au client.");

    if (method === "DELETE") {
      if (existante) await env.DB.prepare("delete from activites where id = ? and client_id = ?").bind(id, clientId).run();
      return json({ supprime: true });
    }

    const b = await readBody(request);

    const titre = typeof b.titre === "string" ? b.titre.trim() : "";
    if (!titre) throw new HttpError(400, "Donnez un titre à votre activité.");
    if (titre.length > MAX_TITRE) throw new HttpError(400, `Titre trop long (${MAX_TITRE} caractères au plus).`);

    if (!estDate(b.date)) throw new HttpError(400, "Choisissez une date (jour).");
    const date = b.date;

    const heure = b.heure === undefined || b.heure === null || b.heure === "" ? null : b.heure;
    if (heure !== null && !estHeure(heure)) throw new HttpError(400, "Heure invalide.");

    const note = b.note === undefined || b.note === null ? "" : typeof b.note === "string" ? b.note.trim() : null;
    if (note === null) throw new HttpError(400, "Note invalide.");
    if (note.length > MAX_NOTE) throw new HttpError(400, `Note trop longue (${MAX_NOTE} caractères au plus).`);

    const rappel = b.rappel_jours_avant === undefined ? 0 : b.rappel_jours_avant;
    if (!RAPPEL_JOURS.includes(rappel)) throw new HttpError(400, "Rappel invalide.");

    const statut = b.statut === undefined ? existante?.statut || "a_faire" : b.statut;
    if (statut !== "a_faire" && statut !== "fait") throw new HttpError(400, "Statut invalide.");

    // Identifiant de série (activités récurrentes) : nul pour une activité ponctuelle.
    // Absent du corps = on garde celui déjà enregistré (ex. quand on bascule « fait »).
    let serieId = b.serie_id === undefined ? existante?.serie_id ?? null : b.serie_id;
    if (serieId !== null) {
      if (typeof serieId !== "string" || !ID.test(serieId)) throw new HttpError(400, "Série invalide.");
    }

    if (!existante) {
      const n = await env.DB.prepare("select count(*) as n from activites where client_id = ?").bind(clientId).first();
      if (n.n >= MAX_ACTIVITES_PAR_CLIENT) throw new HttpError(400, "Vous avez atteint le nombre maximum d'activités.");
    }

    const now = nowIso();
    const faitLe = statut === "fait" ? existante?.fait_le || now : null;
    const createdAt = existante?.created_at || now;
    const auteur = existante?.auteur || (mode === "coach" ? "coach" : "client");

    await env.DB.prepare(
      `insert into activites (id, client_id, titre, date, heure, note, rappel_jours_avant, statut, fait_le, auteur, serie_id, created_at, updated_at)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       on conflict(id) do update set titre = excluded.titre, date = excluded.date, heure = excluded.heure, note = excluded.note,
         rappel_jours_avant = excluded.rappel_jours_avant, statut = excluded.statut, fait_le = excluded.fait_le, serie_id = excluded.serie_id, updated_at = excluded.updated_at`
    ).bind(id, clientId, titre, date, heure, note, rappel, statut, faitLe, auteur, serieId, createdAt, now).run();

    const row = await env.DB.prepare("select * from activites where id = ?").bind(id).first();
    return json(row, existante ? 200 : 201);
  }

  return null;
}
