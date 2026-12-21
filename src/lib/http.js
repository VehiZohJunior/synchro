// Appel de l'API SYNCHRO (Worker Cloudflare, même domaine → cookie de session automatique).
export async function http(method, path, body) {
  let res;
  try {
    res = await fetch(path, {
      method,
      credentials: "same-origin",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error("Impossible de joindre le serveur. Vérifiez votre connexion internet.");
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* réponse vide ou non JSON */
  }
  if (!res.ok) {
    const err = new Error(data?.error || "Une erreur est survenue.");
    err.status = res.status;
    throw err;
  }
  return data;
}
