# Consigne pour Claude Code : intégrer le module Parcours dans SYNCHRO

Tu travailles dans le dépôt de **SYNCHRO**, une application de coaching qui relie des coachs à leurs clients (React + Vite, Supabase, Vercel, Twilio). Ta mission est d'y intégrer un nouveau module, **Parcours**, qui permet à un coach de faire suivre à ses clients des parcours par niveaux, avec des questionnaires d'autodiagnostic, des profils calculés automatiquement, des validations de niveau et des attestations.

Le dossier `integration/` à la racine du dépôt contient tout ce dont tu as besoin :

| Fichier | Contenu |
| --- | --- |
| `contenus-parcours-leadership.json` | Tous les contenus : 33 fiches de styles, 4 questionnaires (58 questions), le parcours Leadership en 4 niveaux et 14 activités. |
| `schema-module-parcours.sql` | Les 17 tables `pc_*`, les fonctions métier et les règles d'accès (RLS). Testé sur PostgreSQL. |
| `seed-contenus.sql` | Le chargement des contenus dans les tables, généré à partir du JSON. Réexécutable sans doublon. |
| `prototype-reference.html` | Le prototype fonctionnel du module : la référence pour les écrans, les textes et le comportement. Ouvre-le dans un navigateur (il fonctionne en mode démonstration). |

En cas d'écart, **le JSON fait foi pour les contenus** : il ajoute au prototype deux questionnaires (la grille tâche et personnes au niveau 1, les 5 pratiques au niveau 3).

## Règles impératives

1. **Ne touche jamais à la branche principale.** Travaille sur la branche `module-parcours`. Crée-la si elle n'existe pas.
2. **Aucune migration en production.** Toutes les migrations s'appliquent d'abord sur un projet Supabase de test (ou une branche Supabase). Demande-moi les accès si tu ne les as pas.
3. **Présente un plan avant d'écrire du code.** Après l'analyse de l'étape 1, rédige le plan de fusion dans `integration/PLAN.md` et attends ma validation explicite.
4. **Ne modifie pas le comportement existant de SYNCHRO.** Le module s'ajoute ; il ne remplace rien sans mon accord.
5. **Respecte la confidentialité.** Les réflexions personnelles (`pc_journal`) ne sont visibles que par le client, jamais par le coach. Un coach ne voit que les clients de ses propres cohortes.
6. **Aucune clé secrète dans le code client.** Les écritures sensibles passent par les fonctions SQL fournies (`pc_rejoindre_cohorte`, `pc_calculer_resultat`, `pc_soumettre_niveau`, `pc_decider_validation`).
7. **Explique-moi en français simple** ce que tu fais à chaque étape : je ne suis pas développeur.

## Correspondance entre le module et SYNCHRO

| Dans le module | Dans SYNCHRO |
| --- | --- |
| Formateur | Coach |
| Participant | Client |
| Groupe et code d'accès | Cohorte (`pc_cohortes`) |
| Parcours, niveaux, activités | Programme de coaching structuré |
| Réflexions personnelles | Journal du client |
| Plan d'action à 90 jours | À relier aux objectifs ou tâches existants de SYNCHRO, s'ils existent |
| Demandes de validation | Points d'étape coach et client |
| Badges et attestation | Jalons de l'accompagnement |

## Étapes

### Étape 1 : analyser SYNCHRO (sans rien modifier)

- Lis la structure du projet, le routage, la gestion de l'authentification et les composants d'interface réutilisables.
- Lis le schéma Supabase existant (migrations, types générés ou requêtes dans le code).
- Repère comment SYNCHRO distingue un coach d'un client, et s'il existe déjà une table de profils, de relations coach-client, d'objectifs ou de tâches.

### Étape 2 : rédiger le plan de fusion (`integration/PLAN.md`)

Le plan doit répondre à ces questions, puis attendre ma validation :

- Les tables `pc_*` référencent `auth.users(id)`. Faut-il les relier plutôt à la table de profils de SYNCHRO ? Si oui, quelles colonnes changent ?
- Une cohorte doit-elle être reliée à une relation coach-client existante, ou rester indépendante ?
- Le plan d'action à 90 jours doit-il créer des objectifs ou des tâches dans les tables existantes de SYNCHRO ?
- Quels écrans et quelles routes ajouter, et où les placer dans la navigation actuelle ?
- Quels composants existants réutiliser (boutons, cartes, formulaires, graphiques) ?
- Quels risques vois-tu, et comment les éviter ?

### Étape 3 : base de données (projet de test)

1. Adapte `schema-module-parcours.sql` selon le plan validé, puis transforme-le en migration Supabase versionnée.
2. Applique la migration, puis `seed-contenus.sql`.
3. **Teste les règles d'accès avec de vrais comptes de test**, pas avec le rôle service (qui ignore les règles) : un coach A, un coach B, un client de A. Vérifie au minimum :
   - le client voit ses résultats, mais pas ceux d'un autre client ;
   - le coach A voit les résultats de son client, le coach B ne les voit pas ;
   - personne d'autre que le client ne voit son journal ;
   - un client ne peut pas valider lui-même un niveau ;
   - un refus sans commentaire est bloqué.
4. Génère les types TypeScript à partir du schéma.

### Étape 4 : espace client (lot 1)

À reproduire d'après `prototype-reference.html` :

- **Rejoindre une cohorte** : saisie du nom (imprimé sur l'attestation) et du code de cohorte, via `pc_rejoindre_cohorte`.
- **Mon parcours** : le sentier des 4 niveaux, avec la progression et le statut de validation de chaque niveau.
- **Niveau** : la liste des activités, avec une coche quand elles sont faites, et le bouton « Soumettre le niveau » (`pc_soumettre_niveau`), désactivé tant qu'il reste des activités.
- **Activités** : la lecture (marquer comme lue) ; le questionnaire (une question par écran, sauvegarde à chaque réponse dans `pc_reponses_items`, ordre mélangé si `melanger_questions`, reprise là où le client s'est arrêté) ; le quiz (correction et explication après chaque choix) ; la réflexion (champs enregistrés dans `pc_journal`, privés).
- **Mes résultats** : graphique en barres des 9 styles (seuils dans `pc_questionnaires.seuils`), puis la fiche complète de chaque style mesuré : description, avantages, inconvénients, suggestions d'amélioration. Pour la grille tâche et personnes, afficher la position sur deux axes et le profil correspondant. Pour les 5 pratiques, un graphique radar.
- **Les styles** : les 33 fiches, classées en 4 familles, dépliables.

Montre-moi le lot 1 sur le déploiement de prévisualisation avant de passer au lot 2.

### Étape 5 : espace coach (lot 2)

- **Cohortes** : création (nom, parcours, code d'accès généré et modifiable), lien et QR code d'invitation.
- **Demandes de validation** : file des niveaux en attente, avec valider ou demander de reprendre et un commentaire (`pc_decider_validation`).
- **Profil de la cohorte** : nombre de clients pour qui chaque style est dominant.
- **Clients** : tableau des clients avec leur progression, leurs styles dominants, le statut de chaque niveau, et l'accès au profil détaillé. Jamais au journal.
- **Export** : résultats de la cohorte en Excel.

### Étape 6 : badges et attestations (lot 3)

- Un badge par niveau validé, affiché dans l'espace client.
- L'attestation PDF quand tous les niveaux sont validés (la ligne est créée automatiquement dans `pc_attestations`), avec le nom du client, le titre du parcours, la date et un QR code menant à une page publique de vérification qui appelle `pc_verifier_attestation`.

### Étape 7 : finitions

- Notifications : prévenir le coach d'une nouvelle demande, et le client d'une décision, par e-mail d'abord, puis par SMS via Twilio si SYNCHRO l'utilise déjà.
- Vérifications : affichage sur téléphone (le public répond surtout sur mobile), contrastes, navigation au clavier, textes en français.
- Mets à jour `integration/PLAN.md` avec ce qui a été fait et ce qui reste.

## Critères d'acceptation

- [ ] Un client rejoint une cohorte avec un code, termine le niveau 1 et voit son profil avec les fiches complètes des styles.
- [ ] Le coach reçoit la demande, refuse avec un commentaire, le client corrige et resoumet, le coach valide.
- [ ] Après validation des 4 niveaux, l'attestation est disponible et son QR code se vérifie publiquement.
- [ ] Les tests d'accès de l'étape 3 passent tous avec des comptes réels.
- [ ] Les fonctionnalités existantes de SYNCHRO marchent comme avant.

## À propos des contenus

Tous les contenus sont originaux. Les modèles de leadership cités (Lewin, Goleman, Blake et Mouton, Hersey et Blanchard, Fiedler, Burns et Bass, Greenleaf, Collins, Heifetz, Kouzes et Posner, Mbigi, Manz) sont présentés avec leurs auteurs ; aucun questionnaire propriétaire n'est reproduit. Ne remplace pas ces contenus par des textes trouvés ailleurs.
