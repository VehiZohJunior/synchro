// SYNCHRO — fiches outils remplies (téléphone du client, ou consultant pendant une séance).
// Le client et son consultant peuvent tous deux remplir les fiches des modules lancés pour ce client.
// Lignes de tableau et formulaires : PUT idempotent (identifiant créé par l'appareil, renvoi sans doublon).
// Reste de la fiche : PUT d'un « patch » fusionné dans le document existant (une case vide = effacée).

import { moduleParCle } from "../shared/modules.js";
import { nettoyerDocument, nettoyerValeurs, MAX_LIGNES_PAR_FICHE } from "../shared/fiches.js";

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const lire = (s) => {
  try {
    const v = JSON.parse(s || "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
};

export async function handleFiches({ request, env, auth, path, method, h }) {
  const { HttpError, json, readBody, nowIso, clientAccess } = h;
  if (!path.startsWith("/api/clients/") || !path.includes("/fiches")) return null;

  const auteurDe = (mode) => (mode === "coach" ? "coach" : "client");

  // La fiche doit appartenir à un module lancé pour ce client.
  async function ficheLancee(clientId, moduleKey, ficheKey) {
    const mod = moduleParCle(moduleKey);
    const fiche = mod?.fiches.find((f) => f.key === ficheKey);
    if (!fiche) throw new HttpError(404, "Fiche introuvable.");
    const lance = await env.DB.prepare("select 1 as x from modules_client where client_id = ? and module = ?").bind(clientId, mod.key).first();
    if (!lance) throw new HttpError(404, "Fiche introuvable.");
    return { mod, fiche };
  }

  let m = path.match(/^\/api\/clients\/([\w-]+)\/fiches$/);
  if (m && method === "GET") {
    await clientAccess(env, auth, m[1]);
    const [s, l] = await env.DB.batch([
      env.DB.prepare("select module, fiche, document, auteur, updated_at from fiches_saisies where client_id = ?").bind(m[1]),
      env.DB.prepare("select id, module, fiche, partie, valeurs, auteur, created_at, updated_at from fiches_lignes where client_id = ? order by created_at").bind(m[1]),
    ]);
    return json({
      saisies: s.results.map((r) => ({ ...r, document: lire(r.document) })),
      lignes: l.results.map((r) => ({ ...r, valeurs: lire(r.valeurs) })),
    });
  }

  m = path.match(/^\/api\/clients\/([\w-]+)\/fiches\/([\w-]+)\/([\w-]+)$/);
  if (m && method === "PUT") {
    const [, clientId, moduleKey, ficheKey] = m;
    const mode = await clientAccess(env, auth, clientId);
    const { mod, fiche } = await ficheLancee(clientId, moduleKey, ficheKey);
    const b = await readBody(request);
    const patch = b.patch;
    if (!patch || typeof patch !== "object" || Array.isArray(patch)) throw new HttpError(400, "Contenu invalide.");
    const row = await env.DB.prepare("select document from fiches_saisies where client_id = ? and module = ? and fiche = ?").bind(clientId, mod.key, fiche.key).first();
    const avant = lire(row?.document);
    const fusion = { ...avant };
    for (const k of ["blancs", "cellules"]) {
      if (patch[k] === undefined) continue;
      if (!patch[k] || typeof patch[k] !== "object" || Array.isArray(patch[k])) throw new HttpError(400, "Contenu invalide.");
      fusion[k] = { ...(avant[k] || {}), ...patch[k] };
    }
    if (patch.cochees !== undefined) fusion.cochees = patch.cochees;
    let document;
    try {
      document = nettoyerDocument(fiche, fusion);
    } catch (e) {
      throw new HttpError(400, e.message);
    }
    const now = nowIso();
    await env.DB.prepare(
      "insert into fiches_saisies (client_id, module, fiche, document, auteur, updated_at) values (?, ?, ?, ?, ?, ?) on conflict (client_id, module, fiche) do update set document = excluded.document, auteur = excluded.auteur, updated_at = excluded.updated_at"
    ).bind(clientId, mod.key, fiche.key, JSON.stringify(document), auteurDe(mode), now).run();
    return json({ module: mod.key, fiche: fiche.key, document, auteur: auteurDe(mode), updated_at: now });
  }

  m = path.match(/^\/api\/clients\/([\w-]+)\/fiches\/([\w-]+)\/([\w-]+)\/lignes\/([\w-]+)$/);
  if (m && (method === "PUT" || method === "DELETE")) {
    const [, clientId, moduleKey, ficheKey, id] = m;
    const mode = await clientAccess(env, auth, clientId);
    const { mod, fiche } = await ficheLancee(clientId, moduleKey, ficheKey);
    if (!ID.test(id)) throw new HttpError(400, "Identifiant invalide.");
    const existe = await env.DB.prepare("select client_id, module, fiche, partie, created_at from fiches_lignes where id = ?").bind(id).first();
    // Une ligne d'un autre client ou d'une autre fiche « n'existe pas ».
    if (existe && (existe.client_id !== clientId || existe.module !== mod.key || existe.fiche !== fiche.key)) throw new HttpError(404, "Ligne introuvable.");
    if (method === "DELETE") {
      if (existe) await env.DB.prepare("delete from fiches_lignes where id = ?").bind(id).run();
      return json({ ok: true });
    }
    const b = await readBody(request);
    const partie = b.partie;
    if (partie !== "ligne" && partie !== "exemplaire") throw new HttpError(400, "Contenu invalide.");
    if (existe && existe.partie !== partie) throw new HttpError(400, "Contenu invalide.");
    let valeurs;
    try {
      valeurs = nettoyerValeurs(fiche, partie, b.valeurs);
    } catch (e) {
      throw new HttpError(400, e.message);
    }
    const now = nowIso();
    if (existe) {
      await env.DB.prepare("update fiches_lignes set valeurs = ?, auteur = ?, updated_at = ? where id = ?").bind(JSON.stringify(valeurs), auteurDe(mode), now, id).run();
      return json({ id, module: mod.key, fiche: fiche.key, partie, valeurs, auteur: auteurDe(mode), created_at: existe.created_at, updated_at: now });
    }
    const n = await env.DB.prepare("select count(*) as n from fiches_lignes where client_id = ? and module = ? and fiche = ?").bind(clientId, mod.key, fiche.key).first();
    if (n.n >= MAX_LIGNES_PAR_FICHE) throw new HttpError(400, "Cette fiche est pleine.");
    await env.DB.prepare("insert into fiches_lignes (id, client_id, module, fiche, partie, valeurs, auteur, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(id, clientId, mod.key, fiche.key, partie, JSON.stringify(valeurs), auteurDe(mode), now, now)
      .run();
    return json({ id, module: mod.key, fiche: fiche.key, partie, valeurs, auteur: auteurDe(mode), created_at: now, updated_at: now }, 201);
  }

  return null;
}
