// SYNCHRO — Tour de contrôle, CONSOLE DEV : veille technique et dépannage des comptes clients.
// Réservé au consultant connecté, et seulement pour SES clients. Aucune de ces routes n'est utilisée
// par l'espace client ; un client qui les appelle reçoit le même refus qu'une adresse inconnue.

import { recalculerSeances } from "./dossiers.js";

const VERSION = "2026-12-22";

export async function handleDev({ request, env, auth, path, method, h }) {
  if (!path.startsWith("/api/dev/")) return null;
  const { HttpError, json, readBody, str, nowIso, emailTaken, validEmail } = h;
  // Ni connecté, ni consultant : on répond comme pour une route qui n'existe pas.
  if (!auth || auth.role !== "coach") throw new HttpError(404, "Route introuvable.");

  const depuis = (min) => new Date(Date.now() - min * 60000).toISOString();

  async function clientDe(id) {
    const c = await env.DB.prepare("select * from clients where id = ? and coach_id = ?").bind(id, auth.id).first();
    if (!c) throw new HttpError(404, "Client introuvable.");
    return c;
  }

  /* ---------- veille technique ---------- */
  if (path === "/api/dev/etat" && method === "GET") {
    const t0 = Date.now();
    await env.DB.prepare("select 1").first();
    const latence = Date.now() - t0;
    const now = nowIso();
    const un = (sql, ...args) => env.DB.prepare(sql).bind(...args).first();
    const [clients, veille, nonActives, sessionsClients, sessionsConsultant, demandes7j, demandesTotal, echecs] = await Promise.all([
      un("select count(*) as n from clients where coach_id = ?", auth.id),
      un("select count(*) as n from clients where coach_id = ? and en_veille = 1", auth.id),
      un("select count(*) as n from clients where coach_id = ? and activated_at is null", auth.id),
      un("select count(*) as n from sessions s join clients c on c.id = s.account_id where s.role = 'client' and c.coach_id = ? and s.expires_at > ?", auth.id, now),
      un("select count(*) as n from sessions where role = 'coach' and account_id = ? and expires_at > ?", auth.id, now),
      un("select count(*) as n from demandes where created_at > ?", depuis(7 * 24 * 60)),
      un("select count(*) as n from demandes"),
      un("select count(*) as n from login_failures where at > ?", depuis(15)),
    ]);
    const { results: blocages } = await env.DB.prepare(
      "select email as cle, count(*) as tentatives, max(at) as derniere from login_failures where at > ? group by email order by derniere desc limit 30"
    ).bind(depuis(15)).all();
    let migrations = [];
    try {
      migrations = (await env.DB.prepare("select name, applied_at from d1_migrations order by id").all()).results;
    } catch {
      migrations = [];
    }
    return json({
      version: VERSION,
      heure_serveur: now,
      base: { ok: true, latence_ms: latence },
      comptes: { clients: clients.n, en_veille: veille.n, non_actives: nonActives.n, sessions_clients: sessionsClients.n, sessions_consultant: sessionsConsultant.n },
      demandes: { total: demandesTotal.n, sept_jours: demandes7j.n },
      securite: { echecs_15_min: echecs.n, blocages },
      migrations,
    });
  }

  /* ---------- comptes clients : vue technique ---------- */
  if (path === "/api/dev/clients" && method === "GET") {
    const now = nowIso();
    const { results } = await env.DB.prepare(
      `select c.id, c.nom, c.email, c.telephone, c.profil, c.entreprise, c.statut, c.activated_at, c.invited_at, c.created_at,
              c.en_veille, c.veille_motif, c.veille_depuis, c.derniere_connexion,
              (select count(*) from sessions s where s.role = 'client' and s.account_id = c.id and s.expires_at > ?) as sessions_actives,
              (select count(*) from login_failures f where f.email = c.email and f.at > ?) as echecs_recents,
              (select max(expires_at) from invitations i where i.client_id = c.id and i.expires_at > ?) as lien_valable_jusqua,
              (select count(*) from actions a where a.client_id = c.id) as nb_actions,
              (select count(*) from seances s2 where s2.client_id = c.id) as nb_seances,
              (select count(*) from diagnostics d where d.client_id = c.id) as nb_diagnostics,
              (select count(*) from indicateurs i2 where i2.client_id = c.id) as nb_indicateurs
       from clients c where c.coach_id = ? order by c.created_at`
    ).bind(now, depuis(15), now, auth.id).all();
    return json(results.map((r) => ({ ...r, en_veille: !!r.en_veille })));
  }

  const m = path.match(/^\/api\/dev\/clients\/([\w-]+)(?:\/([a-z]+))?$/);
  if (!m) throw new HttpError(404, "Route introuvable.");
  const [, id, action] = m;
  const c = await clientDe(id);

  // Modifier l'identité du compte (y compris l'email de connexion).
  if (!action && method === "PATCH") {
    const b = await readBody(request);
    const next = { nom: c.nom, email: c.email, telephone: c.telephone };
    if ("nom" in b) next.nom = str(b.nom, "Le nom", { max: 100 });
    if ("telephone" in b) next.telephone = str(b.telephone, "Le téléphone", { max: 40, required: false });
    if ("email" in b) {
      const email = validEmail(b.email);
      if (email !== c.email && (await emailTaken(env, email))) throw new HttpError(409, "Cette adresse email est déjà utilisée.");
      next.email = email;
    }
    await env.DB.prepare("update clients set nom = ?, email = ?, telephone = ? where id = ?").bind(next.nom, next.email, next.telephone, id).run();
    return json({ ok: true, ...next });
  }

  // Supprimer définitivement : il faut retaper le nom exact du client.
  if (!action && method === "DELETE") {
    const b = await readBody(request);
    if (typeof b.confirmation !== "string" || b.confirmation.trim() !== c.nom.trim()) throw new HttpError(400, "Pour confirmer, retapez exactement le nom du client.");
    await env.DB.batch([
      env.DB.prepare("delete from tasks where owner_type = 'client' and owner_id = ?").bind(id),
      env.DB.prepare("delete from habits where owner_type = 'client' and owner_id = ?").bind(id),
      env.DB.prepare("delete from sessions where role = 'client' and account_id = ?").bind(id),
      env.DB.prepare("delete from login_failures where email = ?").bind(c.email),
      env.DB.prepare("delete from clients where id = ?").bind(id), // le reste suit (suppression en cascade)
    ]);
    return json({ ok: true });
  }

  if (method !== "POST") throw new HttpError(404, "Route introuvable.");

  if (action === "veille") {
    const b = await readBody(request);
    const motif = str(b.motif, "Le motif", { max: 300, required: false });
    await env.DB.batch([
      env.DB.prepare("update clients set en_veille = 1, veille_motif = ?, veille_depuis = ? where id = ?").bind(motif, nowIso(), id),
      env.DB.prepare("delete from sessions where role = 'client' and account_id = ?").bind(id),
      env.DB.prepare("delete from invitations where client_id = ?").bind(id),
    ]);
    return json({ ok: true, en_veille: true });
  }
  if (action === "reveil") {
    await env.DB.prepare("update clients set en_veille = 0, veille_motif = '', veille_depuis = null where id = ?").bind(id).run();
    return json({ ok: true, en_veille: false });
  }
  if (action === "deconnecter") {
    const r = await env.DB.prepare("delete from sessions where role = 'client' and account_id = ?").bind(id).run();
    return json({ ok: true, sessions_fermees: r.meta?.changes ?? null });
  }
  if (action === "debloquer") {
    await env.DB.prepare("delete from login_failures where email = ?").bind(c.email).run();
    return json({ ok: true });
  }
  if (action === "reparer") {
    // Remet d'aplomb ce qui se calcule : libellés des séances, données de fiche mal formées.
    const corrections = [];
    let domaines = [];
    try {
      domaines = JSON.parse(c.domaines || "[]");
      if (!Array.isArray(domaines)) throw new Error();
    } catch {
      await env.DB.prepare("update clients set domaines = '[]' where id = ?").bind(id).run();
      corrections.push("Liste des domaines réinitialisée (elle était illisible).");
    }
    if (c.profil === "solo" && (c.entreprise || c.fonction)) {
      await env.DB.prepare("update clients set entreprise = '', fonction = '' where id = ?").bind(id).run();
      corrections.push("Nom d'entreprise retiré d'un dossier d'entrepreneur solo.");
    }
    const seances = await recalculerSeances(env, id);
    corrections.push(`Séances recalculées : prochaine « ${seances.prochaine_seance} », dernière « ${seances.derniere_seance} ».`);
    const expirees = await env.DB.prepare("delete from sessions where role = 'client' and account_id = ? and expires_at < ?").bind(id, nowIso()).run();
    if (expirees.meta?.changes) corrections.push(`${expirees.meta.changes} session(s) expirée(s) nettoyée(s).`);
    return json({ ok: true, corrections });
  }

  throw new HttpError(404, "Route introuvable.");
}
