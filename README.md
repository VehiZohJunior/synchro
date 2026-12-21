# SYNCHRO

Application de coaching (espace Coach + espace Client), 100 % Cloudflare gratuit :
un Worker sert le site (React/Vite) et l'API (`/api/*`), avec une base D1 (SQLite).

## Fonctionnement

- Connexion par email + mot de passe (hachage PBKDF2, session en cookie `HttpOnly`).
- Le coach crée son compte, ajoute un client et obtient un **lien d'activation** à lui envoyer
  (copie ou WhatsApp). Le client choisit son mot de passe via ce lien (valable 7 jours, une seule fois).
- Mot de passe oublié côté client : le coach génère un nouveau lien depuis la fiche du client.
- Les droits sont appliqués dans `worker/index.js` : un client ne voit que ses données,
  un coach ne voit que ses clients, la note privée du coach n'est jamais servie au client.

## Commandes

```powershell
npm install
npm run db:local      # crée la base locale de test
npm run build         # construit le site dans dist/
npm run dev:api       # API locale sur http://127.0.0.1:8787
npm run dev           # site local sur http://localhost:5173 (dans un autre terminal)
node tests/api-securite.mjs http://127.0.0.1:8787   # 55 vérifications « qui voit quoi »
npm run db:remote     # applique les migrations sur la vraie base Cloudflare
npm run deploy        # construit puis publie sur Cloudflare
```

Base D1 : `synchro` (id dans `wrangler.toml`). Migrations dans `migrations/`.
