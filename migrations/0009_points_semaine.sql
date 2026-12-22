-- Point de la semaine : chaque client fait son point (ouvert du vendredi au dimanche soir, heure d'Abidjan = UTC).
-- semaine = date du lundi (AAAA-MM-JJ). Un seul point par client et par semaine.
-- actions : JSON [{ action_id, titre, statut, pourquoi }] — le statut est aussi reporté dans le plan d'action.
-- priorites : JSON [texte, texte, texte]. reponse : quelques mots du consultant, lus par le client.
create table points_semaine (
  client_id text not null references clients(id) on delete cascade,
  semaine text not null,
  statut text not null default 'brouillon' check (statut in ('brouillon', 'envoye')),
  meteo text not null default '' check (meteo in ('', 'bonne', 'moyenne', 'difficile')),
  actions text not null default '[]',
  reussite text not null default '',
  blocage text not null default '',
  priorites text not null default '[]',
  question text not null default '',
  envoye_le text,
  reponse text not null default '',
  reponse_le text,
  created_at text not null,
  updated_at text not null,
  primary key (client_id, semaine)
);
