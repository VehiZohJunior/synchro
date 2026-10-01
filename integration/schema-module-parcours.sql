-- =====================================================================
-- Module Parcours (questionnaires, profils, validations) pour SYNCHRO
-- Base : Supabase (PostgreSQL 15+). Toutes les tables sont préfixées pc_
-- pour ne jamais entrer en collision avec les tables existantes de SYNCHRO.
--
-- Rôles :
--   coach  = l'utilisateur qui crée une cohorte (anciennement « formateur »)
--   client = l'utilisateur inscrit dans une cohorte (anciennement « participant »)
-- Les identifiants d'utilisateurs pointent vers auth.users(id).
-- Si SYNCHRO a déjà une table de profils coach/client, Claude Code adapte
-- ces références (voir CONSIGNE-CLAUDE-CODE.md, étape 2).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. Contenus (lecture pour tous les utilisateurs connectés,
--    écriture réservée au rôle service / administrateur)
-- ---------------------------------------------------------------------

create table if not exists pc_familles_styles (
  id        int primary key,
  titre     text not null,
  module    text
);

create table if not exists pc_fiches_styles (
  id            text primary key,
  numero        int  not null unique,
  famille_id    int  not null references pc_familles_styles(id),
  nom           text not null,
  auteurs       text,
  description   text not null,
  avantages     text not null,
  inconvenients text not null,
  suggestions   text not null
);

create table if not exists pc_questionnaires (
  id                 text primary key,
  titre              text not null,
  type               text not null check (type in ('profil', 'quiz')),
  version            int  not null default 1,
  description        text,
  consigne           text,
  echelle            jsonb,            -- [{valeur, libelle}] ; null pour un quiz
  rendu              text not null default 'barres' check (rendu in ('barres', 'radar', 'deux_axes', 'score')),
  melanger_questions boolean not null default true,
  seuils             jsonb not null default '{}'::jsonb
);

create table if not exists pc_dimensions (
  id               text primary key,
  questionnaire_id text not null references pc_questionnaires(id) on delete cascade,
  cle              text not null,
  nom              text not null,
  ordre            int  not null,
  fiche_id         text references pc_fiches_styles(id),
  unique (questionnaire_id, cle)
);

create table if not exists pc_questions (
  id               text primary key,
  questionnaire_id text not null references pc_questionnaires(id) on delete cascade,
  ordre            int  not null,
  texte            text not null,
  dimension_id     text references pc_dimensions(id),
  inverse          boolean not null default false,
  options          jsonb,      -- quiz : liste des choix
  bonne_reponse    int,        -- quiz : index (0-based) du bon choix
  explication      text        -- quiz : affichée après la réponse
);

create table if not exists pc_parcours (
  id          text primary key,
  titre       text not null,
  description text,
  statut      text not null default 'brouillon' check (statut in ('brouillon', 'publie', 'archive')),
  ordre       int  not null default 1
);

create table if not exists pc_niveaux (
  id          text primary key,
  parcours_id text not null references pc_parcours(id) on delete cascade,
  numero      int  not null,
  titre       text not null,
  sous_titre  text,
  unique (parcours_id, numero)
);

create table if not exists pc_activites (
  id               text primary key,
  niveau_id        text not null references pc_niveaux(id) on delete cascade,
  ordre            int  not null,
  type             text not null check (type in ('lecture', 'questionnaire', 'quiz', 'reflexion')),
  titre            text not null,
  info             text,
  obligatoire      boolean not null default true,
  questionnaire_id text references pc_questionnaires(id),
  contenu          jsonb not null default '{}'::jsonb   -- lecture : {paragraphes} ; reflexion : {champs, prive}
);

-- ---------------------------------------------------------------------
-- 2. Données d'accompagnement (coach, clients, réponses, validations)
-- ---------------------------------------------------------------------

create table if not exists pc_cohortes (
  id          uuid primary key default gen_random_uuid(),
  coach_id    uuid not null references auth.users(id) on delete cascade,
  parcours_id text not null references pc_parcours(id),
  nom         text not null,
  code_acces  text not null unique,
  created_at  timestamptz not null default now()
);

create table if not exists pc_inscriptions (
  id          uuid primary key default gen_random_uuid(),
  cohorte_id  uuid not null references pc_cohortes(id) on delete cascade,
  client_id   uuid not null references auth.users(id) on delete cascade,
  nom_affiche text not null,           -- nom imprimé sur l'attestation
  created_at  timestamptz not null default now(),
  unique (cohorte_id, client_id)
);

create table if not exists pc_progression (
  inscription_id uuid not null references pc_inscriptions(id) on delete cascade,
  activite_id    text not null references pc_activites(id),
  fait_le        timestamptz not null default now(),
  primary key (inscription_id, activite_id)
);

create table if not exists pc_passations (
  id               uuid primary key default gen_random_uuid(),
  inscription_id   uuid not null references pc_inscriptions(id) on delete cascade,
  questionnaire_id text not null references pc_questionnaires(id),
  version          int  not null,
  debut            timestamptz not null default now(),
  fin              timestamptz
);

create table if not exists pc_reponses_items (
  passation_id uuid not null references pc_passations(id) on delete cascade,
  question_id  text not null references pc_questions(id),
  valeur       int  not null,           -- profil : point de l'échelle ; quiz : index du choix
  repondu_le   timestamptz not null default now(),
  primary key (passation_id, question_id)
);

create table if not exists pc_resultats (
  passation_id     uuid primary key references pc_passations(id) on delete cascade,
  inscription_id   uuid not null references pc_inscriptions(id) on delete cascade,
  questionnaire_id text not null references pc_questionnaires(id),
  scores           jsonb not null,      -- {cle_dimension: score} ; quiz : {bonnes: n, total: n}
  dominants        text[] not null default '{}',
  calcule_le       timestamptz not null default now()
);

-- Réflexions personnelles : visibles par le client seul, jamais par le coach.
create table if not exists pc_journal (
  inscription_id uuid not null references pc_inscriptions(id) on delete cascade,
  activite_id    text not null references pc_activites(id),
  contenu        jsonb not null default '{}'::jsonb,
  maj_le         timestamptz not null default now(),
  primary key (inscription_id, activite_id)
);

create table if not exists pc_validations (
  id             uuid primary key default gen_random_uuid(),
  inscription_id uuid not null references pc_inscriptions(id) on delete cascade,
  niveau_id      text not null references pc_niveaux(id),
  statut         text not null check (statut in ('en_attente', 'validee', 'a_reprendre')),
  commentaire    text,
  soumise_le     timestamptz not null default now(),
  decidee_le     timestamptz,
  decidee_par    uuid references auth.users(id),
  unique (inscription_id, niveau_id)
);

create table if not exists pc_attestations (
  id                uuid primary key default gen_random_uuid(),
  inscription_id    uuid not null unique references pc_inscriptions(id) on delete cascade,
  code_verification text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
  delivree_le       timestamptz not null default now()
);

create index if not exists pc_inscriptions_client_idx on pc_inscriptions (client_id);
create index if not exists pc_cohortes_coach_idx      on pc_cohortes (coach_id);
create index if not exists pc_passations_insc_idx     on pc_passations (inscription_id);
create index if not exists pc_validations_statut_idx  on pc_validations (statut);

-- ---------------------------------------------------------------------
-- 3. Fonctions d'aide aux règles d'accès (security definer pour éviter
--    la récursion entre les politiques de cohortes et d'inscriptions)
-- ---------------------------------------------------------------------

create or replace function pc_est_mon_inscription(p_inscription uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from pc_inscriptions i where i.id = p_inscription and i.client_id = auth.uid());
$$;

create or replace function pc_est_coach_de_inscription(p_inscription uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from pc_inscriptions i join pc_cohortes c on c.id = i.cohorte_id
                 where i.id = p_inscription and c.coach_id = auth.uid());
$$;

create or replace function pc_est_inscrit_cohorte(p_cohorte uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from pc_inscriptions i where i.cohorte_id = p_cohorte and i.client_id = auth.uid());
$$;

create or replace function pc_inscription_de_passation(p_passation uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select inscription_id from pc_passations where id = p_passation;
$$;

-- ---------------------------------------------------------------------
-- 4. Actions métier (toutes les écritures sensibles passent par ici)
-- ---------------------------------------------------------------------

-- Le client rejoint une cohorte avec le code donné par son coach.
create or replace function pc_rejoindre_cohorte(p_code text, p_nom text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_cohorte uuid; v_insc uuid;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  if coalesce(trim(p_nom), '') = '' then raise exception 'Le nom est obligatoire'; end if;
  select id into v_cohorte from pc_cohortes where code_acces = upper(trim(p_code));
  if v_cohorte is null then raise exception 'Code de cohorte inconnu'; end if;
  insert into pc_inscriptions (cohorte_id, client_id, nom_affiche)
  values (v_cohorte, auth.uid(), trim(p_nom))
  on conflict (cohorte_id, client_id) do update set nom_affiche = excluded.nom_affiche
  returning id into v_insc;
  return v_insc;
end $$;

-- Calcule et enregistre le résultat d'une passation terminée.
create or replace function pc_calculer_resultat(p_passation uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_pass pc_passations%rowtype; v_q pc_questionnaires%rowtype;
  v_scores jsonb := '{}'::jsonb; v_dom text[] := '{}';
  v_min int; v_max int; v_nb_q int; v_nb_r int; v_bonnes int; r record;
begin
  select * into v_pass from pc_passations where id = p_passation;
  if v_pass.id is null or not pc_est_mon_inscription(v_pass.inscription_id) then
    raise exception 'Passation introuvable';
  end if;
  select * into v_q from pc_questionnaires where id = v_pass.questionnaire_id;
  select count(*) into v_nb_q from pc_questions where questionnaire_id = v_q.id;
  select count(*) into v_nb_r from pc_reponses_items where passation_id = p_passation;
  if v_nb_r < v_nb_q then raise exception 'Il reste % question(s) sans réponse', v_nb_q - v_nb_r; end if;

  if v_q.type = 'quiz' then
    select count(*) into v_bonnes from pc_reponses_items ri join pc_questions qq on qq.id = ri.question_id
      where ri.passation_id = p_passation and ri.valeur = qq.bonne_reponse;
    v_scores := jsonb_build_object('bonnes', v_bonnes, 'total', v_nb_q);
  else
    select min((e->>'valeur')::int), max((e->>'valeur')::int) into v_min, v_max
      from jsonb_array_elements(v_q.echelle) e;
    for r in
      select d.cle, sum(case when qq.inverse then v_min + v_max - ri.valeur else ri.valeur end) as score
      from pc_dimensions d
      join pc_questions qq on qq.dimension_id = d.id
      join pc_reponses_items ri on ri.question_id = qq.id and ri.passation_id = p_passation
      where d.questionnaire_id = v_q.id
      group by d.cle
    loop
      v_scores := v_scores || jsonb_build_object(r.cle, r.score);
      if (v_q.seuils ? 'dominant_min') and r.score >= (v_q.seuils->>'dominant_min')::int then
        v_dom := array_append(v_dom, r.cle);
      end if;
    end loop;
  end if;

  update pc_passations set fin = now() where id = p_passation;
  insert into pc_resultats (passation_id, inscription_id, questionnaire_id, scores, dominants)
  values (p_passation, v_pass.inscription_id, v_q.id, v_scores, v_dom)
  on conflict (passation_id) do update set scores = excluded.scores, dominants = excluded.dominants, calcule_le = now();
  return jsonb_build_object('scores', v_scores, 'dominants', v_dom);
end $$;

-- Le client soumet un niveau dont toutes les activités obligatoires sont faites.
create or replace function pc_soumettre_niveau(p_inscription uuid, p_niveau text)
returns void language plpgsql security definer set search_path = public as $$
declare v_manquantes int; v_statut text;
begin
  if not pc_est_mon_inscription(p_inscription) then raise exception 'Inscription introuvable'; end if;
  select count(*) into v_manquantes from pc_activites a
    where a.niveau_id = p_niveau and a.obligatoire
      and not exists (select 1 from pc_progression p where p.inscription_id = p_inscription and p.activite_id = a.id);
  if v_manquantes > 0 then raise exception 'Il reste % activité(s) à terminer', v_manquantes; end if;
  select statut into v_statut from pc_validations where inscription_id = p_inscription and niveau_id = p_niveau;
  if v_statut in ('en_attente', 'validee') then raise exception 'Ce niveau est déjà soumis ou validé'; end if;
  insert into pc_validations (inscription_id, niveau_id, statut)
  values (p_inscription, p_niveau, 'en_attente')
  on conflict (inscription_id, niveau_id) do update
    set statut = 'en_attente', commentaire = null, soumise_le = now(), decidee_le = null, decidee_par = null;
end $$;

-- Le coach valide ou renvoie un niveau ; l'attestation est créée quand tout le parcours est validé.
create or replace function pc_decider_validation(p_validation uuid, p_valider boolean, p_commentaire text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_val pc_validations%rowtype; v_restants int;
begin
  select * into v_val from pc_validations where id = p_validation;
  if v_val.id is null or not pc_est_coach_de_inscription(v_val.inscription_id) then
    raise exception 'Demande introuvable';
  end if;
  if v_val.statut <> 'en_attente' then raise exception 'Cette demande a déjà été traitée'; end if;
  if not p_valider and coalesce(trim(p_commentaire), '') = '' then
    raise exception 'Un commentaire est obligatoire pour demander de reprendre un niveau';
  end if;
  update pc_validations
     set statut = case when p_valider then 'validee' else 'a_reprendre' end,
         commentaire = nullif(trim(p_commentaire), ''), decidee_le = now(), decidee_par = auth.uid()
   where id = p_validation;

  if p_valider then
    select count(*) into v_restants
      from pc_niveaux n
      join pc_cohortes c on c.parcours_id = n.parcours_id
      join pc_inscriptions i on i.cohorte_id = c.id and i.id = v_val.inscription_id
      where not exists (select 1 from pc_validations v where v.inscription_id = i.id and v.niveau_id = n.id and v.statut = 'validee');
    if v_restants = 0 then
      insert into pc_attestations (inscription_id) values (v_val.inscription_id) on conflict (inscription_id) do nothing;
    end if;
  end if;
end $$;

-- Vérification publique d'une attestation (code QR) : ne révèle que le strict nécessaire.
create or replace function pc_verifier_attestation(p_code text)
returns table (nom text, parcours text, delivree_le timestamptz)
language sql stable security definer set search_path = public as $$
  select i.nom_affiche, p.titre, a.delivree_le
  from pc_attestations a
  join pc_inscriptions i on i.id = a.inscription_id
  join pc_cohortes c on c.id = i.cohorte_id
  join pc_parcours p on p.id = c.parcours_id
  where a.code_verification = upper(trim(p_code));
$$;

-- ---------------------------------------------------------------------
-- 5. Règles d'accès (RLS)
-- ---------------------------------------------------------------------

alter table pc_familles_styles enable row level security;
alter table pc_fiches_styles   enable row level security;
alter table pc_questionnaires  enable row level security;
alter table pc_dimensions      enable row level security;
alter table pc_questions       enable row level security;
alter table pc_parcours        enable row level security;
alter table pc_niveaux         enable row level security;
alter table pc_activites       enable row level security;
alter table pc_cohortes        enable row level security;
alter table pc_inscriptions    enable row level security;
alter table pc_progression     enable row level security;
alter table pc_passations      enable row level security;
alter table pc_reponses_items  enable row level security;
alter table pc_resultats       enable row level security;
alter table pc_journal         enable row level security;
alter table pc_validations     enable row level security;
alter table pc_attestations    enable row level security;

-- Contenus : lecture pour tout utilisateur connecté.
-- Note : la colonne bonne_reponse est lisible ; c'est acceptable pour un quiz
-- formatif. Pour un quiz noté, déplacer la correction dans une fonction serveur.
drop policy if exists pc_lecture on pc_familles_styles; create policy pc_lecture on pc_familles_styles for select to authenticated using (true);
drop policy if exists pc_lecture on pc_fiches_styles;   create policy pc_lecture on pc_fiches_styles   for select to authenticated using (true);
drop policy if exists pc_lecture on pc_questionnaires;  create policy pc_lecture on pc_questionnaires  for select to authenticated using (true);
drop policy if exists pc_lecture on pc_dimensions;      create policy pc_lecture on pc_dimensions      for select to authenticated using (true);
drop policy if exists pc_lecture on pc_questions;       create policy pc_lecture on pc_questions       for select to authenticated using (true);
drop policy if exists pc_lecture on pc_parcours;        create policy pc_lecture on pc_parcours        for select to authenticated using (statut = 'publie');
drop policy if exists pc_lecture on pc_niveaux;         create policy pc_lecture on pc_niveaux         for select to authenticated using (true);
drop policy if exists pc_lecture on pc_activites;       create policy pc_lecture on pc_activites       for select to authenticated using (true);

-- Cohortes : le coach gère les siennes ; le client voit celles où il est inscrit.
drop policy if exists pc_coach_gere on pc_cohortes;
create policy pc_coach_gere on pc_cohortes for all to authenticated
  using (coach_id = auth.uid()) with check (coach_id = auth.uid());
drop policy if exists pc_client_voit on pc_cohortes;
create policy pc_client_voit on pc_cohortes for select to authenticated
  using (pc_est_inscrit_cohorte(id));

-- Inscriptions : création via pc_rejoindre_cohorte ; lecture par le client et son coach.
drop policy if exists pc_lecture on pc_inscriptions;
create policy pc_lecture on pc_inscriptions for select to authenticated
  using (client_id = auth.uid() or pc_est_coach_de_inscription(id));
drop policy if exists pc_client_renomme on pc_inscriptions;
create policy pc_client_renomme on pc_inscriptions for update to authenticated
  using (client_id = auth.uid()) with check (client_id = auth.uid());

-- Progression, passations, résultats : écriture par le client, lecture par le client et son coach.
drop policy if exists pc_lecture on pc_progression;
create policy pc_lecture on pc_progression for select to authenticated
  using (pc_est_mon_inscription(inscription_id) or pc_est_coach_de_inscription(inscription_id));
drop policy if exists pc_client_ecrit on pc_progression;
create policy pc_client_ecrit on pc_progression for insert to authenticated
  with check (pc_est_mon_inscription(inscription_id));
drop policy if exists pc_client_efface on pc_progression;
create policy pc_client_efface on pc_progression for delete to authenticated
  using (pc_est_mon_inscription(inscription_id));

drop policy if exists pc_lecture on pc_passations;
create policy pc_lecture on pc_passations for select to authenticated
  using (pc_est_mon_inscription(inscription_id) or pc_est_coach_de_inscription(inscription_id));
drop policy if exists pc_client_ecrit on pc_passations;
create policy pc_client_ecrit on pc_passations for insert to authenticated
  with check (pc_est_mon_inscription(inscription_id));

drop policy if exists pc_lecture on pc_reponses_items;
create policy pc_lecture on pc_reponses_items for select to authenticated
  using (pc_est_mon_inscription(pc_inscription_de_passation(passation_id))
         or pc_est_coach_de_inscription(pc_inscription_de_passation(passation_id)));
drop policy if exists pc_client_ecrit on pc_reponses_items;
create policy pc_client_ecrit on pc_reponses_items for insert to authenticated
  with check (pc_est_mon_inscription(pc_inscription_de_passation(passation_id)));
drop policy if exists pc_client_modifie on pc_reponses_items;
create policy pc_client_modifie on pc_reponses_items for update to authenticated
  using (pc_est_mon_inscription(pc_inscription_de_passation(passation_id)))
  with check (pc_est_mon_inscription(pc_inscription_de_passation(passation_id)));

-- Résultats : écrits uniquement par pc_calculer_resultat.
drop policy if exists pc_lecture on pc_resultats;
create policy pc_lecture on pc_resultats for select to authenticated
  using (pc_est_mon_inscription(inscription_id) or pc_est_coach_de_inscription(inscription_id));

-- Journal : strictement privé au client.
drop policy if exists pc_client_seul on pc_journal;
create policy pc_client_seul on pc_journal for all to authenticated
  using (pc_est_mon_inscription(inscription_id)) with check (pc_est_mon_inscription(inscription_id));

-- Validations : lecture par le client et son coach ; écriture via les fonctions.
drop policy if exists pc_lecture on pc_validations;
create policy pc_lecture on pc_validations for select to authenticated
  using (pc_est_mon_inscription(inscription_id) or pc_est_coach_de_inscription(inscription_id));

-- Attestations : lecture par le client et son coach ; création par pc_decider_validation.
drop policy if exists pc_lecture on pc_attestations;
create policy pc_lecture on pc_attestations for select to authenticated
  using (pc_est_mon_inscription(inscription_id) or pc_est_coach_de_inscription(inscription_id));

-- ---------------------------------------------------------------------
-- 6. Droits d'exécution des fonctions
-- ---------------------------------------------------------------------
revoke all on function pc_rejoindre_cohorte(text, text)            from public;
revoke all on function pc_calculer_resultat(uuid)                  from public;
revoke all on function pc_soumettre_niveau(uuid, text)             from public;
revoke all on function pc_decider_validation(uuid, boolean, text)  from public;
grant execute on function pc_rejoindre_cohorte(text, text)           to authenticated;
grant execute on function pc_calculer_resultat(uuid)                 to authenticated;
grant execute on function pc_soumettre_niveau(uuid, text)            to authenticated;
grant execute on function pc_decider_validation(uuid, boolean, text) to authenticated;
grant execute on function pc_verifier_attestation(text)              to anon, authenticated;
