-- Repères chiffrés notés par le client lui-même.
-- rythme : à quelle fréquence le chiffre doit être noté (chaque semaine ou chaque mois), choisi par le consultant.
-- auteur : qui a noté le chiffre. Le client ne corrige ou ne supprime que ses propres chiffres.
alter table indicateurs add column rythme text not null default 'mois' check (rythme in ('semaine', 'mois'));
alter table mesures add column auteur text not null default 'coach' check (auteur in ('coach', 'client'));
