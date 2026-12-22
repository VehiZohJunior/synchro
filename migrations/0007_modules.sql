-- Modules d'accompagnement (transformation) : un module lancé pour un client crée
-- ses actions datées ; ses questionnaires deviennent des diagnostics ; ses repères deviennent
-- des indicateurs. Le contenu des modules est dans shared/modules.js.

create table modules_client (
  id text primary key,
  client_id text not null references clients(id) on delete cascade,
  module text not null,
  lance_le text not null,                                             -- AAAA-MM-JJ
  statut text not null default 'en_cours' check (statut in ('en_cours', 'termine')),
  created_at text not null,
  updated_at text not null,
  unique (client_id, module)
);
create index modules_client_idx on modules_client (client_id);

alter table actions add column module text not null default '';
alter table diagnostics add column module text not null default '';
alter table diagnostics add column reponses text not null default '{}';  -- JSON { q1: "oui" | "parfois" | "non" }
alter table indicateurs add column module text not null default '';
alter table indicateurs add column repere text not null default '';
