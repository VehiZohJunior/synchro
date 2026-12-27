-- SYNCHRO — abonnements aux notifications push (Mon agenda, rappels « appli fermée »).
-- Un appareil abonné par client ; l'identifiant = empreinte SHA-256 de l'endpoint (pas de doublon).
create table if not exists push_abonnements (
  id text primary key,
  client_id text not null,
  endpoint text not null,
  p256dh text,
  auth text,
  created_at text not null,
  updated_at text not null
);
create index if not exists idx_push_abonnements_client on push_abonnements (client_id);
