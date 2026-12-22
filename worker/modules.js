// SYNCHRO — modules d'accompagnement lancés pour un client.
// Le consultant lance un module : ses actions entrent dans le plan d'action, datées à partir du lancement.
// Il remplit le questionnaire avec le client : le résultat devient un diagnostic (note du domaine).
// Il commence le suivi d'un repère : le repère devient un indicateur chiffré.
// Le client lit ses modules ; il remplit ses fiches outils (worker/fiches.js) mais ne modifie pas le module.

import { moduleParCle, questionsPour, actionsPour, noterQuestionnaire, echeanceAction, REPONSES } from "../shared/modules.js";

const STATUTS = ["en_cours", "termine"];

export async function handleModules({ request, env, auth, path, method, h }) {
  const { HttpError, json, readBody, nowIso, clientAccess } = h;

  const date = (v, label) => {
    const s = typeof v === "string" ? v.trim() : "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(s + "T00:00:00Z"))) throw new HttpError(400, `${label} invalide.`);
    return s;
  };
  const nombre = (v, label) => {
    const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v.replace(",", ".")) : NaN;
    if (!Number.isFinite(n) || Math.abs(n) > 1e12) throw new HttpError(400, `${label} invalide.`);
    return n;
  };
  const coachOnly = (mode) => {
    if (mode !== "coach") throw new HttpError(403, "Réservé au consultant.");
  };
  const profilDe = async (clientId) => (await env.DB.prepare("select profil from clients where id = ?").bind(clientId).first())?.profil || "solo";

  // Charge un module lancé et vérifie l'accès ; un module d'un autre client « n'existe pas ».
  async function charger(id) {
    const row = await env.DB.prepare("select * from modules_client where id = ?").bind(id).first();
    if (!row) throw new HttpError(404, "Module introuvable.");
    let mode;
    try {
      mode = await clientAccess(env, auth, row.client_id);
    } catch (e) {
      if (e.status === 403 || e.status === 404) throw new HttpError(404, "Module introuvable.");
      throw e;
    }
    const mod = moduleParCle(row.module);
    if (!mod) throw new HttpError(404, "Module introuvable.");
    return { row, mode, mod };
  }

  let m = path.match(/^\/api\/clients\/([\w-]+)\/modules$/);
  if (m) {
    const mode = await clientAccess(env, auth, m[1]);
    if (method === "GET") {
      const { results } = await env.DB.prepare("select * from modules_client where client_id = ? order by created_at").bind(m[1]).all();
      return json(results);
    }
    if (method === "POST") {
      coachOnly(mode);
      const b = await readBody(request);
      const mod = moduleParCle(typeof b.module === "string" ? b.module : "");
      if (!mod) throw new HttpError(400, "Module inconnu.");
      const lanceLe = b.lance_le === undefined ? nowIso().slice(0, 10) : date(b.lance_le, "La date de lancement");
      const deja = await env.DB.prepare("select 1 as x from modules_client where client_id = ? and module = ?").bind(m[1], mod.key).first();
      if (deja) throw new HttpError(409, "Ce module est déjà lancé pour ce client.");
      const profil = await profilDe(m[1]);
      const now = nowIso();
      const row = { id: crypto.randomUUID(), client_id: m[1], module: mod.key, lance_le: lanceLe, statut: "en_cours", created_at: now, updated_at: now };
      const stmts = [
        env.DB.prepare("insert into modules_client (id, client_id, module, lance_le, statut, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?)").bind(
          row.id, row.client_id, row.module, row.lance_le, row.statut, now, now
        ),
      ];
      // created_at décalé d'une milliseconde par action : l'ordre du plan est conservé.
      actionsPour(mod, profil).forEach((a, i) => {
        const t = new Date(Date.parse(now) + i).toISOString();
        stmts.push(
          env.DB.prepare(
            "insert into actions (id, client_id, titre, domaine, responsable, echeance, priorite, statut, commentaire, module, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, 'a_faire', ?, ?, ?, ?)"
          ).bind(crypto.randomUUID(), m[1], a.titre, mod.domaine, a.responsable, echeanceAction(lanceLe, a.semaine), a.priorite, `${mod.titre} · semaine ${a.semaine} · ${a.etape}`, mod.key, t, t)
        );
      });
      await env.DB.batch(stmts);
      return json({ ...row, actions_creees: stmts.length - 1 }, 201);
    }
  }

  m = path.match(/^\/api\/modules-client\/([\w-]+)$/);
  if (m && (method === "PATCH" || method === "DELETE")) {
    const { row, mode, mod } = await charger(m[1]);
    coachOnly(mode);
    if (method === "DELETE") {
      // Retirer un module lancé par erreur : ses actions, questionnaires, repères et fiches remplies partent avec lui.
      await env.DB.batch([
        env.DB.prepare("delete from actions where client_id = ? and module = ?").bind(row.client_id, mod.key),
        env.DB.prepare("delete from diagnostics where client_id = ? and module = ?").bind(row.client_id, mod.key),
        env.DB.prepare("delete from mesures where indicateur_id in (select id from indicateurs where client_id = ? and module = ?)").bind(row.client_id, mod.key),
        env.DB.prepare("delete from indicateurs where client_id = ? and module = ?").bind(row.client_id, mod.key),
        env.DB.prepare("delete from fiches_lignes where client_id = ? and module = ?").bind(row.client_id, mod.key),
        env.DB.prepare("delete from fiches_saisies where client_id = ? and module = ?").bind(row.client_id, mod.key),
        env.DB.prepare("delete from modules_client where id = ?").bind(row.id),
      ]);
      return json({ ok: true });
    }
    const b = await readBody(request);
    if (!STATUTS.includes(b.statut)) throw new HttpError(400, "Statut invalide.");
    const updated_at = nowIso();
    await env.DB.prepare("update modules_client set statut = ?, updated_at = ? where id = ?").bind(b.statut, updated_at, row.id).run();
    return json({ ...row, statut: b.statut, updated_at });
  }

  m = path.match(/^\/api\/modules-client\/([\w-]+)\/questionnaire$/);
  if (m && method === "POST") {
    const { row, mode, mod } = await charger(m[1]);
    coachOnly(mode);
    const b = await readBody(request);
    if (!b.reponses || typeof b.reponses !== "object" || Array.isArray(b.reponses)) throw new HttpError(400, "Réponses invalides.");
    const profil = await profilDe(row.client_id);
    const reponses = {};
    for (const q of questionsPour(mod, profil)) {
      const r = b.reponses[q.key];
      if (!REPONSES.includes(r)) throw new HttpError(400, "Répondez à toutes les questions.");
      reponses[q.key] = r;
    }
    const jour = b.date === undefined ? nowIso().slice(0, 10) : date(b.date, "La date");
    const score = noterQuestionnaire(mod, profil, reponses);
    const avant = await env.DB.prepare("select count(*) as n from diagnostics where client_id = ? and module = ?").bind(row.client_id, mod.key).first();
    const now = nowIso();
    const diag = {
      id: crypto.randomUUID(),
      client_id: row.client_id,
      titre: `${mod.titre} — ${avant.n ? "point de contrôle" : "diagnostic de départ"}`,
      date: jour,
      evaluations: { [mod.domaine]: { note: score.note, constat: `${mod.titre} : ${score.points} points sur ${score.max} (${score.pct} %).` } },
      synthese: "",
      partage: b.partage === true,
      module: mod.key,
      reponses,
      created_at: now,
      updated_at: now,
    };
    await env.DB.prepare(
      "insert into diagnostics (id, client_id, titre, date, evaluations, synthese, partage, module, reponses, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    ).bind(diag.id, diag.client_id, diag.titre, diag.date, JSON.stringify(diag.evaluations), "", diag.partage ? 1 : 0, mod.key, JSON.stringify(reponses), now, now).run();
    return json({ ...diag, score }, 201);
  }

  m = path.match(/^\/api\/modules-client\/([\w-]+)\/reperes$/);
  if (m && method === "POST") {
    const { row, mode, mod } = await charger(m[1]);
    coachOnly(mode);
    const b = await readBody(request);
    const rep = mod.reperes.find((r) => r.key === b.repere);
    if (!rep) throw new HttpError(400, "Repère inconnu.");
    const deja = await env.DB.prepare("select 1 as x from indicateurs where client_id = ? and module = ? and repere = ?").bind(row.client_id, mod.key, rep.key).first();
    if (deja) throw new HttpError(409, "Le suivi de ce repère a déjà commencé.");
    const ind = {
      id: crypto.randomUUID(),
      client_id: row.client_id,
      nom: rep.nom,
      unite: rep.unite,
      sens: rep.sens,
      valeur_depart: nombre(b.valeur_depart, "La valeur de départ"),
      // Cible du catalogue, ou but visé fixé avec le client quand le catalogue n'en donne pas.
      valeur_cible: rep.cible === null ? nombre(b.valeur_cible, "Le but visé") : rep.cible,
      module: mod.key,
      repere: rep.key,
      rythme: b.rythme === "semaine" ? "semaine" : "mois",
      created_at: nowIso(),
    };
    await env.DB.prepare("insert into indicateurs (id, client_id, nom, unite, sens, valeur_depart, valeur_cible, module, repere, rythme, created_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(ind.id, ind.client_id, ind.nom, ind.unite, ind.sens, ind.valeur_depart, ind.valeur_cible, ind.module, ind.repere, ind.rythme, ind.created_at)
      .run();
    return json({ ...ind, mesures: [] }, 201);
  }

  return null;
}
