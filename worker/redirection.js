// Ancienne adresse (synchro.classos-api.workers.dev) : renvoie définitivement vers la nouvelle,
// en gardant le chemin (ex. /verifier/CODE, liens d'invitation).
const NOUVELLE = "https://synchro-coaching.pages.dev";
export default {
  fetch(request) {
    const url = new URL(request.url);
    return Response.redirect(NOUVELLE + url.pathname + url.search, 301);
  },
};
