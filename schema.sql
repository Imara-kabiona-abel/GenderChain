-- =====================================================================
-- GenderChain RDC : schéma Supabase (comptes, articles, audience, certificats)
-- À exécuter une fois : Supabase > SQL Editor > New query > Run.
-- Principe : tout est fermé par défaut (Row Level Security). Le public ne peut
-- lire que les articles publiés ; l'audience et les certificats passent par des
-- fonctions contrôlées ; l'administration exige le rôle 'admin'.
-- =====================================================================

-- ---------- Profils et rôles ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text check (char_length(full_name) <= 80),
  role text not null default 'member' check (role in ('member','admin')),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create or replace function public.is_admin() returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
$$;

create policy "profil : lire le sien (ou admin)" on public.profiles for select
  using (id = auth.uid() or public.is_admin());
create policy "profil : modifier le sien" on public.profiles for update
  using (id = auth.uid()) with check (id = auth.uid());
-- Un membre ne peut JAMAIS changer son rôle : seule la colonne full_name est modifiable.
revoke update on public.profiles from anon, authenticated;
grant update (full_name) on public.profiles to authenticated;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 80));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Articles et mises à jour ----------
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,80}$'),
  title text not null check (char_length(title) between 3 and 140),
  excerpt text check (char_length(excerpt) <= 300),
  body text not null check (char_length(body) <= 20000),
  cover_url text check (cover_url is null or cover_url ~ '^https://'),
  category text not null default 'actualite' check (category in ('article','actualite','evenement')),
  published boolean not null default false,
  published_at timestamptz,
  author_id uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.posts enable row level security;
create policy "posts : lecture publique des articles publiés" on public.posts for select
  using (published = true or public.is_admin());
create policy "posts : écriture réservée à l'admin" on public.posts for all
  using (public.is_admin()) with check (public.is_admin());

-- ---------- Audience anonyme (sans cookie, sans adresse IP) ----------
create table public.visits (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  path text not null check (char_length(path) <= 200),
  ref_host text check (char_length(ref_host) <= 100),
  sid text not null check (char_length(sid) between 16 and 40),
  lang text check (lang in ('fr','en')),
  device text check (device in ('mobile','desktop'))
);
alter table public.visits enable row level security;
revoke all on public.visits from anon, authenticated;   -- aucune lecture/écriture directe

create or replace function public.log_visit(p_path text, p_ref text, p_sid text, p_lang text, p_device text)
returns void language sql security definer set search_path = public as $$
  insert into public.visits (path, ref_host, sid, lang, device)
  values (left(p_path, 200), nullif(left(p_ref, 100), ''), p_sid,
          case when p_lang in ('fr','en') then p_lang end,
          case when p_device in ('mobile','desktop') then p_device end)
$$;
revoke all on function public.log_visit(text, text, text, text, text) from public;
grant execute on function public.log_visit(text, text, text, text, text) to anon, authenticated;

create or replace function public.admin_stats(p_days int default 30) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  since timestamptz := now() - make_interval(days => greatest(1, least(p_days, 365)));
  today0 timestamptz := (date_trunc('day', now() at time zone 'Africa/Lubumbashi')) at time zone 'Africa/Lubumbashi';
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'totals',  (select jsonb_build_object('views', count(*), 'sessions', count(distinct sid)) from public.visits where created_at >= since),
    'today',   (select jsonb_build_object('views', count(*), 'sessions', count(distinct sid)) from public.visits where created_at >= today0),
    'daily',   coalesce((select jsonb_agg(jsonb_build_object('d', d, 'views', v, 'sessions', s) order by d)
                 from (select to_char(date_trunc('day', created_at at time zone 'Africa/Lubumbashi'), 'YYYY-MM-DD') d, count(*) v, count(distinct sid) s
                       from public.visits where created_at >= since group by 1) t), '[]'::jsonb),
    'pages',   coalesce((select jsonb_agg(jsonb_build_object('k', path, 'v', v) order by v desc)
                 from (select path, count(*) v from public.visits where created_at >= since group by path order by v desc limit 10) t), '[]'::jsonb),
    'refs',    coalesce((select jsonb_agg(jsonb_build_object('k', ref_host, 'v', v) order by v desc)
                 from (select ref_host, count(*) v from public.visits where created_at >= since and ref_host is not null group by ref_host order by v desc limit 10) t), '[]'::jsonb),
    'devices', coalesce((select jsonb_agg(jsonb_build_object('k', coalesce(device,'?'), 'v', v) order by v desc)
                 from (select device, count(*) v from public.visits where created_at >= since group by device) t), '[]'::jsonb),
    'accounts', (select count(*) from public.profiles)
  );
end $$;
revoke all on function public.admin_stats(int) from public;
grant execute on function public.admin_stats(int) to authenticated;

-- ---------- Certificats vérifiables ancrés sur Cardano ----------
create table public.anchors (
  id uuid primary key default gen_random_uuid(),
  root text not null check (root ~ '^[0-9a-f]{64}$'),
  n int not null check (n > 0),
  leaves jsonb not null,
  tx_hash text check (tx_hash is null or tx_hash ~ '^[0-9a-f]{64}$'),
  network text not null check (network in ('preprod','mainnet')),
  created_at timestamptz not null default now()
);
create table public.certificates (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^GC-[A-Z0-9]{10}$'),
  holder_name text not null check (char_length(holder_name) between 2 and 100),
  holder_email text check (holder_email is null or holder_email ~* '^[^@[:space:]]+@[^@[:space:]]+$'),
  kind text not null check (kind in ('volontariat','formation','atelier')),
  title text not null check (char_length(title) between 3 and 140),
  issued_on date not null,
  issuer text not null default 'GenderChain RDC',
  hash text not null check (hash ~ '^[0-9a-f]{64}$'),
  batch_id uuid references public.anchors(id),
  created_at timestamptz not null default now()
);
alter table public.anchors enable row level security;
alter table public.certificates enable row level security;
create policy "ancres : admin" on public.anchors for all using (public.is_admin()) with check (public.is_admin());
create policy "certificats : admin" on public.certificates for all using (public.is_admin()) with check (public.is_admin());
create policy "certificats : le titulaire lit les siens" on public.certificates for select to authenticated
  using (holder_email is not null and lower(holder_email) = lower(coalesce(auth.jwt() ->> 'email', '')));

-- Un certificat ancré et une ancre sont figés : même l'admin ne peut plus les modifier ou les supprimer.
create or replace function public.guard_certificates() returns trigger language plpgsql as $$
begin
  if old.batch_id is not null then raise exception 'certificat ancré : modification interdite'; end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
create trigger guard_certificates before update or delete on public.certificates
  for each row execute function public.guard_certificates();

create or replace function public.guard_anchors() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then raise exception 'ancre : suppression interdite'; end if;
  if old.tx_hash is not null or new.root <> old.root or new.leaves <> old.leaves or new.n <> old.n then
    raise exception 'ancre : modification interdite';
  end if;
  return new;
end $$;
create trigger guard_anchors before update or delete on public.anchors
  for each row execute function public.guard_anchors();

create or replace function public.verify_certificate(p_code text) returns jsonb
language sql security definer stable set search_path = public as $$
  select coalesce((
    select jsonb_build_object(
      'code', c.code, 'holder_name', c.holder_name, 'kind', c.kind, 'title', c.title,
      'issued_on', c.issued_on, 'issuer', c.issuer, 'hash', c.hash,
      'anchor', case when a.id is null then null else jsonb_build_object(
        'root', a.root, 'n', a.n, 'leaves', a.leaves, 'tx_hash', a.tx_hash, 'network', a.network, 'created_at', a.created_at) end)
    from public.certificates c left join public.anchors a on a.id = c.batch_id
    where c.code = upper(trim(p_code))
  ), jsonb_build_object('error', 'not_found'))
$$;
revoke all on function public.verify_certificate(text) from public;
grant execute on function public.verify_certificate(text) to anon, authenticated;

-- ---------- Premier administrateur ----------
-- 1) Créez votre compte sur le site, confirmez l'e-mail.
-- 2) Puis exécutez UNE fois (en remplaçant l'adresse) :
-- update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'VOTRE_EMAIL');
