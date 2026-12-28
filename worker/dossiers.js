// SYNCHRO — dossiers du cabinet : plan d'action, séances, diagnostics, indicateurs de résultats.
// Règle d'or : chaque ligne est rattachée à un client ; on vérifie toujours l'accès à ce client
// (consultant propriétaire = lecture + écriture ; le client lui-même = lecture, et statut de ses actions).

import { DOMAINES } from "./demandes.js";
import { RYTHMES, MAX_NOTE_MESURE } from "../shared/reperes.js";

const PRIORITES = ["haute", "moyenne", "basse"];
const RESPONSABLES = ["client", "consultant", "ensemble"];
const STATUTS_ACTION = ["a_faire", "en_cours", "fait"];
const MODES = ["presentiel", "visio", "telephone"];
const STATUTS_SEANCE = ["prevue", "faite", "annulee"];
const SENS = ["hausse", "baisse"];
const CLES_RYTHME = RYTHMES.map((r) => r.key);

const toDiagnostic = (r) => ({ ...r, evaluations: JSON.parse(r.evaluations || "{}"), reponses: JSON.parse(r.reponses || "{}"), partage: !!r.partage });

// Met à jour les libellés « prochaine / dernière séance » de la fiche client (affichés côté client).
// Exporté : la console dev s'en sert aussi pour réparer un dossier.
export async function recalculerSeances(env, clientId) {
  const maintenant = new Date().toISOString().slice(0, 16);
  const fmt = (s) =>
    new Date(s + ":00Z").toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
  const next = await env.DB.prepare("select debut from seances where client_id = ? and statut = 'prevue' and debut >= ? order by debut asc limit 1").bind(clientId, maintenant).first();
  const last = await env.DB.prepare("select debut from seances where client_id = ? and statut = 'faite' order by debut desc limit 1").bind(clientId).first();
  const prochaine = next ? fmt(next.debut) : "Non planifiée";
  const derniere = last ? fmt(last.debut) : "Jamais";
  await env.DB.prepare("update clients set prochaine_seance = ?, derniere_seance = ? where id = ?").bind(prochaine, derniere, clientId).run();
  return { prochaine_seance: prochaine, derniere_seance: derniere };
}

export async function handleDossiers({ request, env, auth, path, method, h }) {
  const { HttpError, json, readBody, str, requireCoach, nowIso, clientAccess } = h;

  /* ---------- validations ---------- */
  const oneOf = (v, list, label) => {
    if (!list.includes(v)) throw new HttpError(400, `${label} invalide.`);
    return v;
  };
  const date = (v, label, { required = false } = {}) => {
    const s = typeof v === "string" ? v.trim() : "";
    if (!s) {
      if (required) throw new HttpError(400, `${label} est obligatoire.`);
      return "";
    }
    // Contrôle strict : le 30 février n'existe pas (Date.parse le ramènerait au 2 mars).
    const d = new Date(s + "T00:00:00Z");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) throw new HttpError(400, `${label} invalide.`);
    return s;
  };
  const dateHeure = (v) => {
    const s = typeof v === "string" ? v.trim() : "";
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s) || Number.isNaN(Date.parse(s + ":00Z"))) throw new HttpError(400, "Date et heure de la séance invalides.");
    return s;
  };
  const nombre = (v, label, { required = true } = {}) => {
    if ((v === null || v === undefined || v === "") && !required) return null;
    const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v.replace(",", ".")) : NaN;
    if (!Number.isFinite(n) || Math.abs(n) > 1e12) throw new HttpError(400, `${label} invalide.`);
    return n;
  };
  const domaine = (v) => {
    const s = typeof v === "string" ? v : "";
    if (s && !DOMAINES.includes(s)) throw new HttpError(400, "Domaine invalide.");
    return s;
  };
  function evaluations(v) {
    if (!v || typeof v !== "object" || Array.isArray(v)) throw new HttpError(400, "Évaluations invalides.");
    const out = {};
    for (const [k, e] of Object.entries(v)) {
      if (!DOMAINES.includes(k)) throw new HttpError(400, "Domaine invalide dans le diagnostic.");
      if (!e || typeof e !== "object") throw new HttpError(400, "Évaluation invalide.");
      const note = e.note === null || e.note === undefined ? null : e.note;
      if (note !== null && !(Number.isInteger(note) && note >= 1 && note <= 5)) throw new HttpError(400, "La note doit être un nombre entier de 1 à 5.");
      out[k] = { note, constat: str(e.constat, "Le constat", { max: 3000, required: false }) };
    }
    return out;
  }

  /* ---------- accès ---------- */
  // Charge une ligne d'une table rattachée à un client et vérifie l'accès. Renvoie { row, mode }.
  async function loadChild(table, id) {
    const row = await env.DB.prepare(`select * from ${table} where id = ?`).bind(id).first();
    if (!row) throw new HttpError(404, "Élément introuvable.");
    let mode;
    try {
      mode = await clientAccess(env, auth, row.client_id);
    } catch (e) {
      // Un élément d'un autre client ne doit pas révéler son existence.
      if (e.status === 403 || e.status === 404) throw new HttpError(404, "Élément introuvable.");
      throw e;
    }
    return { row, mode };
  }
  const coachOnly = (mode) => {
    if (mode !== "coach") throw new HttpError(403, "Réservé au consultant.");
  };

  const syncSeanceLabels = (clientId) => recalculerSeances(env, clientId);

  let m;

  /* ---------- aperçu de la console ---------- */
  if (path === "/api/console/apercu" && method === "GET") {
    requireCoach(auth);
    const today = nowIso().slice(0, 10);
    const maintenant = nowIso().slice(0, 16);
    const { results: seances } = await env.DB.prepare(
      `select s.*, c.nom as client_nom, c.profil, c.entreprise from seances s join clients c on c.id = s.client_id
       where c.coach_id = ? and s.statut = 'prevue' and s.debut >= ? order by s.debut asc limit 20`
    ).bind(auth.id, maintenant).all();
    const { results: retards } = await env.DB.prepare(
      `select a.*, c.nom as client_nom from actions a join clients c on c.id = a.client_id
       where c.coach_id = ? and a.statut != 'fait' and a.echeance != '' and a.echeance < ? order by a.echeance asc limit 30`
    ).bind(auth.id, today).all();
    const { results: aRediger } = await env.DB.prepare(
      `select s.*, c.nom as client_nom from seances s join clients c on c.id = s.client_id
       where c.coach_id = ? and s.statut = 'prevue' and s.debut < ? order by s.debut desc limit 20`
    ).bind(auth.id, maintenant).all();
    // Agenda des clients : les activités à faire dont le rappel est ouvert (inclut les retards),
    // tous clients confondus. Même règle que classer().rappels : dateRappel = date - rappel_jours_avant ≤ aujourd'hui.
    const { results: agenda } = await env.DB.prepare(
      `select a.id, a.client_id, a.titre, a.date, a.heure, a.rappel_jours_avant, a.statut, a.auteur,
              c.nom as client_nom, c.profil, c.entreprise
       from activites a join clients c on c.id = a.client_id
       where c.coach_id = ? and a.statut = 'a_faire'
         and date(a.date, '-' || a.rappel_jours_avant || ' days') <= ?
       order by a.date asc limit 40`
    ).bind(auth.id, today).all();
    const nouvelles = await env.DB.prepare("select count(*) as n from demandes where statut = 'nouvelle'").first();
    return json({ seances_a_venir: seances, actions_en_retard: retards, seances_a_cloturer: aRediger, agenda, demandes_nouvelles: nouvelles.n });
  }

  /* ---------- résultats de tous les clients (espace admin) ---------- */
  if (path === "/api/console/resultats" && method === "GET") {
    requireCoach(auth);
    const today = nowIso().slice(0, 10);
    const q = (sql) => env.DB.prepare(sql).bind(auth.id).all().then((r) => r.results);
    const [clients, actions, seances, diags, inds, mes] = await Promise.all([
      q("select id, nom, profil, entreprise, statut, en_veille, date_debut from clients where coach_id = ? and validation = 'accepte' order by created_at"),
      q("select a.client_id, a.statut, a.echeance from actions a join clients c on c.id = a.client_id where c.coach_id = ?"),
      q("select s.client_id, s.statut from seances s join clients c on c.id = s.client_id where c.coach_id = ?"),
      q("select d.client_id, d.date, d.created_at, d.evaluations from diagnostics d join clients c on c.id = d.client_id where c.coach_id = ? order by d.date, d.created_at"),
      q("select i.* from indicateurs i join clients c on c.id = i.client_id where c.coach_id = ? order by i.created_at"),
      q("select m.indicateur_id, m.date, m.valeur from mesures m join indicateurs i on i.id = m.indicateur_id join clients c on c.id = i.client_id where c.coach_id = ? order by m.date, m.created_at"),
    ]);
    // Un questionnaire de module ne note qu'un domaine : on prend, domaine par domaine,
    // la première note connue (départ) et la plus récente (actuelle), puis on fait la moyenne.
    const moyenne = (notes) => (notes.length ? Math.round((notes.reduce((a, b) => a + b, 0) / notes.length) * 10) / 10 : null);
    const parDomaine = (liste) => {
      const depart = {}, actuelle = {};
      for (const x of liste)
        for (const [k, e] of Object.entries(JSON.parse(x.evaluations || "{}")))
          if (Number.isInteger(e?.note)) {
            if (!(k in depart)) depart[k] = e.note;
            actuelle[k] = e.note;
          }
      return { depart: moyenne(Object.values(depart)), actuelle: moyenne(Object.values(actuelle)) };
    };
    return json(
      clients.map((c) => {
        const a = actions.filter((x) => x.client_id === c.id);
        const d = diags.filter((x) => x.client_id === c.id);
        const indicateurs = inds
          .filter((i) => i.client_id === c.id)
          .map((i) => {
            const serie = mes.filter((m) => m.indicateur_id === i.id);
            const actuelle = serie.length ? serie[serie.length - 1].valeur : i.valeur_depart;
            const progression =
              i.valeur_cible !== null && i.valeur_cible !== i.valeur_depart
                ? Math.max(0, Math.min(100, Math.round(((actuelle - i.valeur_depart) / (i.valeur_cible - i.valeur_depart)) * 100)))
                : null;
            return { id: i.id, nom: i.nom, unite: i.unite, sens: i.sens, valeur_depart: i.valeur_depart, valeur_cible: i.valeur_cible, valeur_actuelle: actuelle, mesures: serie.length, progression };
          });
        return {
          client_id: c.id,
          nom: c.nom,
          profil: c.profil,
          entreprise: c.entreprise,
          statut: c.statut,
          en_veille: !!c.en_veille,
          date_debut: c.date_debut,
          actions: { total: a.length, faites: a.filter((x) => x.statut === "fait").length, en_retard: a.filter((x) => x.statut !== "fait" && x.echeance && x.echeance < today).length },
          seances_faites: seances.filter((x) => x.client_id === c.id && x.statut === "faite").length,
          diagnostic: d.length ? (({ depart, actuelle }) => ({ points: d.length, moyenne_depart: depart, moyenne_actuelle: actuelle }))(parDomaine(d)) : null,
          indicateurs,
        };
      })
    );
  }

  /* ---------- plan d'action ---------- */
  m = path.match(/^\/api\/clients\/([\w-]+)\/actions$/);
  if (m) {
    const mode = await clientAccess(env, auth, m[1]);
    if (method === "GET") {
      const { results } = await env.DB.prepare(
        "select * from actions where client_id = ? order by case statut when 'fait' then 1 else 0 end, case when echeance = '' then 1 else 0 end, echeance, created_at"
      ).bind(m[1]).all();
      return json(results);
    }
    if (method === "POST") {
      coachOnly(mode);
      const b = await readBody(request);
      const now = nowIso();
      const row = {
        id: crypto.randomUUID(),
        client_id: m[1],
        titre: str(b.titre, "L'action", { max: 300 }),
        domaine: domaine(b.domaine),
        responsable: oneOf(b.responsable ?? "client", RESPONSABLES, "Responsable"),
        echeance: date(b.echeance, "L'échéance"),
        priorite: oneOf(b.priorite ?? "moyenne", PRIORITES, "Priorité"),
        statut: "a_faire",
        commentaire: str(b.commentaire, "Le commentaire", { max: 2000, required: false }),
        created_at: now,
        updated_at: now,
        done_at: null,
      };
      await env.DB.prepare(
        "insert into actions (id, client_id, titre, domaine, responsable, echeance, priorite, statut, commentaire, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      ).bind(row.id, row.client_id, row.titre, row.domaine, row.responsable, row.echeance, row.priorite, row.statut, row.commentaire, now, now).run();
      return json(row, 201);
    }
  }
  m = path.match(/^\/api\/actions\/([\w-]+)$/);
  if (m && (method === "PATCH" || method === "DELETE")) {
    const { row, mode } = await loadChild("actions", m[1]);
    if (method === "DELETE") {
      coachOnly(mode);
      await env.DB.prepare("delete from actions where id = ?").bind(row.id).run();
      return json({ ok: true });
    }
    const b = await readBody(request);
    const next = { ...row };
    if (mode === "self") {
      // Le client ne peut changer que l'avancement de ses actions.
      const keys = Object.keys(b);
      if (!keys.length || keys.some((k) => k !== "statut")) throw new HttpError(403, "Vous pouvez seulement changer l'avancement de l'action.");
    }
    if ("titre" in b) next.titre = str(b.titre, "L'action", { max: 300 });
    if ("domaine" in b) next.domaine = domaine(b.domaine);
    if ("responsable" in b) next.responsable = oneOf(b.responsable, RESPONSABLES, "Responsable");
    if ("echeance" in b) next.echeance = date(b.echeance, "L'échéance");
    if ("priorite" in b) next.priorite = oneOf(b.priorite, PRIORITES, "Priorité");
    if ("commentaire" in b) next.commentaire = str(b.commentaire, "Le commentaire", { max: 2000, required: false });
    if ("statut" in b) {
      next.statut = oneOf(b.statut, STATUTS_ACTION, "Statut");
      next.done_at = next.statut === "fait" ? row.done_at || nowIso() : null;
    }
    next.updated_at = nowIso();
    await env.DB.prepare(
      "update actions set titre = ?, domaine = ?, responsable = ?, echeance = ?, priorite = ?, statut = ?, commentaire = ?, done_at = ?, updated_at = ? where id = ?"
    ).bind(next.titre, next.domaine, next.responsable, next.echeance, next.priorite, next.statut, next.commentaire, next.done_at, next.updated_at, row.id).run();
    return json(next);
  }

  /* ---------- séances ---------- */
  m = path.match(/^\/api\/clients\/([\w-]+)\/seances$/);
  if (m) {
    const mode = await clientAccess(env, auth, m[1]);
    if (method === "GET") {
      const { results } = await env.DB.prepare("select * from seances where client_id = ? order by debut desc").bind(m[1]).all();
      return json(results);
    }
    if (method === "POST") {
      coachOnly(mode);
      const b = await readBody(request);
      const now = nowIso();
      const duree = b.duree_min === undefined ? 60 : b.duree_min;
      if (!Number.isInteger(duree) || duree < 5 || duree > 600) throw new HttpError(400, "Durée invalide (5 à 600 minutes).");
      const row = {
        id: crypto.randomUUID(),
        client_id: m[1],
        debut: dateHeure(b.debut),
        duree_min: duree,
        mode: oneOf(b.mode ?? "presentiel", MODES, "Mode"),
        objet: str(b.objet, "L'objet", { max: 300, required: false }),
        statut: "prevue",
        compte_rendu: "",
        created_at: now,
        updated_at: now,
      };
      await env.DB.prepare(
        "insert into seances (id, client_id, debut, duree_min, mode, objet, statut, compte_rendu, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      ).bind(row.id, row.client_id, row.debut, row.duree_min, row.mode, row.objet, row.statut, row.compte_rendu, now, now).run();
      await syncSeanceLabels(m[1]);
      return json(row, 201);
    }
  }
  m = path.match(/^\/api\/seances\/([\w-]+)$/);
  if (m && (method === "PATCH" || method === "DELETE")) {
    const { row, mode } = await loadChild("seances", m[1]);
    coachOnly(mode);
    if (method === "DELETE") {
      await env.DB.prepare("delete from seances where id = ?").bind(row.id).run();
      await syncSeanceLabels(row.client_id);
      return json({ ok: true });
    }
    const b = await readBody(request);
    const next = { ...row };
    if ("debut" in b) next.debut = dateHeure(b.debut);
    if ("duree_min" in b) {
      if (!Number.isInteger(b.duree_min) || b.duree_min < 5 || b.duree_min > 600) throw new HttpError(400, "Durée invalide (5 à 600 minutes).");
      next.duree_min = b.duree_min;
    }
    if ("mode" in b) next.mode = oneOf(b.mode, MODES, "Mode");
    if ("objet" in b) next.objet = str(b.objet, "L'objet", { max: 300, required: false });
    if ("statut" in b) next.statut = oneOf(b.statut, STATUTS_SEANCE, "Statut");
    if ("compte_rendu" in b) next.compte_rendu = str(b.compte_rendu, "Le compte rendu", { max: 10000, required: false });
    next.updated_at = nowIso();
    await env.DB.prepare("update seances set debut = ?, duree_min = ?, mode = ?, objet = ?, statut = ?, compte_rendu = ?, updated_at = ? where id = ?")
      .bind(next.debut, next.duree_min, next.mode, next.objet, next.statut, next.compte_rendu, next.updated_at, row.id)
      .run();
    await syncSeanceLabels(row.client_id);
    return json(next);
  }

  /* ---------- diagnostics ---------- */
  m = path.match(/^\/api\/clients\/([\w-]+)\/diagnostics$/);
  if (m) {
    const mode = await clientAccess(env, auth, m[1]);
    if (method === "GET") {
      const sql = mode === "coach" ? "select * from diagnostics where client_id = ? order by date, created_at" : "select * from diagnostics where client_id = ? and partage = 1 order by date, created_at";
      const { results } = await env.DB.prepare(sql).bind(m[1]).all();
      return json(results.map(toDiagnostic));
    }
    if (method === "POST") {
      coachOnly(mode);
      const b = await readBody(request);
      const now = nowIso();
      const row = {
        id: crypto.randomUUID(),
        client_id: m[1],
        titre: str(b.titre, "Le titre", { max: 120 }),
        date: date(b.date, "La date", { required: true }),
        evaluations: evaluations(b.evaluations ?? {}),
        synthese: str(b.synthese, "La synthèse", { max: 10000, required: false }),
        partage: b.partage === true,
        created_at: now,
        updated_at: now,
      };
      await env.DB.prepare("insert into diagnostics (id, client_id, titre, date, evaluations, synthese, partage, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(row.id, row.client_id, row.titre, row.date, JSON.stringify(row.evaluations), row.synthese, row.partage ? 1 : 0, now, now)
        .run();
      return json(row, 201);
    }
  }
  m = path.match(/^\/api\/diagnostics\/([\w-]+)$/);
  if (m && (method === "PATCH" || method === "DELETE")) {
    const { row, mode } = await loadChild("diagnostics", m[1]);
    coachOnly(mode);
    if (method === "DELETE") {
      await env.DB.prepare("delete from diagnostics where id = ?").bind(row.id).run();
      return json({ ok: true });
    }
    const b = await readBody(request);
    const next = toDiagnostic(row);
    if ("titre" in b) next.titre = str(b.titre, "Le titre", { max: 120 });
    if ("date" in b) next.date = date(b.date, "La date", { required: true });
    if ("evaluations" in b) next.evaluations = evaluations(b.evaluations);
    if ("synthese" in b) next.synthese = str(b.synthese, "La synthèse", { max: 10000, required: false });
    if ("partage" in b) next.partage = b.partage === true;
    next.updated_at = nowIso();
    await env.DB.prepare("update diagnostics set titre = ?, date = ?, evaluations = ?, synthese = ?, partage = ?, updated_at = ? where id = ?")
      .bind(next.titre, next.date, JSON.stringify(next.evaluations), next.synthese, next.partage ? 1 : 0, next.updated_at, row.id)
      .run();
    return json(next);
  }

  /* ---------- indicateurs et mesures ---------- */
  m = path.match(/^\/api\/clients\/([\w-]+)\/indicateurs$/);
  if (m) {
    const mode = await clientAccess(env, auth, m[1]);
    if (method === "GET") {
      const { results: inds } = await env.DB.prepare("select * from indicateurs where client_id = ? order by created_at").bind(m[1]).all();
      const { results: mes } = await env.DB.prepare(
        "select m.* from mesures m join indicateurs i on i.id = m.indicateur_id where i.client_id = ? order by m.date, m.created_at"
      ).bind(m[1]).all();
      return json(inds.map((i) => ({ ...i, mesures: mes.filter((x) => x.indicateur_id === i.id) })));
    }
    if (method === "POST") {
      coachOnly(mode);
      const b = await readBody(request);
      const row = {
        id: crypto.randomUUID(),
        client_id: m[1],
        nom: str(b.nom, "Le nom de l'indicateur", { max: 160 }),
        unite: str(b.unite, "L'unité", { max: 40, required: false }),
        sens: oneOf(b.sens ?? "hausse", SENS, "Sens"),
        valeur_depart: nombre(b.valeur_depart, "La valeur de départ"),
        valeur_cible: nombre(b.valeur_cible, "La valeur cible", { required: false }),
        rythme: oneOf(b.rythme ?? "mois", CLES_RYTHME, "Rythme"),
        created_at: nowIso(),
      };
      await env.DB.prepare("insert into indicateurs (id, client_id, nom, unite, sens, valeur_depart, valeur_cible, rythme, created_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(row.id, row.client_id, row.nom, row.unite, row.sens, row.valeur_depart, row.valeur_cible, row.rythme, row.created_at)
        .run();
      return json({ ...row, mesures: [] }, 201);
    }
  }
  m = path.match(/^\/api\/indicateurs\/([\w-]+)$/);
  if (m && (method === "PATCH" || method === "DELETE")) {
    const { row, mode } = await loadChild("indicateurs", m[1]);
    coachOnly(mode);
    if (method === "DELETE") {
      await env.DB.prepare("delete from indicateurs where id = ?").bind(row.id).run();
      return json({ ok: true });
    }
    const b = await readBody(request);
    const next = { ...row };
    if ("nom" in b) next.nom = str(b.nom, "Le nom de l'indicateur", { max: 160 });
    if ("unite" in b) next.unite = str(b.unite, "L'unité", { max: 40, required: false });
    if ("sens" in b) next.sens = oneOf(b.sens, SENS, "Sens");
    if ("valeur_depart" in b) next.valeur_depart = nombre(b.valeur_depart, "La valeur de départ");
    if ("valeur_cible" in b) next.valeur_cible = nombre(b.valeur_cible, "La valeur cible", { required: false });
    if ("rythme" in b) next.rythme = oneOf(b.rythme, CLES_RYTHME, "Rythme");
    await env.DB.prepare("update indicateurs set nom = ?, unite = ?, sens = ?, valeur_depart = ?, valeur_cible = ?, rythme = ? where id = ?")
      .bind(next.nom, next.unite, next.sens, next.valeur_depart, next.valeur_cible, next.rythme, row.id)
      .run();
    return json(next);
  }
  m = path.match(/^\/api\/indicateurs\/([\w-]+)\/mesures$/);
  if (m && method === "POST") {
    const { row, mode } = await loadChild("indicateurs", m[1]);
    coachOnly(mode);
    const b = await readBody(request);
    const mesure = {
      id: crypto.randomUUID(),
      indicateur_id: row.id,
      date: date(b.date, "La date", { required: true }),
      valeur: nombre(b.valeur, "La valeur"),
      note: str(b.note, "La note", { max: 500, required: false }),
      created_at: nowIso(),
    };
    await env.DB.prepare("insert into mesures (id, indicateur_id, date, valeur, note, created_at) values (?, ?, ?, ?, ?, ?)")
      .bind(mesure.id, mesure.indicateur_id, mesure.date, mesure.valeur, mesure.note, mesure.created_at)
      .run();
    return json(mesure, 201);
  }
  // Noter (ou corriger) un chiffre, client ou consultant. L'identifiant est choisi par l'appareil :
  // renvoyer la même saisie ne crée pas de doublon. Un seul chiffre par jour : le nouveau remplace l'ancien.
  m = path.match(/^\/api\/mesures\/([\w-]+)$/);
  if (m && method === "PUT") {
    if (!auth) throw new HttpError(401, "Vous devez être connecté.");
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(m[1])) throw new HttpError(400, "Identifiant invalide.");
    const b = await readBody(request);
    if (typeof b.indicateur_id !== "string") throw new HttpError(400, "Repère manquant.");
    const { row: ind, mode } = await loadChild("indicateurs", b.indicateur_id);
    const auteur = mode === "coach" ? "coach" : "client";
    const jour = date(b.date, "La date", { required: true });
    if (auteur === "client" && jour > nowIso().slice(0, 10)) throw new HttpError(400, "La date ne peut pas être dans le futur.");
    const valeur = nombre(b.valeur, "Chiffre");
    const note = str(b.note, "Le mot", { max: MAX_NOTE_MESURE, required: false });
    const existant = await env.DB.prepare("select * from mesures where id = ?").bind(m[1]).first();
    if (existant && existant.indicateur_id !== ind.id) throw new HttpError(404, "Élément introuvable.");
    if (existant && auteur === "client" && existant.auteur !== "client") throw new HttpError(403, "Ce chiffre a été noté par votre consultant : vous ne pouvez pas le modifier.");
    const { results: memeJour } = await env.DB.prepare("select id, auteur from mesures where indicateur_id = ? and date = ? and id <> ?").bind(ind.id, jour, m[1]).all();
    if (auteur === "client" && memeJour.some((x) => x.auteur !== "client"))
      throw new HttpError(409, "Votre consultant a déjà noté le chiffre de ce jour. Choisissez une autre date, ou demandez-lui de le corriger.");
    const mesure = { id: m[1], indicateur_id: ind.id, date: jour, valeur, note, auteur: existant && auteur === "coach" ? existant.auteur : auteur, created_at: existant?.created_at || nowIso() };
    const ops = memeJour.map((x) => env.DB.prepare("delete from mesures where id = ?").bind(x.id));
    ops.push(
      existant
        ? env.DB.prepare("update mesures set date = ?, valeur = ?, note = ? where id = ?").bind(mesure.date, mesure.valeur, mesure.note, mesure.id)
        : env.DB.prepare("insert into mesures (id, indicateur_id, date, valeur, note, auteur, created_at) values (?, ?, ?, ?, ?, ?, ?)").bind(mesure.id, mesure.indicateur_id, mesure.date, mesure.valeur, mesure.note, mesure.auteur, mesure.created_at)
    );
    await env.DB.batch(ops);
    return json({ mesure, remplaces: memeJour.map((x) => x.id) }, existant ? 200 : 201);
  }
  if (m && method === "DELETE") {
    const mes = await env.DB.prepare("select m.id, m.auteur, i.client_id from mesures m join indicateurs i on i.id = m.indicateur_id where m.id = ?").bind(m[1]).first();
    if (!mes) throw new HttpError(404, "Élément introuvable.");
    let mode;
    try {
      mode = await clientAccess(env, auth, mes.client_id);
    } catch (e) {
      if (e.status === 403 || e.status === 404) throw new HttpError(404, "Élément introuvable.");
      throw e;
    }
    // Le client ne supprime que les chiffres qu'il a notés lui-même.
    if (mode !== "coach" && mes.auteur !== "client") throw new HttpError(403, "Ce chiffre a été noté par votre consultant : vous ne pouvez pas le supprimer.");
    await env.DB.prepare("delete from mesures where id = ?").bind(mes.id).run();
    return json({ ok: true });
  }

  return null;
}
