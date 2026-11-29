-- Bord de mer 974 — base des membres (Supabase / Postgres). À exécuter en une fois dans SQL Editor.
-- Tout compte créé est « en attente » ; un administrateur le valide depuis l'appli.

create extension if not exists pgcrypto;

-- Profils -----------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  pseudo text check (char_length(pseudo) <= 30),
  approved boolean not null default false,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin insert into public.profiles (id, pseudo) values (new.id, split_part(new.email, '@', 1)); return new; end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.is_member() returns boolean language sql stable security definer set search_path = public as
$$ select coalesce((select approved from public.profiles where id = auth.uid()), false) $$;
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public as
$$ select coalesce((select is_admin from public.profiles where id = auth.uid()), false) $$;

-- Personne ne peut s'auto-valider (l'éditeur SQL, sans utilisateur, reste autorisé)
create or replace function public.protect_profile_flags() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then new.approved := old.approved; new.is_admin := old.is_admin; end if;
  return new;
end $$;
create trigger profiles_protect before update on public.profiles for each row execute function public.protect_profile_flags();

alter table public.profiles enable row level security;
create policy "profils: lecture" on public.profiles for select using (id = auth.uid() or public.is_member());
create policy "profils: mise à jour" on public.profiles for update using (id = auth.uid() or public.is_admin());

-- Sorties (bredouilles comprises) : base de l'indice local -----------------
create table public.sessions (
  id text primary key,
  owner uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  spot_key text not null, spot_name text, lat double precision, lon double precision,
  technique text check (technique in ('surf', 'traine')),
  started_at timestamptz not null, ended_at timestamptz not null,
  wind_kmh numeric, gust_kmh numeric, wind_dir numeric, wind_relation text, wave_m numeric, light text, moon text,
  n_catches int not null default 0,
  created_at timestamptz not null default now(),
  check (ended_at >= started_at)
);
alter table public.sessions enable row level security;
create policy "sorties: lecture propriétaire" on public.sessions for select using (owner = auth.uid());
create policy "sorties: écriture membre" on public.sessions for insert with check (owner = auth.uid() and public.is_member());
create policy "sorties: modif propriétaire" on public.sessions for update using (owner = auth.uid());
create policy "sorties: suppression" on public.sessions for delete using (owner = auth.uid() or public.is_admin());

-- Prises -------------------------------------------------------------------
create table public.catches (
  id text primary key,
  owner uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  session_id text references public.sessions(id) on delete cascade,
  species text not null, weight_kg numeric check (weight_kg >= 0), length_cm numeric check (length_cm >= 0),
  caught_at timestamptz not null, bait text, released boolean not null default false, shared boolean not null default false,
  spot_name text, media_path text, media_type text,
  created_at timestamptz not null default now()
);
alter table public.catches enable row level security;
create policy "prises: lecture" on public.catches for select using (owner = auth.uid() or (shared and public.is_member()));
create policy "prises: écriture membre" on public.catches for insert with check (owner = auth.uid() and public.is_member());
create policy "prises: modif propriétaire" on public.catches for update using (owner = auth.uid());
create policy "prises: suppression" on public.catches for delete using (owner = auth.uid() or public.is_admin());

-- Avis par spot (vent du moment joint) ---------------------------------------
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  author uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  spot_key text not null, spot_name text,
  rating int not null check (rating between 1 and 5),
  body text not null check (char_length(body) between 3 and 600),
  wind_kmh numeric, wind_relation text, wave_m numeric,
  created_at timestamptz not null default now()
);
create index on public.reports (spot_key, created_at desc);
alter table public.reports enable row level security;
create policy "avis: lecture membres" on public.reports for select using (public.is_member());
create policy "avis: écriture membres" on public.reports for insert with check (author = auth.uid() and public.is_member());
create policy "avis: suppression" on public.reports for delete using (author = auth.uid() or public.is_admin());

-- Tchat ----------------------------------------------------------------------
create table public.messages (
  id bigint generated always as identity primary key,
  author uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
alter table public.messages enable row level security;
create policy "tchat: lecture membres" on public.messages for select using (public.is_member());
create policy "tchat: écriture membres" on public.messages for insert with check (author = auth.uid() and public.is_member());
create policy "tchat: suppression" on public.messages for delete using (author = auth.uid() or public.is_admin());
alter publication supabase_realtime add table public.messages;

-- Tendances collectives : prises par heure de pêche, par catégorie de conditions.
-- Agrégats anonymes (aucune sortie individuelle exposée) ; réservé aux membres.
create or replace function public.insights_data()
returns table (dim text, label text, sessions bigint, hours numeric, catches bigint, cpue numeric)
language sql stable security definer set search_path = public as $$
  with s as (
    select n_catches, greatest(extract(epoch from (ended_at - started_at)) / 3600, 0.25) as h,
      case when wind_kmh is null then null when wind_kmh < 10 then 'Vent < 10 km/h' when wind_kmh < 18 then 'Vent 10–18 km/h' when wind_kmh < 25 then 'Vent 18–25 km/h' else 'Vent > 25 km/h' end as vent,
      case wind_relation when 'mer' then 'Vent de mer' when 'travers-mer' then 'Travers mer' when 'travers' then 'Vent de travers' when 'travers-terre' then 'Travers terre' when 'terre' then 'Vent de terre' end as orientation,
      case light when 'aube' then 'Aube' when 'crepuscule' then 'Crépuscule' when 'nuit' then 'Nuit' when 'jour' then 'Journée' when 'midi' then 'Plein soleil' end as moment,
      case when wave_m is null then null when wave_m < 0.5 then 'Mer < 0,5 m' when wave_m < 1.5 then 'Mer 0,5–1,5 m' else 'Mer > 1,5 m' end as mer
    from public.sessions where public.is_member()
  ), u as (
    select 'vent' dim, vent label, n_catches, h from s union all
    select 'orientation', orientation, n_catches, h from s union all
    select 'moment', moment, n_catches, h from s union all
    select 'mer', mer, n_catches, h from s union all
    select 'total', 'Toutes sorties', n_catches, h from s
  )
  select dim, label, count(*), round(sum(h), 1), sum(n_catches), round(sum(n_catches) / nullif(sum(h), 0), 3)
  from u where label is not null group by dim, label
$$;
create or replace view public.insights with (security_invoker = true) as select * from public.insights_data();
grant select on public.insights to authenticated;

-- Stockage des photos / vidéos ----------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit) values ('media', 'media', false, 52428800) on conflict (id) do nothing;
create policy "media: envoi membre" on storage.objects for insert with check (bucket_id = 'media' and public.is_member() and (storage.foldername(name))[1] = auth.uid()::text);
create policy "media: mise à jour" on storage.objects for update using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "media: lecture membres" on storage.objects for select using (bucket_id = 'media' and public.is_member());
create policy "media: suppression" on storage.objects for delete using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);

-- Après votre première connexion depuis l'appli, devenez administrateur :
-- update public.profiles set approved = true, is_admin = true where id = (select id from auth.users where email = 'votre@email.fr');
