-- Demandes de diagnostic envoyées depuis le site public.
-- Lues et suivies par le cabinet dans la console (rôle consultant).
create table demandes (
  id text primary key,
  profil text not null check (profil in ('entreprise', 'solo')),
  nom text not null,
  entreprise text not null default '',        -- vide pour un entrepreneur solo
  fonction text not null default '',
  telephone text not null default '',
  email text not null default '',
  domaines text not null default '[]',        -- liste JSON des domaines cochés
  message text not null default '',
  statut text not null default 'nouvelle' check (statut in ('nouvelle', 'contactee', 'accompagnee', 'classee')),
  note text not null default '',              -- note interne du cabinet
  created_at text not null,
  updated_at text not null
);
create index demandes_statut_idx on demandes (statut, created_at);
