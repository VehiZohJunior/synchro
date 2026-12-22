-- Tour de contrôle (console dev) : mise en veille d'un compte client et suivi technique.
-- Un client en veille ne peut plus se connecter ; ses données sont conservées.
alter table clients add column en_veille integer not null default 0;
alter table clients add column veille_motif text not null default '';   -- note interne, jamais montrée au client
alter table clients add column veille_depuis text;
alter table clients add column derniere_connexion text;
