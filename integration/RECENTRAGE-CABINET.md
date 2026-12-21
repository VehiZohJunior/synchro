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
