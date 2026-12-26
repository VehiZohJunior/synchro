-- MON DIAGNOSTIC — Diagnostic express : le client s'auto-évalue, entreprise par entreprise.
-- Un client peut avoir plusieurs entreprises : chaque entreprise a son propre diagnostic (et, ensuite, son plan).
-- id : identifiant créé par l'appareil, pour un enregistrement sans doublon même hors réseau (comme l'agenda).
-- entreprise : le nom de l'entreprise concernée, saisi par le client.
-- reponses : JSON { cle_de_cause : "oui" | "parfois" | "non" } pour les 15 causes (voir shared/diagnostic.js).
-- La note et le plan se recalculent toujours depuis ces réponses : rien de figé n'est stocké.
create table diagnostics_auto (
  id text primary key,
  client_id text not null references clients(id) on delete cascade,
  entreprise text not null,
  reponses text not null,
  created_at text not null,
  updated_at text not null
);
create index diagnostics_auto_idx on diagnostics_auto (client_id, created_at);
