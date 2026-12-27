// SYNCHRO — abonnements aux notifications push (Mon agenda, migration 0017).
// Le client enregistre/retire l'appareil sur lequel il veut être prévenu (lui seul).
// L'envoi des rappels est fait par un worker séparé à heures fixes (synchro-rappels/).

const MAX_ENDPOINT = 1000;

async function empreinte(texte) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texte));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const endpointValide = (e) => typeof e === "string" && e.length > 0 && e.length <= MAX_ENDPOINT && /^https:\/\//.test(e);

export async function handlePush({ request, env, auth, path, method, h }) {
  const { HttpError, json, readBody, nowIso, clientAccess } = h;
  const m = path.match(/^\/api\/clients\/([\w-]+)\/push$/);
  if (!m) return null;
  if (method !== "PUT" && method !== "DELETE") return null;

  const clientId = m[1];
  const mode = await clientAccess(env, auth, clientId);
  if (mode !== "self") throw new HttpError(403, "Seul le client gère ses notifications.");

  const b = await readBody(request);
  const endpoint = typeof b.endpoint === "string" ? b.endpoint.trim() : "";
  if (!endpointValide(endpoint)) throw new HttpError(400, "Abonnement invalide.");
  const id = await empreinte(endpoint);

  if (method === "DELETE") {
    await env.DB.prepare("delete from push_abonnements where id = ? and client_id = ?").bind(id, clientId).run();
    return json({ supprime: true });
  }

  const keys = b.keys && typeof b.keys === "object" ? b.keys : {};
  const p256dh = typeof keys.p256dh === "string" ? keys.p256dh : null;
  const authCle = typeof keys.auth === "string" ? keys.auth : null;

  // Un même appareil (endpoint) peut avoir été rattaché à un autre client : on le réattribue à celui-ci.
  const existant = await env.DB.prepare("select client_id, created_at from push_abonnements where id = ?").bind(id).first();
  const now = nowIso();
  const createdAt = existant && existant.client_id === clientId ? existant.created_at : now;

  await env.DB.prepare(
    `insert into push_abonnements (id, client_id, endpoint, p256dh, auth, created_at, updated_at)
     values (?, ?, ?, ?, ?, ?, ?)
     on conflict(id) do update set client_id = excluded.client_id, endpoint = excluded.endpoint,
       p256dh = excluded.p256dh, auth = excluded.auth, updated_at = excluded.updated_at`
  ).bind(id, clientId, endpoint, p256dh, authCle, createdAt, now).run();

  return json({ enregistre: true }, existant ? 200 : 201);
}
