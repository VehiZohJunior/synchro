// SYNCHRO — demandes de diagnostic (formulaire du site public).
// Envoi : public, limité par adresse IP, piège anti-robot. Lecture et suivi : consultants seulement.

export const DOMAINES = [
  "organisation", "structuration", "fonctionnement", "productivite",
  "comptabilite", "gestion", "repositionnement", "crise", "leadership",
];
const STATUTS = ["nouvelle", "contactee", "accompagnee", "classee"];
const MAX_PAR_IP = 3; // envois par quart d'heure et par adresse IP

const toDemande = (r) => ({ ...r, domaines: JSON.parse(r.domaines || "[]") });

export async function handleDemandes({ request, env, auth, path, method, h }) {
  const { HttpError, json, readBody, str, requireCoach, nowIso, clientIp, throttleCheck, throttleFail } = h;

  if (path === "/api/demandes" && method === "POST") {
    const body = await readBody(request);
    // Piège : champ invisible pour un humain, rempli par les robots. On répond « reçu » sans rien enregistrer.
    if (typeof body.site_web === "string" && body.site_web.trim()) return json({ ok: true }, 201);
    const key = "demande:" + clientIp(request);
    await throttleCheck(env, key, MAX_PAR_IP);

    const profil = body.profil === "solo" ? "solo" : body.profil === "entreprise" ? "entreprise" : null;
    if (!profil) throw new HttpError(400, "Indiquez si vous êtes une entreprise ou un entrepreneur solo.");
    const nom = str(body.nom, "Votre nom", { max: 120 });
    const entreprise = profil === "entreprise" ? str(body.entreprise, "Le nom de l'entreprise", { max: 160 }) : "";
    const fonction = profil === "entreprise" ? str(body.fonction, "Votre fonction", { max: 120, required: false }) : "";
    const telephone = str(body.telephone, "Le téléphone", { max: 40, required: false });
    if (telephone && !/^[+\d][\d\s().-]{5,}$/.test(telephone)) throw new HttpError(400, "Numéro de téléphone invalide.");
    let email = str(body.email, "L'email", { max: 200, required: false }).toLowerCase();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "Adresse email invalide.");
    if (!telephone && !email) throw new HttpError(400, "Laissez au moins un téléphone ou un email pour être recontacté.");
    if (!Array.isArray(body.domaines) || body.domaines.length > DOMAINES.length) throw new HttpError(400, "Domaines invalides.");
    const domaines = [...new Set(body.domaines)].filter((d) => DOMAINES.includes(d));
    if (domaines.length !== new Set(body.domaines).size) throw new HttpError(400, "Domaines invalides.");
    const message = str(body.message, "Votre message", { max: 3000, required: false });
    if (body.consentement !== true) throw new HttpError(400, "Merci d'accepter d'être recontacté pour cette demande.");

    const now = nowIso();
    await env.DB.prepare(
      "insert into demandes (id, profil, nom, entreprise, fonction, telephone, email, domaines, message, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    ).bind(crypto.randomUUID(), profil, nom, entreprise, fonction, telephone, email, JSON.stringify(domaines), message, now, now).run();
    await throttleFail(env, key);
    return json({ ok: true }, 201);
  }

  if (path === "/api/demandes" && method === "GET") {
    requireCoach(auth);
    const { results } = await env.DB.prepare("select * from demandes order by created_at desc limit 500").all();
    return json(results.map(toDemande));
  }

  const m = path.match(/^\/api\/demandes\/([\w-]+)$/);
  if (m && method === "PATCH") {
    requireCoach(auth);
    const body = await readBody(request);
    const row = await env.DB.prepare("select * from demandes where id = ?").bind(m[1]).first();
    if (!row) throw new HttpError(404, "Demande introuvable.");
    const statut = body.statut === undefined ? row.statut : body.statut;
    if (!STATUTS.includes(statut)) throw new HttpError(400, "Statut invalide.");
    const note = body.note === undefined ? row.note : str(body.note, "La note", { max: 4000, required: false });
    await env.DB.prepare("update demandes set statut = ?, note = ?, updated_at = ? where id = ?").bind(statut, note, nowIso(), m[1]).run();
    return json(toDemande({ ...row, statut, note }));
  }
  if (m && method === "DELETE") {
    requireCoach(auth);
    const r = await env.DB.prepare("delete from demandes where id = ?").bind(m[1]).run();
    if (!r.meta.changes) throw new HttpError(404, "Demande introuvable.");
    return json({ ok: true });
  }

  return null;
}
