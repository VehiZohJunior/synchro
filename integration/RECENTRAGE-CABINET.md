# Recentrage de SYNCHRO : cabinet de structuration et de productivité

Décidé par le fondateur le 21 décembre 2026.

## Nouvelle ligne

SYNCHRO est un **cabinet de structuration, d'organisation, de planification et de productivité**
pour les **entreprises** et les **entrepreneurs**.

- Domaines : organisation, structuration, fonctionnement, productivité, comptabilité, gestion,
  stratégies de repositionnement, crises internes.
- Deux publics :
  - **Entreprise** : un seul compte, celui du dirigeant (ou de l'interlocuteur principal).
  - **Entrepreneur solo** : suivi **personnel et confidentiel**. Son entreprise n'est pas impliquée
    et aucun nom d'entreprise n'est demandé.
- Méthode : diagnostic → plan d'action → accompagnement → résultats mesurés.

## Décisions (21 décembre 2026)

| Question | Choix |
|---|---|
| Accès « Entreprise » | le dirigeant seul (collaborateurs possibles plus tard) |
| Console du cabinet | le fondateur seul pour l'instant (prête pour plusieurs consultants : chacun ne voit que ses dossiers) |
| Parcours de leadership | gardé comme **une offre** parmi d'autres (dirigeants et managers) |
| Titre affiché | **Consultant** (« Votre consultant SYNCHRO ») |

## Ordre de construction (un élément à la fois, validé avant le suivant)

1. **Site public** : présentation du cabinet, domaines, les deux publics, méthode, confidentialité,
   formulaire « Demander un diagnostic » (enregistré dans la base) et liste des demandes dans la console.
   Le site reste non indexé tant que le fondateur n'a pas validé les textes.
2. **Console du cabinet** : vocabulaire « consultant », fiche client Entreprise / Entrepreneur solo,
   domaines concernés, diagnostic initial (moteur de questionnaires réutilisé), plan d'action
   (actions, responsable, échéance), séances et comptes rendus, indicateurs avant/après.
3. **Espace client** : diagnostic, plan d'action à cocher, prochaines séances, progrès.

On garde tout ce qui existe déjà et qui est sécurisé : comptes, invitations, règles d'accès,
questionnaires, tests.

## À fournir par le fondateur

- Numéro WhatsApp et email du cabinet à afficher (rien n'est inventé en attendant).
- Validation des textes du site et de la page Confidentialité.

## Avancement

- **Étape 1 (site public) : construite le 21 décembre 2026**, vérifiée en local.
  - `/` = site du cabinet ; l'application est sur `/espace` (les liens d'activation `/activer` et `/verifier/CODE` ne changent pas).
  - Formulaire → table `demandes` (migration 0004) → onglet « Demandes » de la console (statut, note interne, WhatsApp, appel, email).
  - Écrans de connexion passés au vocabulaire « consultant ». Page Confidentialité mise à jour.
  - Tests : demandes 28/28, sécurité 55/55, Parcours 80/80, attaques 47/47.
  - **EN LIGNE le 21 décembre 2026** sur https://synchro-coaching.pages.dev (sauvegarde de la base faite avant, table `demandes` ajoutée, 210/210 contrôles en ligne, données de test supprimées).
  - Logo : mention « Coaching privé » retirée, cadre refermé (accord du fondateur).
  - À valider par le fondateur : textes, coordonnées (WhatsApp, email).
- **Étape 2 (console du cabinet) : construite le 22 décembre 2026**, vérifiée en local, PAS ENCORE EN LIGNE.
  - Migration 0005 : fiche client Entreprise / Entrepreneur solo (entreprise, fonction, secteur, domaines, date de début, demande d'origine) + tables `actions`, `seances`, `diagnostics`, `indicateurs`, `mesures`.
  - API `worker/dossiers.js` : plan d'action, séances (met à jour « prochaine / dernière séance »), diagnostics (partagés ou privés), indicateurs + mesures, aperçu de la console.
  - Menu : Tableau de bord, Demandes, Dossiers clients, Relances, Programme Leadership ; « Mon organisation » (tâches, habitudes, focus) à part.
  - Demande du site → bouton « Créer le dossier client » (pré-rempli, la demande passe en « accompagnée »).
  - Dossier : Synthèse, Diagnostic (niveaux à bulle, avant / après), Plan d'action (à faire / en cours / fait, retards), Séances (compte rendu), Résultats (indicateurs, courbe, % vers la cible).
  - Tests : dossiers 74/74 + les 4 autres suites (210) au vert.
  - Reste pour l'étape 3 : l'espace client doit afficher le plan d'action, les séances, les diagnostics partagés et les indicateurs (aujourd'hui il montre encore les anciennes tâches et habitudes).
- **Restructuration en deux mondes : construite le 22 décembre 2026**, vérifiée en local, PAS ENCORE EN LIGNE (demande du fondateur).
  - **MON ESPACE PERSO** (`/espace`, le client seul) : Accueil, Mon plan d'action (le client fait avancer ses actions), Mes séances (comptes rendus), Mon diagnostic (seulement ce qui est partagé, avant / après), Mes résultats (repères chiffrés, courbe), Programme Leadership, Écrire à mon consultant, Mon compte (téléphone, accord de contact, mot de passe). Remplace l'ancien tableau de bord (tâches / habitudes).
  - **TOUR DE CONTRÔLE** (`/tour-de-controle`, le fondateur seul, adresse affichée nulle part) : **Espace admin** (tableau de bord, demandes, dossiers, nouveau « Résultats clients », relances, Leadership, Mon organisation, voir l'espace d'un client en lecture seule) et **Console dev** (état du système ; fiche technique de chaque client : débloquer, déconnecter partout, réparer, modifier nom / email / téléphone, mettre en veille / sortir de veille, supprimer avec le nom exact).
  - Secret : plus de carte « Espace consultant » ni de lien dans le pied du site ; écrans de la tour chargés à part (un client ne les télécharge jamais) ; un client qui tape l'adresse voit le site ; chaque porte refuse les comptes de l'autre espace ; `noindex` sur les espaces privés ; l'API dev répond 404 à un client.
  - Migration 0006 : `en_veille`, `veille_motif`, `veille_depuis`, `derniere_connexion`.
  - Tests : tour 51/51 + les 5 autres suites (284) = 335/335 au vert.

