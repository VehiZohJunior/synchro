# Rapport de sécurité — SYNCHRO

Date : 21 décembre 2026 · Adresse : https://synchro-coaching.pages.dev (Cloudflare Pages + D1). L'ancienne adresse workers.dev redirige vers celle-ci.

Tests repassés sur cette adresse : 55/55, 80/80, 47/47.

## Résumé

Aucune faille grave connue. Trois séries de tests automatiques passent :

| Test | Contrôles | Ce qui est vérifié |
|---|---|---|
| `tests/api-securite.mjs` | 55 | comptes, liens d'activation, séparation coach/client, coach A ≠ coach B, sessions, blocage après 8 échecs de connexion |
| `tests/api-parcours.mjs` | 80 | les 5 règles de la consigne Parcours, parcours complet jusqu'à l'attestation, quiz sans fuite des bonnes réponses |
| `tests/api-demandes.mjs` | 28 | formulaire « Demander un diagnostic » : champs vérifiés, piège à robots, 3 envois / 15 min par adresse IP, lecture et suivi réservés au cabinet |
| `tests/api-dossiers.mjs` | 74 | console du cabinet : fiche Entreprise / Entrepreneur solo (jamais de nom d'entreprise pour un solo), plan d'action, séances, diagnostics, indicateurs ; chaque consultant ne voit que ses clients, un client ne voit que son dossier (diagnostics seulement s'ils sont partagés) et ne peut que faire avancer ses actions |
| `tests/api-tour.mjs` | 51 | tour de contrôle : un client ou un visiteur reçoit 404 sur toute la console dev (comme une adresse inconnue) ; chaque porte de connexion n'ouvre que son espace (même message qu'un mauvais mot de passe) ; mise en veille (session coupée, connexion refusée avec un message neutre, pas de lien d'accès), sortie de veille, déblocage, déconnexion partout, réparation, changement d'email, suppression avec le nom exact ; un consultant n'agit jamais sur le client d'un autre |
| `tests/api-modules.mjs` | 198 | modules d'accompagnement (modules 1 à 15) : seul le consultant propriétaire lance un module, remplit le questionnaire, crée un repère, clôt ou retire le module ; le client lit ses modules (fiches outils) et fait seulement avancer ses actions ; un autre consultant reçoit 404 ; réponses et valeurs contrôlées ; note calculée par le serveur ; retrait sans toucher aux actions hors module |
| `tests/api-attaques.mjs --limites` | 50 | CSRF (autre site), injections SQL/HTML, données hostiles, gros envois, identifiants devinés, fuites, sessions, blocages |

Lancer : `node tests/<fichier> <adresse>` (ajouter `CODE_COACH=...` quand le code d'inscription coach est exigé).

## Protections en place

- **Mots de passe** : PBKDF2-SHA256, 100 000 itérations, sel aléatoire ; jamais renvoyés par l'API.
- **Sessions** : jeton aléatoire stocké haché, cookie `HttpOnly`, `SameSite=Lax`, `Secure` en https ; supprimé à la déconnexion.
- **Force brute** : 8 échecs de connexion / 15 min par email ; 5 mauvais codes d'inscription coach / 15 min par adresse IP ; 30 codes d'attestation inconnus / 15 min par adresse IP.
- **Inscription coach fermée** : un code secret (`CODE_INSCRIPTION_COACH`, secret Cloudflare) est exigé en ligne.
- **CSRF** : toute écriture venant d'un autre site (en-tête `Origin` différent) est refusée.
- **Droits** : chaque route vérifie à qui appartient la donnée (coach propriétaire ou client concerné). Le journal du Parcours n'est servi qu'au client. Un client ne peut pas valider un niveau. Un refus sans commentaire est bloqué.
- **Données** : requêtes SQL toujours paramétrées ; tailles limitées (corps 100 ko, journal 30 ko, textes) ; types vérifiés.
- **Export Excel** : un texte commençant par `= + - @` est neutralisé (pas de formule exécutée chez le coach).
- **En-têtes** : CSP stricte (scripts du site uniquement), HSTS, `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy, Permissions-Policy ; API jamais mise en cache.
- **Formulaire public** : champ piège invisible (les robots qui le remplissent ne sont pas enregistrés), 3 demandes / 15 min par adresse IP, consentement obligatoire, envoi refusé depuis un autre site.
- **Vie privée** : un seul cookie technique, aucun traceur ; page `/confidentialite` ; application non indexée (`robots.txt`, `noindex`).
- **Secrets** : aucun dans le code ni dans git (`.dev.vars` ignoré). Le code d'inscription est rangé hors du projet, dans le dossier SECRET du fondateur.

## Points connus, acceptés

- La page publique `/verifier/CODE` montre le nom, le parcours et la date : c'est son rôle (code de 10 caractères aléatoires).
- Pas de pare-feu applicatif payant : limites de débit faites dans le Worker.
- Mot de passe coach oublié : réinitialisation manuelle par l'administrateur (pas de service d'email gratuit retenu).

## Sauvegardes de la base (2026-12-22)

- **Cloudflare Time Travel** : toujours actif, sans frais ; la base peut être remise à n'importe quelle minute des 7 derniers jours (offre gratuite).
- **Copie quotidienne sur le PC du fondateur** : tâche Windows « SYNCHRO - sauvegarde base », chaque jour à 20 h (ou au démarrage suivant si le PC était éteint), script `outils/sauvegarde-base.ps1`.
  - Destination : `Desktop\DOSSIER CODAGE\SYNCHRO-SECRET\sauvegardes-base` (hors Git, données personnelles).
  - 30 copies automatiques gardées ; les copies d'avant migration (`synchro-avant-*.sql`) ne sont jamais effacées.
  - Journal : `journal-sauvegardes.txt` (OK / ECHEC) et `derniere-execution.txt`.
  - Clé d'accès Cloudflare (D1 Modifier) lue dans `SYNCHRO-SECRET\cle-sauvegarde.txt`, jamais dans Git.
- Restaurer une copie : `npx wrangler d1 execute synchro --remote --file=<copie>.sql`, uniquement après accord du fondateur et sauvegarde de l'état actuel.
