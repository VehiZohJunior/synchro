-- SYNCHRO — schéma initial + RLS
-- À exécuter dans Supabase Dashboard > SQL Editor (ou via `supabase db push`).

create extension if not exists "pgcrypto";

-- ============================================================
-- NETTOYAGE (rend ce script rejouable sans risque sur un projet
-- neuf : si un essai précédent a échoué à mi-chemin, on repart propre).
-- ============================================================
drop trigger if exists on_auth_user_created on auth.users;
drop trigger if exists trg_guard_client_self_update on public.clients;
drop table if exists public.focus_sessions cascade;
drop table if exists public.coach_client_notes cascade;
drop table if exists public.client_notes cascade;
drop table if exists public.habits cascade;
drop table if exists public.tasks cascade;
drop table if exists public.clients cascade;
drop table if exists public.coaches cascade;
drop function if exists public.handle_new_auth_user() cascade;
drop function if exists public.guard_client_self_update() cascade;
drop function if exists public.is_client_self(uuid) cascade;
drop function if exists public.is_client_coach(uuid) cascade;

-- ============================================================
-- TABLES
-- ============================================================

create table public.coaches (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  nom text default '',
  created_at timestamptz not null default now()
);

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.coaches(id) on delete cascade,
  user_id uuid unique references auth.users(id) on delete set null,
  nom text not null,
  email text not null,
  telephone text default '',
  focus text default '',
  statut text not null default 'actif' check (statut in ('actif', 'attention', 'pause')),
  prochaine_seance text default 'Non planifiée',
  derniere_seance text default 'Jamais',
  consent_auto_contact boolean not null default false,
  invited_at timestamptz,
  activated_at timestamptz,
  created_at timestamptz not null default now()
);
create index clients_coach_id_idx on public.clients (coach_id);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  owner_type text not null check (owner_type in ('coach', 'client')),
  owner_id uuid not null,
  titre text not null,
  priorite text not null default 'moyenne' check (priorite in ('haute', 'moyenne', 'basse')),
  fait boolean not null default false,
  created_at timestamptz not null default now()
);
create index tasks_owner_idx on public.tasks (owner_type, owner_id);

create table public.habits (
  id uuid primary key default gen_random_uuid(),
  owner_type text not null check (owner_type in ('coach', 'client')),
  owner_id uuid not null,
  nom text not null,
  serie integer not null default 0,
  objectif_hebdo integer not null default 5,
  fait_aujourd_hui boolean not null default false,
  couleur text default '#6B8F71',
  created_at timestamptz not null default now()
);
create index habits_owner_idx on public.habits (owner_type, owner_id);

-- Notes visibles par le client ET son coach.
create table public.client_notes (
  client_id uuid primary key references public.clients(id) on delete cascade,
  note_client text default '',
  updated_at timestamptz not null default now()
);

-- Notes privées du coach : JAMAIS accessibles au client (aucune policy
-- de lecture pour lui plus bas -> RLS bloque tout accès par défaut).
create table public.coach_client_notes (
  client_id uuid primary key references public.clients(id) on delete cascade,
  note_privee text default '',
  updated_at timestamptz not null default now()
);

create table public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.coaches(id) on delete cascade,
  date date not null default current_date,
  duree_minutes integer not null,
  created_at timestamptz not null default now()
);

-- ============================================================
-- HELPERS
-- ============================================================

create or replace function public.is_client_self(p_client_id uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.clients c
    where c.id = p_client_id and c.user_id = auth.uid()
  );
$$;

create or replace function public.is_client_coach(p_client_id uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.clients c
    where c.id = p_client_id and c.coach_id = auth.uid()
  );
$$;

-- Provisionne automatiquement la ligne coaches (inscription directe)
-- ou relie le compte client fraîchement activé à sa ligne clients.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql security definer set search_path = public, auth as $$
declare
  v_role text := new.raw_user_meta_data->>'role';
  v_client_id uuid;
begin
  if v_role = 'coach' then
    insert into public.coaches (id, email, nom)
    values (new.id, new.email, coalesce(new.raw_user_meta_data->>'nom', ''))
    on conflict (id) do nothing;
  elsif v_role = 'client' and (new.raw_user_meta_data ? 'client_id') then
    v_client_id := (new.raw_user_meta_data->>'client_id')::uuid;
    update public.clients
       set user_id = new.id, activated_at = now()
     where id = v_client_id and user_id is null;
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- Un client authentifié ne peut modifier que son téléphone et son
-- consentement RGPD sur sa propre ligne ; tout le reste reste piloté
-- par le coach.
create or replace function public.guard_client_self_update()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() = old.user_id and auth.uid() is distinct from old.coach_id then
    if new.coach_id is distinct from old.coach_id
       or new.user_id is distinct from old.user_id
       or new.nom is distinct from old.nom
       or new.focus is distinct from old.focus
       or new.statut is distinct from old.statut
       or new.prochaine_seance is distinct from old.prochaine_seance
       or new.derniere_seance is distinct from old.derniere_seance
    then
      raise exception 'Un client ne peut modifier que son téléphone et son consentement.';
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_guard_client_self_update
  before update on public.clients
  for each row execute function public.guard_client_self_update();

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

alter table public.coaches enable row level security;
alter table public.clients enable row level security;
alter table public.tasks enable row level security;
alter table public.habits enable row level security;
alter table public.client_notes enable row level security;
alter table public.coach_client_notes enable row level security;
alter table public.focus_sessions enable row level security;

-- coaches : chacun ne voit / modifie que sa propre ligne.
create policy "coach reads own row" on public.coaches
  for select using (id = auth.uid());
create policy "coach inserts own row" on public.coaches
  for insert with check (id = auth.uid());
create policy "coach updates own row" on public.coaches
  for update using (id = auth.uid()) with check (id = auth.uid());

-- clients : le coach voit/gère tous ses clients ; le client ne voit
-- que sa propre ligne (et ne peut la modifier que via le trigger ci-dessus).
create policy "coach manages own clients" on public.clients
  for all using (coach_id = auth.uid()) with check (coach_id = auth.uid());
create policy "client reads own row" on public.clients
  for select using (user_id = auth.uid());
create policy "client updates own row" on public.clients
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- tasks / habits : accès si (a) ce sont les tâches privées du coach,
-- ou (b) ce sont les tâches d'un client et l'appelant est soit ce
-- client, soit son coach.
create policy "coach manages own private tasks" on public.tasks
  for all
  using (owner_type = 'coach' and owner_id = auth.uid())
  with check (owner_type = 'coach' and owner_id = auth.uid());
create policy "client and coach manage client tasks" on public.tasks
  for all
  using (owner_type = 'client' and (public.is_client_self(owner_id) or public.is_client_coach(owner_id)))
  with check (owner_type = 'client' and (public.is_client_self(owner_id) or public.is_client_coach(owner_id)));

create policy "coach manages own private habits" on public.habits
  for all
  using (owner_type = 'coach' and owner_id = auth.uid())
  with check (owner_type = 'coach' and owner_id = auth.uid());
create policy "client and coach manage client habits" on public.habits
  for all
  using (owner_type = 'client' and (public.is_client_self(owner_id) or public.is_client_coach(owner_id)))
  with check (owner_type = 'client' and (public.is_client_self(owner_id) or public.is_client_coach(owner_id)));

-- client_notes : visibles par le client concerné et son coach.
create policy "client and coach manage client_notes" on public.client_notes
  for all
  using (public.is_client_self(client_id) or public.is_client_coach(client_id))
  with check (public.is_client_self(client_id) or public.is_client_coach(client_id));

-- coach_client_notes : AUCUNE policy pour le client -> invisible pour lui.
create policy "coach manages private notes" on public.coach_client_notes
  for all
  using (public.is_client_coach(client_id))
  with check (public.is_client_coach(client_id));

-- focus_sessions : strictement privé au coach.
create policy "coach manages own focus sessions" on public.focus_sessions
  for all using (coach_id = auth.uid()) with check (coach_id = auth.uid());
