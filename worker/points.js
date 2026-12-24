// SYNCHRO — point de la semaine.
// Le client remplit son point du vendredi au dimanche soir (brouillon enregistré pendant la saisie, puis « envoyé »).
// Les statuts d'actions choisis dans le point sont reportés dans son plan d'action.
// Le consultant lit les points envoyés (jamais les brouillons) et peut répondre en quelques mots.

import { semaineEnCours as semaineCalendrier, METEOS, CHOIX_ACTION, MAX_TEXTE, MAX_COURT, MAX_REPONSE } from "../shared/points.js";

const lireJson = (s, defaut) => {
  try {
    const v = JSON.parse(s);
    return Array.isArray(v) ? v : defaut;
  } catch {
    return defaut;
  }
};
const versPoint = (r) => ({ ...r, actions: lireJson(r.actions, []), priorites: lireJson(r.priorites, []) });

export async function handlePoints({ request, env, auth, path, method, h }) {
  const { HttpError, json, readBody, nowIso, clientAccess, requireCoach } = h;
  // Tests sur le PC seulement : « wrangler dev --var POINT_AUJOURDHUI:AAAA-MM-JJ » simule un autre jour. Jamais réglé en ligne.
  const semaineEnCours = () => semaineCalendrier(/^\d{4}-\d{2}-\d{2}$/.test(env.POINT_AUJOURDHUI || "") ? new Date(env.POINT_AUJOURDHUI + "T12:00:00Z") : new Date());

  const texte = (v, label, max) => {
    if (v === undefined || v === null) return "";
    if (typeof v !== "string") throw new HttpError(400, `${label} invalide.`);
    const s = v.trim();
    if (s.length > max) throw new HttpError(400, `${label} : texte trop long (${max} caractères au plus).`);
    return s;
  };

  // Tableau de bord du consultant : qui a envoyé son point cette semaine.
  if (path === "/api/coach/points-semaine" && method === "GET") {
    requireCoach(auth);
    const s = semaineEnCours();
    const { results } = await env.DB.prepare(
      `select c.id as client_id, c.nom, c.entreprise, c.profil, c.telephone, p.statut, p.meteo, p.envoye_le, p.question, p.reponse
       from clients c left join points_semaine p on p.client_id = c.id and p.semaine = ?
       where c.coach_id = ? and c.validation = 'accepte' and c.activated_at is not null and c.en_veille = 0 and c.statut != 'pause'
       order by c.nom`
    ).bind(s.lundi, auth.id).all();
    return json({ semaine: s, clients: results.map((r) => ({ ...r, envoye: r.statut === "envoye" })) });
  }

  let m = path.match(/^\/api\/clients\/([\w-]+)\/points$/);
  if (m && method === "GET") {
    const mode = await clientAccess(env, auth, m[1]);
    const sql = mode === "coach" ? "select * from points_semaine where client_id = ? and statut = 'envoye' order by semaine desc" : "select * from points_semaine where client_id = ? order by semaine desc";
    const { results } = await env.DB.prepare(sql).bind(m[1]).all();
    return json({ semaine: semaineEnCours(), points: results.map(versPoint) });
  }

  m = path.match(/^\/api\/clients\/([\w-]+)\/points\/(\d{4}-\d{2}-\d{2})$/);
  if (m && method === "PUT") {
    const [, clientId, semaine] = m;
    const mode = await clientAccess(env, auth, clientId);
    if (mode !== "self") throw new HttpError(403, "Seul le client remplit son point de la semaine.");
    const s = semaineEnCours();
    if (semaine !== s.lundi) throw new HttpError(400, "Ce point de la semaine est fermé.");
    if (!s.ouvert) throw new HttpError(400, "Le point de la semaine s'ouvre le vendredi.");
    const b = await readBody(request);

    const meteo = b.meteo === undefined || b.meteo === "" ? "" : b.meteo;
    if (meteo && !METEOS.some((x) => x.key === meteo)) throw new HttpError(400, "Choix invalide.");
    const reussite = texte(b.reussite, "Votre réussite", MAX_TEXTE);
    const blocage = texte(b.blocage, "Ce qui vous a bloqué", MAX_TEXTE);
    const question = texte(b.question, "Votre question", MAX_TEXTE);
    if (b.priorites !== undefined && (!Array.isArray(b.priorites) || b.priorites.length > 3)) throw new HttpError(400, "Priorités invalides.");
    const priorites = (b.priorites || []).map((p) => texte(p, "Une priorité", MAX_COURT));
    if (b.actions !== undefined && (!Array.isArray(b.actions) || b.actions.length > 60)) throw new HttpError(400, "Actions invalides.");

    // Les actions doivent appartenir à ce client ; on garde leur titre dans le point.
    const demandes = b.actions || [];
    const ids = [...new Set(demandes.map((a) => a?.action_id).filter((x) => typeof x === "string"))];
    const existantes = new Map();
    if (ids.length) {
      const { results } = await env.DB.prepare(`select id, titre, statut from actions where client_id = ? and id in (${ids.map(() => "?").join(",")})`).bind(clientId, ...ids).all();
      results.forEach((r) => existantes.set(r.id, r));
    }
    const actions = [];
    for (const a of demandes) {
      const ex = existantes.get(a?.action_id);
      if (!ex) continue; // action retirée du plan entre-temps : ignorée
      if (a.statut !== undefined && !CHOIX_ACTION.some((c) => c.key === a.statut)) throw new HttpError(400, "Statut d'action invalide.");
      actions.push({ action_id: ex.id, titre: ex.titre, statut: a.statut || ex.statut, pourquoi: texte(a.pourquoi, "Le pourquoi", MAX_COURT) });
    }
    if (b.envoyer === true && !meteo) throw new HttpError(400, "Dites comment s'est passée votre semaine : Bonne, Moyenne ou Difficile.");

    const now = nowIso();
    const avant = await env.DB.prepare("select statut, envoye_le from points_semaine where client_id = ? and semaine = ?").bind(clientId, semaine).first();
    const statut = b.envoyer === true || avant?.statut === "envoye" ? "envoye" : "brouillon";
    const envoyeLe = avant?.envoye_le || (statut === "envoye" ? now : null);
    const stmts = [
      env.DB.prepare(
        `insert into points_semaine (client_id, semaine, statut, meteo, actions, reussite, blocage, priorites, question, envoye_le, created_at, updated_at)
         values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         on conflict (client_id, semaine) do update set statut = excluded.statut, meteo = excluded.meteo, actions = excluded.actions, reussite = excluded.reussite,
           blocage = excluded.blocage, priorites = excluded.priorites, question = excluded.question, envoye_le = excluded.envoye_le, updated_at = excluded.updated_at`
      ).bind(clientId, semaine, statut, meteo, JSON.stringify(actions), reussite, blocage, JSON.stringify(priorites), question, envoyeLe, now, now),
    ];
    // Report dans le plan d'action (seulement ce qui change).
    for (const a of actions) {
      if (existantes.get(a.action_id).statut !== a.statut) {
        stmts.push(
          env.DB.prepare("update actions set statut = ?, done_at = case when ? = 'fait' then coalesce(done_at, ?) else null end, updated_at = ? where id = ? and client_id = ?").bind(a.statut, a.statut, now, now, a.action_id, clientId)
        );
      }
    }
    await env.DB.batch(stmts);
    const row = await env.DB.prepare("select * from points_semaine where client_id = ? and semaine = ?").bind(clientId, semaine).first();
    return json(versPoint(row));
  }

  m = path.match(/^\/api\/clients\/([\w-]+)\/points\/(\d{4}-\d{2}-\d{2})\/reponse$/);
  if (m && method === "PUT") {
    const [, clientId, semaine] = m;
    const mode = await clientAccess(env, auth, clientId);
    if (mode !== "coach") throw new HttpError(403, "Réservé au consultant.");
    const row = await env.DB.prepare("select statut from points_semaine where client_id = ? and semaine = ?").bind(clientId, semaine).first();
    if (!row || row.statut !== "envoye") throw new HttpError(404, "Point introuvable.");
    const b = await readBody(request);
    const reponse = texte(b.reponse, "Votre réponse", MAX_REPONSE);
    const now = nowIso();
    await env.DB.prepare("update points_semaine set reponse = ?, reponse_le = ? where client_id = ? and semaine = ?").bind(reponse, reponse ? now : null, clientId, semaine).run();
    const r = await env.DB.prepare("select * from points_semaine where client_id = ? and semaine = ?").bind(clientId, semaine).first();
    return json(versPoint(r));
  }

  return null;
}
