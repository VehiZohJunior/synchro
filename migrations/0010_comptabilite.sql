-- Ma comptabilité : journal de gestion du client (rempli par le client et/ou son consultant).
-- compta_elements : un enregistrement par mouvement d'argent, créance/dette, ou opportunité.
--   coll = 'mouvement' | 'engagement' | 'opportunite' ; valeurs = JSON validé par shared/compta.js.
--   id = identifiant créé par l'appareil (renvoi sans doublon, saisie sans réseau).
-- compta_depart : l'argent disponible au départ (espèces, Mobile Money, banque) et sa date.
-- Les bilans (jour, semaine coupée au mois, mois, trimestre civil, année) sont calculés, jamais stockés.
create table compta_elements (
  id text primary key,
  client_id text not null references clients(id) on delete cascade,
  coll text not null check (coll in ('mouvement', 'engagement', 'opportunite')),
  valeurs text not null,
  auteur text not null check (auteur in ('client', 'coach')),
  created_at text not null,
  updated_at text not null
);
create index compta_elements_client_idx on compta_elements (client_id, coll);

create table compta_depart (
  client_id text primary key references clients(id) on delete cascade,
  valeurs text not null,
  auteur text not null check (auteur in ('client', 'coach')),
  updated_at text not null
);
