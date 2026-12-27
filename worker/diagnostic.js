// SYNCHRO — Diagnostic (migrations 0015 + 0016).
// Le client s'auto-évalue, entreprise par entreprise (express = 15 questions, approfondi = 30),
// réponses Oui / Parfois / Non.
// PUT idempotent par identifiant créé par l'appareil (renvoi sans doublon même après une coupure réseau).
// Seul le client gère ses diagnostics ; le consultant les voit en lecture seule depuis son aperçu.

import { reponsesCompletes, estProfondeur, idsAttendus, PROFONDEUR_DEFAUT, MAX_NOM_ENTREPRISE, MAX_DIAGNOSTICS_PAR_CLIENT } from "../shared/diagnostic.js";

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// Ne garde que les réponses attendues (profondeur + profil), dans l'ordre (ignore tout le reste).
function reponsesPropres(reponses, profondeur, profil) {
  const out = {};
  for (const id of idsAttendus(profondeur, profil)) out[id] = reponses[id];
  return out;
}

export async function handleAutoDiagnostic({ request, env, auth, path, method, h }) {
  const { HttpError, json, readBody, nowIso, clientAccess } = h;
  if (!path.startsWith("/api/clients/") || !path.includes("/auto-diagnostics")) return null;

  // Liste des diagnostics : le client voit les siens ; le consultant lit (aperçu).
  let m = path.match(/^\/api\/clients\/([\w-]+)\/auto-diagnostics$/);
  if (m && method === "GET") {
    await clientAccess(env, auth, m[1]);
    const { results } = await env.DB.prepare(
      "select * from diagnostics_auto where client_id = ? order by created_at desc"
    ).bind(m[1]).all();
    return json(results);
  }

  // Créer ou mettre à jour un diagnostic (le client seulement).
  m = path.match(/^\/api\/clients\/([\w-]+)\/auto-diagnostics\/([\w-]+)$/);
  if (m && (method === "PUT" || method === "DELETE")) {
    const [, clientId, id] = m;
    const mode = await clientAccess(env, auth, clientId);
    if (mode !== "self") throw new HttpError(403, "Seul le client gère son diagnostic.");
    if (!ID.test(id)) throw new HttpError(400, "Identifiant invalide.");

    const existant = await env.DB.prepare("select * from diagnostics_auto where id = ?").bind(id).first();
    // Un identifiant déjà utilisé par un autre dossier n'existe pas pour celui-ci.
    if (existant && existant.client_id !== clientId) throw new HttpError(404, "Diagnostic introuvable.");

    if (method === "DELETE") {
      if (existant) await env.DB.prepare("delete from diagnostics_auto where id = ? and client_id = ?").bind(id, clientId).run();
      return json({ supprime: true });
    }

    const b = await readBody(request);

    const entreprise = typeof b.entreprise === "string" ? b.entreprise.trim() : "";
    if (!entreprise) throw new HttpError(400, "Indiquez l'entreprise concernée.");
    if (entreprise.length > MAX_NOM_ENTREPRISE) throw new HttpError(400, `Nom d'entreprise trop long (${MAX_NOM_ENTREPRISE} caractères au plus).`);

    const profondeur = typeof b.profondeur === "string" && estProfondeur(b.profondeur) ? b.profondeur : PROFONDEUR_DEFAUT;
    // Le bilan complet dépend du profil du client (certaines questions ne concernent que les entreprises).
    const client = await env.DB.prepare("select profil from clients where id = ?").bind(clientId).first();
    const profil = client?.profil === "entreprise" ? "entreprise" : "solo";
    if (!reponsesCompletes(b.reponses, profondeur, profil)) throw new HttpError(400, "Répondez à toutes les questions du diagnostic.");
    const reponses = JSON.stringify(reponsesPropres(b.reponses, profondeur, profil));

    if (!existant) {
      const n = await env.DB.prepare("select count(*) as n from diagnostics_auto where client_id = ?").bind(clientId).first();
      if (n.n >= MAX_DIAGNOSTICS_PAR_CLIENT) throw new HttpError(400, "Vous avez atteint le nombre maximum de diagnostics.");
    }

    const now = nowIso();
    const createdAt = existant?.created_at || now;

    await env.DB.prepare(
      `insert into diagnostics_auto (id, client_id, entreprise, reponses, profondeur, created_at, updated_at)
       values (?, ?, ?, ?, ?, ?, ?)
       on conflict(id) do update set entreprise = excluded.entreprise, reponses = excluded.reponses, profondeur = excluded.profondeur, updated_at = excluded.updated_at`
    ).bind(id, clientId, entreprise, reponses, profondeur, createdAt, now).run();

    const row = await env.DB.prepare("select * from diagnostics_auto where id = ?").bind(id).first();
    return json(row, existant ? 200 : 201);
  }

  return null;
}
