-- Auto-inscription du client depuis l'appli.
-- validation : 'en_attente' tant que la tour de contrôle n'a pas accepté le compte ; 'accepte' sinon.
--   Les dossiers existants et ceux créés par le consultant sont 'accepte' d'office.
-- inscription_message : ce que le client écrit librement sur ses besoins au moment de s'inscrire.
alter table clients add column validation text not null default 'accepte' check (validation in ('en_attente', 'accepte'));
alter table clients add column inscription_message text not null default '';
