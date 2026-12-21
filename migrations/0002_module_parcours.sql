-- SYNCHRO — Module Parcours (questionnaires, profils, validations, attestations)
-- Version Cloudflare D1 (SQLite) du schéma d'integration/schema-module-parcours.sql.
-- Les droits d'accès et les calculs (rejoindre une cohorte, résultat, soumission,
-- décision du coach) sont dans worker/parcours.js.
-- Les colonnes « json » sont stockées en texte (JSON validé par la base).

-- ============================================================
-- 1. Contenus (identiques pour tous, chargés par la migration 0003)
-- ============================================================

create table pc_familles_styles (
  id     integer primary key,
  titre  text not null,
  module text
);

create table pc_fiches_styles (
  id            text primary key,
  numero        integer not null unique,
  famille_id    integer not null references pc_familles_styles(id),
  nom           text not null,
  auteurs       text,
  description   text not null,
  avantages     text not null,
  inconvenients text not null,
  suggestions   text not null
);

create table pc_questionnaires (
  id                 text primary key,
  titre              text not null,
  type               text not null check (type in ('profil', 'quiz')),
  version            integer not null default 1,
  description        text,
  consigne           text,
  echelle            text check (echelle is null or json_valid(echelle)),
  rendu              text not null default 'barres' check (rendu in ('barres', 'radar', 'deux_axes', 'score')),
  melanger_questions integer not null default 1,
  seuils             text not null default '{}' check (json_valid(seuils))
);

create table pc_dimensions (
  id               text primary key,
  questionnaire_id text not null references pc_questionnaires(id) on delete cascade,
  cle              text not null,
  nom              text not null,
  ordre            integer not null,
  fiche_id         text references pc_fiches_styles(id),
  unique (questionnaire_id, cle)
);

create table pc_questions (
  id               text primary key,
  questionnaire_id text not null references pc_questionnaires(id) on delete cascade,
  ordre            integer not null,
  texte            text not null,
  dimension_id     text references pc_dimensions(id),
  inverse          integer not null default 0,
  options          text check (options is null or json_valid(options)),
  bonne_reponse    integer,
  explication      text
);

create table pc_parcours (
  id          text primary key,
  titre       text not null,
  description text,
  statut      text not null default 'brouillon' check (statut in ('brouillon', 'publie', 'archive')),
  ordre       integer not null default 1
);

create table pc_niveaux (
  id          text primary key,
  parcours_id text not null references pc_parcours(id) on delete cascade,
  numero      integer not null,
  titre       text not null,
  sous_titre  text,
  unique (parcours_id, numero)
);

create table pc_activites (
  id               text primary key,
  niveau_id        text not null references pc_niveaux(id) on delete cascade,
  ordre            integer not null,
  type             text not null check (type in ('lecture', 'questionnaire', 'quiz', 'reflexion')),
  titre            text not null,
  info             text,
  obligatoire      integer not null default 1,
  questionnaire_id text references pc_questionnaires(id),
  contenu          text not null default '{}' check (json_valid(contenu))
);

-- ============================================================
-- 2. Données d'accompagnement
-- pc_cohortes.coach_id -> coaches ; pc_inscriptions.client_id -> clients.
-- ============================================================

create table pc_cohortes (
  id          text primary key,
  coach_id    text not null references coaches(id) on delete cascade,
  parcours_id text not null references pc_parcours(id),
  nom         text not null,
  code_acces  text not null unique,
  created_at  text not null
);

create table pc_inscriptions (
  id          text primary key,
  cohorte_id  text not null references pc_cohortes(id) on delete cascade,
  client_id   text not null references clients(id) on delete cascade,
  nom_affiche text not null,
  created_at  text not null,
  unique (cohorte_id, client_id)
);

create table pc_progression (
  inscription_id text not null references pc_inscriptions(id) on delete cascade,
  activite_id    text not null references pc_activites(id),
  fait_le        text not null,
  primary key (inscription_id, activite_id)
);

create table pc_passations (
  id               text primary key,
  inscription_id   text not null references pc_inscriptions(id) on delete cascade,
  questionnaire_id text not null references pc_questionnaires(id),
  version          integer not null,
  debut            text not null,
  fin              text
);

create table pc_reponses_items (
  passation_id text not null references pc_passations(id) on delete cascade,
  question_id  text not null references pc_questions(id),
  valeur       integer not null,
  repondu_le   text not null,
  primary key (passation_id, question_id)
);

create table pc_resultats (
  passation_id     text primary key references pc_passations(id) on delete cascade,
  inscription_id   text not null references pc_inscriptions(id) on delete cascade,
  questionnaire_id text not null references pc_questionnaires(id),
  scores           text not null check (json_valid(scores)),
  dominants        text not null default '[]' check (json_valid(dominants)),
  calcule_le       text not null
);

-- Réflexions personnelles : le Worker ne les sert qu'au client concerné, jamais au coach.
create table pc_journal (
  inscription_id text not null references pc_inscriptions(id) on delete cascade,
  activite_id    text not null references pc_activites(id),
  contenu        text not null default '{}' check (json_valid(contenu)),
  maj_le         text not null,
  primary key (inscription_id, activite_id)
);

create table pc_validations (
  id             text primary key,
  inscription_id text not null references pc_inscriptions(id) on delete cascade,
  niveau_id      text not null references pc_niveaux(id),
  statut         text not null check (statut in ('en_attente', 'validee', 'a_reprendre')),
  commentaire    text,
  soumise_le     text not null,
  decidee_le     text,
  decidee_par    text references coaches(id),
  unique (inscription_id, niveau_id)
);

create table pc_attestations (
  id                text primary key,
  inscription_id    text not null unique references pc_inscriptions(id) on delete cascade,
  code_verification text not null unique,
  delivree_le       text not null
);

create index pc_inscriptions_client_idx on pc_inscriptions (client_id);
create index pc_cohortes_coach_idx      on pc_cohortes (coach_id);
create index pc_passations_insc_idx     on pc_passations (inscription_id);
create index pc_validations_statut_idx  on pc_validations (statut);
