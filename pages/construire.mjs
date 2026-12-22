// Prépare pages/dist : le site construit par Vite (dist/) + le serveur (_worker.js).
// Lancer depuis synchro, après « vite build » : node pages/construire.mjs
import { cpSync, rmSync, mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const racine = fileURLToPath(new URL("..", import.meta.url));
const source = join(racine, "dist"), dist = join(racine, "pages", "dist");
if (!existsSync(join(source, "index.html"))) throw new Error("dist/ manquant : lancer d'abord « npm run build »");
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
cpSync(source, dist, { recursive: true });

// En-têtes de sécurité : une seule source, public/_headers (bloc « /* »), appliqués aussi par le serveur.
const bloc = readFileSync(join(racine, "public", "_headers"), "utf8").split(/\r?\n\s*\r?\n/)[0];
const entetes = Object.fromEntries(bloc.split(/\r?\n/).slice(1).map((l) => l.trim()).filter(Boolean)
  .map((l) => [l.slice(0, l.indexOf(":")).trim(), l.slice(l.indexOf(":") + 1).trim()]));
if (!entetes["Content-Security-Policy"]) throw new Error("public/_headers : CSP introuvable");

writeFileSync(join(dist, "_worker.js"), `import serveur from "../../worker/index.js";
const ENTETES = ${JSON.stringify(entetes, null, 2)};
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const reponse = url.pathname.startsWith("/api/")
      ? await serveur.fetch(request, env, ctx)
      : await env.ASSETS.fetch(request);
    const r = new Response(reponse.body, reponse);
    for (const [k, v] of Object.entries(ENTETES)) if (!r.headers.has(k)) r.headers.set(k, v);
    // Les espaces privés ne doivent jamais apparaître dans les moteurs de recherche.
    if (/^\\/(espace|activer|tour-de-controle)(\\/|$)/.test(url.pathname)) r.headers.set("X-Robots-Tag", "noindex, nofollow");
    return r;
  },
};
`);
console.log("pages/dist prêt");
