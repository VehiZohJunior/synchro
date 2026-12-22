-- Console du cabinet : dossier client (Entreprise / Entrepreneur solo), diagnostic,
-- plan d'action, séances, indicateurs de résultats.
-- Droits : le consultant propriétaire du client lit et écrit tout ; le client lit son dossier
-- (diagnostics seulement s'ils sont partagés) et peut changer le statut de ses actions.

alter table clients add column profil text not null default 'solo' check (profil in ('entreprise', 'solo'));
alter table clients add column entreprise text not null default '';   -- toujours vide pour un solo
alter table clients add column fonction text not null default '';
alter table clients add column secteur text not null default '';
alter table clients add column domaines text not null default '[]';   -- liste JSON
alter table clients add column date_debut text not null default '';   -- AAAA-MM-JJ
alter table clients add column demande_id text;                       -- demande d'origine (site)

create table actions (
  id text primary key,
  client_id text not null references clients(id) on delete cascade,
  titre text not null,
  domaine text not null default '',
  responsable text not null default 'client' check (responsable in ('client', 'consultant', 'ensemble')),
  echeance text not null default '',                                  -- AAAA-MM-JJ ou vide
  priorite text not null default 'moyenne' check (priorite in ('haute', 'moyenne', 'basse')),
  statut text not null default 'a_faire' check (statut in ('a_faire', 'en_cours', 'fait')),
  commentaire text not null default '',
  created_at text not null,
  updated_at text not null,
  done_at text
);
create index actions_client_idx on actions (client_id, statut);

create table seances (
  id text primary key,
  client_id text not null references clients(id) on delete cascade,
  debut text not null,                                                -- AAAA-MM-JJTHH:MM (heure d'Abidjan)
  duree_min integer not null default 60,
  mode text not null default 'presentiel' check (mode in ('presentiel', 'visio', 'telephone')),
  objet text not null default '',
  statut text not null default 'prevue' check (statut in ('prevue', 'faite', 'annulee')),
  compte_rendu text not null default '',                              -- partagé avec le client
  created_at text not null,
  updated_at text not null
);
create index seances_client_idx on seances (client_id, debut);

create table diagnostics (
  id text primary key,
  client_id text not null references clients(id) on delete cascade,
  titre text not null,
  date text not null,                                                 -- AAAA-MM-JJ
  evaluations text not null default '{}',                             -- JSON { domaine: { note: 1..5, constat: "" } }
  synthese text not null default '',
  partage integer not null default 0,                                 -- 1 = visible par le client
  created_at text not null,
  updated_at text not null
);
create index diagnostics_client_idx on diagnostics (client_id, date);

create table indicateurs (
  id text primary key,
  client_id text not null references clients(id) on delete cascade,
  nom text not null,
  unite text not null default '',
  sens text not null default 'hausse' check (sens in ('hausse', 'baisse')),
  valeur_depart real not null,
  valeur_cible real,
  created_at text not null
);
create index indicateurs_client_idx on indicateurs (client_id);

create table mesures (
  id text primary key,
  indicateur_id text not null references indicateurs(id) on delete cascade,
  date text not null,                                                 -- AAAA-MM-JJ
  valeur real not null,
  note text not null default '',
  created_at text not null
);
create index mesures_indicateur_idx on mesures (indicateur_id, date);
