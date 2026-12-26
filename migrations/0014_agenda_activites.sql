-- MON ESPACE PERSO — Mon agenda : les activités datées que le client note pour ne pas les oublier.
-- Les rappels s'affichent dans l'appli (en retard / aujourd'hui / à venir) ; dates en heure d'Abidjan (= UTC), AAAA-MM-JJ.
-- id : identifiant créé par l'appareil (comme les lignes de fiches), pour un enregistrement sans doublon même hors réseau.
-- rappel_jours_avant : combien de jours avant la date l'activité remonte dans les rappels (0 = le jour même).
-- auteur : qui a noté l'activité. Le client ne gère que les siennes ; le consultant les voit en lecture.
create table activites (
  id text primary key,
  client_id text not null references clients(id) on delete cascade,
  titre text not null,
  date text not null,
  heure text,
  note text not null default '',
  rappel_jours_avant integer not null default 0 check (rappel_jours_avant in (0, 1, 3, 7)),
  statut text not null default 'a_faire' check (statut in ('a_faire', 'fait')),
  fait_le text,
  auteur text not null default 'client' check (auteur in ('client', 'coach')),
  created_at text not null,
  updated_at text not null
);
create index activites_idx on activites (client_id, date);
