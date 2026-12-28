-- MON ESPACE PERSO — Mon agenda : activités récurrentes (chaque semaine / chaque mois).
-- Une activité qui se répète crée à l'avance de vraies occurrences (une ligne par date),
-- toutes reliées par le même serie_id. Chaque occurrence reste une activité normale :
-- rappels, notifications, « marquer comme fait » et accueil fonctionnent sans changement.
-- serie_id : nul pour une activité ponctuelle ; identique pour toutes les occurrences d'une série.
alter table activites add column serie_id text;
create index activites_serie_idx on activites (client_id, serie_id);
