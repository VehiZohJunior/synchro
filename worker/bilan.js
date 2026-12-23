// SYNCHRO — bilan de progrès imprimable.
// Rassemble, pour un client, uniquement ce qu'il voit déjà dans son espace :
// repères, plan d'action, séances faites, diagnostics partagés, modules, points envoyés, comptabilité.
// Jamais les notes privées du consultant, jamais les messages. Les calculs se font sur l'appareil (shared/bilan.js).

const lire = (s, defaut) => {
  try {
    return JSON.parse(s);
  } catch {
    return defaut;
  }
};

export async function handleBilan({ env, auth, path, method, h }) {
  const m = path.match(/^\/api\/clients\/([\w-]+)\/bilan$/);
  if (!m) return null;
  const { HttpError, json, clientAccess } = h;
  if (!auth) throw new HttpError(401, "Vous devez être connecté.");
  if (method !== "GET") throw new HttpError(405, "Méthode non prise en charge.");
  const id = m[1];
  await clientAccess(env, auth, id);
  const q = (sql) => env.DB.prepare(sql).bind(id);
  const [client, actions, seances, diagnostics, indicateurs, mesures, modules, points, elements, depart] = await env.DB.batch([
    env.DB.prepare("select c.nom, c.entreprise, c.profil, c.date_debut, c.created_at, co.nom as consultant from clients c join coaches co on co.id = c.coach_id where c.id = ?").bind(id),
    q("select titre, statut, echeance, done_at, created_at from actions where client_id = ? order by done_at, created_at"),
    q("select debut, objet from seances where client_id = ? and statut = 'faite' order by debut"),
    q("select titre, date, evaluations from diagnostics where client_id = ? and partage = 1 order by date, created_at"),
    q("select id, nom, unite, sens, valeur_depart, valeur_cible, created_at from indicateurs where client_id = ? order by created_at"),
    q("select m.indicateur_id, m.date, m.valeur from mesures m join indicateurs i on i.id = m.indicateur_id where i.client_id = ? order by m.date, m.created_at"),
    q("select module, lance_le, statut from modules_client where client_id = ? order by lance_le"),
    q("select semaine, meteo from points_semaine where client_id = ? and statut = 'envoye' order by semaine"),
    q("select id, coll, valeurs from compta_elements where client_id = ?"),
    q("select valeurs from compta_depart where client_id = ?"),
  ]);
  const c = client.results[0];
  if (!c) throw new HttpError(404, "Introuvable.");
  const el = elements.results.map((e) => ({ id: e.id, coll: e.coll, valeurs: lire(e.valeurs, {}) }));
  return json({
    client: { nom: c.nom, entreprise: c.entreprise, profil: c.profil, date_debut: c.date_debut, created_at: c.created_at },
    consultant: c.consultant || "",
    actions: actions.results,
    seances: seances.results,
    diagnostics: diagnostics.results.map((d) => ({ ...d, evaluations: lire(d.evaluations, {}) })),
    indicateurs: indicateurs.results.map((i) => ({ ...i, mesures: mesures.results.filter((x) => x.indicateur_id === i.id).map(({ date, valeur }) => ({ date, valeur })) })),
    modules: modules.results,
    points: points.results,
    compta: {
      depart: depart.results[0] ? lire(depart.results[0].valeurs, null) : null,
      mouvements: el.filter((e) => e.coll === "mouvement"),
      engagements: el.filter((e) => e.coll === "engagement"),
      opportunites: el.filter((e) => e.coll === "opportunite"),
    },
  });
}
