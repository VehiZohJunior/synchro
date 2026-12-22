-- Fiches outils remplies sur le téléphone (ou en séance par le consultant).
-- fiches_lignes : une ligne de tableau (partie = 'ligne') ou un formulaire rempli (partie = 'exemplaire').
--   L'identifiant est créé par l'appareil : une saisie faite sans réseau peut être renvoyée sans doublon.
-- fiches_saisies : le reste de la fiche (blancs complétés, cellules de grille, cases cochées), en un document JSON.
-- Le contenu des fiches (colonnes, champs…) est dans shared/modules.js ; les règles dans shared/fiches.js.

create table fiches_lignes (
  id text primary key,
  client_id text not null references clients(id) on delete cascade,
  module text not null,
  fiche text not null,
  partie text not null check (partie in ('ligne', 'exemplaire')),
  valeurs text not null default '{}',
  auteur text not null check (auteur in ('client', 'coach')),
  created_at text not null,
  updated_at text not null
);
create index fiches_lignes_idx on fiches_lignes (client_id, module, fiche);

create table fiches_saisies (
  client_id text not null references clients(id) on delete cascade,
  module text not null,
  fiche text not null,
  document text not null default '{}',
  auteur text not null check (auteur in ('client', 'coach')),
  updated_at text not null,
  primary key (client_id, module, fiche)
);
