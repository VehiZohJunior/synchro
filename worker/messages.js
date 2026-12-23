// SYNCHRO — conversation entre un client et son consultant.
// Le client écrit à son consultant et lit ses réponses ; chacun ne supprime que ses propres messages.
// L'identifiant d'un message est choisi par l'appareil : renvoyer le même message ne crée pas de doublon.
import { MAX_MESSAGE, MAX_MESSAGES_PAR_CLIENT } from "../shared/messages.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const versMessage = (r) => ({ id: r.id, auteur: r.auteur, texte: r.supprime ? "" : r.texte, supprime: !!r.supprime, created_at: r.created_at });

export async function handleMessages({ request, env, auth, path, method, h }) {
  const { HttpError, json, readBody, nowIso, clientAccess, requireCoach } = h;

  // Tableau de bord du consultant : les conversations, avec le nombre de messages non lus.
  if (path === "/api/coach/messages" && method === "GET") {
    requireCoach(auth);
    const { results } = await env.DB.prepare(
      `select c.id as client_id, c.nom, c.entreprise, c.profil, c.telephone,
        (select count(*) from messages m where m.client_id = c.id and m.auteur = 'client' and m.supprime = 0
           and m.created_at > coalesce((select lu_jusqua from messages_lus l where l.client_id = c.id and l.lecteur = 'coach'), '')) as non_lus,
        (select m.texte from messages m where m.client_id = c.id and m.supprime = 0 order by m.created_at desc, m.id desc limit 1) as dernier_texte,
        (select m.auteur from messages m where m.client_id = c.id and m.supprime = 0 order by m.created_at desc, m.id desc limit 1) as dernier_auteur,
        (select max(m.created_at) from messages m where m.client_id = c.id and m.supprime = 0) as dernier_le
       from clients c where c.coach_id = ? and exists (select 1 from messages m where m.client_id = c.id and m.supprime = 0)
       order by dernier_le desc`
    ).bind(auth.id).all();
    return json(results.map((r) => ({ ...r, dernier_texte: (r.dernier_texte || "").slice(0, 140) })));
  }

  const m = path.match(/^\/api\/clients\/([\w-]+)\/messages(?:\/([\w-]+))?$/);
  if (!m) return null;
  if (!auth) throw new HttpError(401, "Vous devez être connecté.");
  const clientId = m[1];
  const mode = await clientAccess(env, auth, clientId);
  const moi = mode === "coach" ? "coach" : "client";

  if (!m[2] && method === "GET") {
    const { results } = await env.DB.prepare("select * from messages where client_id = ? order by created_at, id").bind(clientId).all();
    const { results: lus } = await env.DB.prepare("select lecteur, lu_jusqua from messages_lus where client_id = ?").bind(clientId).all();
    const lu = { client: "", coach: "" };
    for (const l of lus) lu[l.lecteur] = l.lu_jusqua;
    return json({ messages: results.map(versMessage), lu });
  }

  // « J'ai lu la conversation » : tout ce qui est arrivé jusqu'à maintenant.
  if (m[2] === "lu" && method === "PUT") {
    const t = nowIso();
    await env.DB.prepare(
      "insert into messages_lus (client_id, lecteur, lu_jusqua) values (?, ?, ?) on conflict (client_id, lecteur) do update set lu_jusqua = excluded.lu_jusqua"
    ).bind(clientId, moi, t).run();
    return json({ lecteur: moi, lu_jusqua: t });
  }

  if (!m[2] || !UUID.test(m[2])) throw new HttpError(m[2] ? 400 : 405, m[2] ? "Identifiant invalide." : "Méthode non prise en charge.");
  const id = m[2];
  const existant = await env.DB.prepare("select * from messages where id = ?").bind(id).first();
  if (existant && existant.client_id !== clientId) throw new HttpError(404, "Introuvable.");

  if (method === "PUT") {
    const b = await readBody(request);
    const texte = typeof b.texte === "string" ? b.texte.trim() : "";
    if (!texte) throw new HttpError(400, "Le message est vide.");
    if (texte.length > MAX_MESSAGE) throw new HttpError(400, `Message trop long (${MAX_MESSAGE} caractères au plus).`);
    if (existant) {
      // Même envoi rejoué : on renvoie le message tel qu'il est (un message n'est jamais modifié).
      if (existant.auteur !== moi) throw new HttpError(404, "Introuvable.");
      return json(versMessage(existant));
    }
    const nb = await env.DB.prepare("select count(*) as n from messages where client_id = ?").bind(clientId).first();
    if (nb.n >= MAX_MESSAGES_PAR_CLIENT) throw new HttpError(400, "Cette conversation est pleine. Parlez-en à votre consultant.");
    const row = { id, client_id: clientId, auteur: moi, texte, supprime: 0, created_at: nowIso() };
    await env.DB.prepare("insert into messages (id, client_id, auteur, texte, supprime, created_at) values (?, ?, ?, ?, 0, ?)").bind(row.id, row.client_id, row.auteur, row.texte, row.created_at).run();
    // Écrire, c'est aussi avoir lu ce qui précède.
    await env.DB.prepare(
      "insert into messages_lus (client_id, lecteur, lu_jusqua) values (?, ?, ?) on conflict (client_id, lecteur) do update set lu_jusqua = max(lu_jusqua, excluded.lu_jusqua)"
    ).bind(clientId, moi, row.created_at).run();
    return json(versMessage(row), 201);
  }

  if (method === "DELETE") {
    if (!existant) return json({ ok: true });
    if (existant.auteur !== moi) throw new HttpError(403, "Vous ne pouvez supprimer que vos propres messages.");
    await env.DB.prepare("update messages set supprime = 1, texte = '' where id = ?").bind(id).run();
    return json({ ok: true });
  }

  throw new HttpError(405, "Méthode non prise en charge.");
}
