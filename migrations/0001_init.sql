-- SYNCHRO — schéma initial pour Cloudflare D1 (SQLite).
-- Les droits d'accès (qui voit quoi) sont appliqués par le Worker (worker/index.js),
-- pas par la base : aucune route n'accède à une ligne sans avoir vérifié son propriétaire.

create table coaches (
  id text primary key,
  email text not null unique,
  nom text not null default '',
  password_hash text not null,
  created_at text not null
);

create table clients (
  id text primary key,
  coach_id text not null references coaches(id) on delete cascade,
  email text not null unique,
  password_hash text,                         -- null tant que le client n'a pas activé son compte
  nom text not null,
  telephone text not null default '',
  focus text not null default '',
  statut text not null default 'actif' check (statut in ('actif', 'attention', 'pause')),
  prochaine_seance text not null default 'Non planifiée',
  derniere_seance text not null default 'Jamais',
  consent_auto_contact integer not null default 0,
  invited_at text,
  activated_at text,
  created_at text not null
);
create index clients_coach_id_idx on clients (coach_id);

create table tasks (
  id text primary key,
  owner_type text not null check (owner_type in ('coach', 'client')),
  owner_id text not null,
  titre text not null,
  priorite text not null default 'moyenne' check (priorite in ('haute', 'moyenne', 'basse')),
  fait integer not null default 0,
  created_at text not null
);
create index tasks_owner_idx on tasks (owner_type, owner_id);

create table habits (
  id text primary key,
  owner_type text not null check (owner_type in ('coach', 'client')),
  owner_id text not null,
  nom text not null,
  serie integer not null default 0,
  objectif_hebdo integer not null default 5,
  fait_aujourd_hui integer not null default 0,
  couleur text not null default '#6B8F71',
  created_at text not null
);
create index habits_owner_idx on habits (owner_type, owner_id);

-- Note visible par le client ET son coach.
create table client_notes (
  client_id text primary key references clients(id) on delete cascade,
  note_client text not null default '',
  updated_at text not null
);

-- Note privée du coach : le Worker ne la sert jamais au client.
create table coach_client_notes (
  client_id text primary key references clients(id) on delete cascade,
  note_privee text not null default '',
  updated_at text not null
);

create table focus_sessions (
  id text primary key,
  coach_id text not null references coaches(id) on delete cascade,
  date text not null,                         -- AAAA-MM-JJ (UTC)
  duree_minutes integer not null,
  created_at text not null
);
create index focus_sessions_coach_date_idx on focus_sessions (coach_id, date);

-- Sessions de connexion (seul le hash du jeton est stocké).
create table sessions (
  token_hash text primary key,
  role text not null check (role in ('coach', 'client')),
  account_id text not null,
  expires_at text not null,
  created_at text not null
);
create index sessions_account_idx on sessions (account_id);

-- Liens d'invitation / de réinitialisation (seul le hash du jeton est stocké).
create table invitations (
  token_hash text primary key,
  client_id text not null references clients(id) on delete cascade,
  kind text not null check (kind in ('invite', 'reset')),
  expires_at text not null,
  created_at text not null
);
create index invitations_client_idx on invitations (client_id);

-- Anti force brute : tentatives de connexion échouées.
create table login_failures (
  email text not null,
  at text not null
);
create index login_failures_email_idx on login_failures (email, at);

-- tasks / habits sont rattachées par (owner_type, owner_id) sans clé étrangère :
-- ces déclencheurs évitent de laisser des lignes orphelines.
create trigger clients_cleanup after delete on clients
begin
  delete from tasks where owner_type = 'client' and owner_id = old.id;
  delete from habits where owner_type = 'client' and owner_id = old.id;
  delete from sessions where role = 'client' and account_id = old.id;
end;

create trigger coaches_cleanup after delete on coaches
begin
  delete from tasks where owner_type = 'coach' and owner_id = old.id;
  delete from habits where owner_type = 'coach' and owner_id = old.id;
  delete from sessions where role = 'coach' and account_id = old.id;
end;
