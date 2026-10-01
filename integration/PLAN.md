# Plan de fusion — Module Parcours dans SYNCHRO

Statut : **en attente de validation**. Rien n'a été codé ni migré. Ce document répond aux questions posées dans `CONSIGNE-CLAUDE-CODE.md` (étape 2).

---

## 1. Faut-il relier les tables `pc_*` à SYNCHRO plutôt qu'à `auth.users` directement ?

**Oui, sur deux points précis :**

- **`pc_cohortes.coach_id`** : au lieu de pointer vers `auth.users(id)`, il pointera vers **`public.coaches(id)`**. Chez SYNCHRO, l'id d'un coach dans `coaches` est déjà égal à son `auth.users.id` (confirmé dans `0001_init.sql`), donc ça ne change rien en pratique — mais ça aligne le module sur le reste de la base et garantit qu'on ne peut pas créer une cohorte pour un compte qui n'est pas un coach.

- **`pc_inscriptions.client_id`** : c'est le point important. Chez SYNCHRO, l'id d'un client (`clients.id`) **n'est pas** le même que son `auth.users.id` — c'est `clients.user_id` qui pointe vers le compte de connexion. Je vais donc faire pointer `pc_inscriptions.client_id` vers **`public.clients(id)`** (comme le font déjà `tasks.owner_id` et `habits.owner_id` pour les clients). Les 4 fonctions d'aide RLS du module (`pc_est_mon_inscription`, etc.) seront adaptées pour vérifier `clients.user_id = auth.uid()` via une jointure, au lieu de comparer directement `client_id = auth.uid()`.

- `pc_validations.decidee_par` restera lié à `coaches(id)` pour la même cohérence (c'est toujours un coach qui décide).

Rien d'autre ne change dans le schéma fourni — c'est un ajustement de deux colonnes, pas une réécriture.

## 2. Une cohorte doit-elle être reliée à la relation coach-client existante ?

Chez SYNCHRO, chaque client appartient à **un seul coach** (`clients.coach_id`). Une cohorte reste une table indépendante (un coach peut en créer plusieurs, pour différents groupes), **mais** j'ajoute une règle dans `pc_rejoindre_cohorte` : un client ne peut rejoindre que les cohortes créées par **son propre coach**. Si le code de cohorte appartient à un autre coach, l'inscription est refusée avec un message clair ("Ce code appartient à un autre coach"). Ça évite qu'un client isolé rejoigne le parcours de quelqu'un d'autre par erreur ou en devinant un code.

## 3. Le plan d'action à 90 jours doit-il créer des tâches dans SYNCHRO ?

Je ne vois pas de type d'activité dédié "plan d'action" dans le schéma (les types sont `lecture`, `questionnaire`, `quiz`, `reflexion`) — le plan à 90 jours est réalisé comme une activité de type `reflexion`, donc stocké dans `pc_journal` (strictement privé au client, comme demandé).

**Proposition pour le lot 1 : ne rien connecter aux tâches existantes.** Ça reste une réflexion privée, point. En option pour une itération suivante (pas le lot 1), on pourrait ajouter un bouton "Ajouter ces actions à mes tâches" qui recopie le contenu vers la table `tasks` du client — mais ça ajoute de la complexité (parsing du texte libre en tâches séparées) pour un bénéfice incertain. **Je recommande d'attendre ton retour sur l'usage réel avant de construire ça.**

## 4. Quels écrans et quelles routes ajouter ?

SYNCHRO n'a pas de routeur (`react-router`) — la navigation se fait par onglets d'état React, sauf pour `/activer` qui est un cas spécial déjà géré dans `App.jsx`. Je garde ce principe :

- **Côté coach** : un nouvel onglet **"Parcours"** dans la barre latérale de `CoachWorkspace` (à côté de Tâches / Habitudes / Focus / Clients / Relances), qui contient les écrans de l'étape 5 (cohortes, demandes de validation, profil de cohorte, clients, export). Le coach continue d'accéder à l'intégralité de l'**Espace Client** (y compris son Parcours) via la prévisualisation déjà existante ("Prévisualiser un client" dans la sidebar) — pas un écran séparé à construire, `ClientDashboard` est déjà réutilisé tel quel pour ça.
- **Côté client : un seul Espace, pas deux.** Précision importante (merci de l'avoir signalé) : le client ne doit jamais avoir l'impression de naviguer entre deux applications différentes. `ClientDashboard` reste **le seul et unique Espace Client** — Parcours devient une section interne de cet espace (un onglet "Tableau de bord" / "Parcours" à l'intérieur du même en-tête "Votre espace", même structure visuelle, même bouton de déconnexion), jamais un espace à part avec sa propre identité.
- **Une vraie route publique** : `/verifier/:code` pour la page de vérification d'attestation par QR code — elle doit fonctionner **sans connexion** (comme `/activer`, traitée par un simple test sur `window.location.pathname` dans `App.jsx`, pas besoin d'une vraie librairie de routage pour une seule page). C'est la seule exception : elle ne fait partie ni de l'Espace Coach ni de l'Espace Client, puisqu'un visiteur externe qui scanne le QR code n'est pas connecté.

## 5. Quels composants existants réutiliser ?

- `SectionHeader`, `EmptyState`, `ErrorNote` (`src/components/Shared.jsx`) pour les titres et états vides/erreurs.
- `FocusRing` (`src/components/FocusRing.jsx`) pour la progression par niveau (il est déjà prévu pour des anneaux de pourcentage).
- Les tokens `TOKENS`, `inputStyle`, `primaryBtn`, `secondaryBtn`, `ghostIconBtn` (`src/styles/tokens.js`) pour que le module ait exactement le même look que le reste de SYNCHRO (pas la palette du prototype HTML, qui n'est qu'une référence de comportement).
- `NavItem` pour l'entrée "Parcours" dans la barre latérale coach.
- Le graphique radar (5 pratiques) et le graphique deux-axes (grille tâche/personnes) seront des SVG faits main, dans le même esprit que `FocusRing` (pas de librairie de graphiques ajoutée, pour rester léger).

## 6. Risques identifiés et parades

| Risque | Parade |
| --- | --- |
| Tester les règles d'accès (RLS) avec de vrais comptes risque de polluer la base de production si on le fait directement sur le projet Supabase "Synchro" actuel. | **Voir question ouverte ci-dessous** — j'ai besoin de ta décision avant l'étape 3. |
| `/verifier/:code` doit marcher pour un visiteur non connecté, alors que le reste de l'app suppose une session. | La fonction `pc_verifier_attestation` est déjà prévue pour le rôle `anon` dans le script fourni — je la branche sur une page qui ne passe pas par `useSession`, comme `/activer`. |
| Le module ajoute 17 tables et pas mal d'écrans — risque de complexifier le code existant. | Tout le code du module vit dans un nouveau dossier `src/features/parcours/` et un nouveau fichier `src/lib/parcoursApi.js`. Les seuls fichiers existants touchés sont `CoachWorkspace.jsx` (une ligne de nav en plus), `App.jsx` (une route en plus) et le shell client (l'onglet en plus) — rien d'autre ne change. |
| La consigne mentionne des SMS Twilio pour les notifications (étape 7). | SYNCHRO n'a pas encore Twilio branché (seulement des liens `wa.me`/`sms:`/`tel:` manuels, prévu pour une itération future). Je ferai donc les notifications par **email uniquement** pour ce module, et je noterai le SMS comme futur ajout quand Twilio sera réellement intégré. |
| La colonne `bonne_reponse` du quiz est lisible par tout utilisateur connecté (note du script original). | Accepté tel quel pour un quiz formatif, comme le script le précise déjà — je ne change rien ici. |

## Question ouverte — à trancher avant l'étape 3

La consigne demande d'appliquer les migrations sur un **projet Supabase de test**, pas sur la production. Je n'ai accès qu'au projet "Synchro" (production) pour l'instant.

**Comment veux-tu procéder ?**
- **(a)** Tu crées un deuxième projet Supabase gratuit dédié aux tests, et tu me donnes son URL + clé — je fais toutes les migrations et tous les tests de sécurité dessus, et je ne touche au projet de production qu'une fois tout validé.
- **(b)** On teste directement sur "Synchro" avec des comptes jetables (coach A, coach B, client de test) que je supprime ensuite — c'est plus rapide mais moins prudent si jamais quelque chose d'inattendu se passe.

Je recommande **(a)**, c'est exactement pour ça que la consigne le demande.

---

**Je m'arrête ici.** Dis-moi si ce plan te convient (ou ce qu'il faut changer), et donne-moi ta décision sur le projet de test — ensuite j'enchaîne sur l'étape 3 (base de données).
