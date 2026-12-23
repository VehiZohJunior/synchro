-- Conversation entre un client et son consultant (remplace la case unique « client_notes », laissée en place).
-- supprime = 1 : message retiré par son auteur (le texte est effacé, la bulle « message supprimé » reste).
create table messages (
  id text primary key,
  client_id text not null references clients(id) on delete cascade,
  auteur text not null check (auteur in ('client', 'coach')),
  texte text not null default '',
  supprime integer not null default 0,
  created_at text not null
);
create index messages_client_idx on messages (client_id, created_at);

-- Jusqu'où chacun a lu la conversation (sert aux « non lus » et au « lu » sous les messages envoyés).
create table messages_lus (
  client_id text not null references clients(id) on delete cascade,
  lecteur text not null check (lecteur in ('client', 'coach')),
  lu_jusqua text not null,
  primary key (client_id, lecteur)
);
