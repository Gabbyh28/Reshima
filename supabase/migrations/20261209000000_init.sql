-- פתק: households, members, lists, items, product memory, invites.
-- Every row belongs to one household; RLS lets members see and change only their household.
-- Rows keep client-generated UUIDs, `updated_at` is set by the server (sync catch-up key),
-- and deletions are soft (`deleted_at`) so other devices learn about them.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- tables

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'הבית שלנו' check (char_length(name) between 1 and 60),
  department_order text[] not null default '{}',
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  ink_color text not null default 'blue'
    check (ink_color in ('blue', 'green', 'purple', 'sepia', 'teal', 'black')),
  household_id uuid references public.households (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_household_idx on public.profiles (household_id);

create table public.household_invites (
  code text primary key check (code ~ '^[A-Z2-9]{6}$'),
  household_id uuid not null references public.households (id) on delete cascade,
  created_by uuid references auth.users (id) on delete set null,
  expires_at timestamptz not null default now() + interval '7 days',
  created_at timestamptz not null default now()
);
create index household_invites_household_idx on public.household_invites (household_id);

create table public.lists (
  id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  is_default boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index lists_sync_idx on public.lists (household_id, updated_at);

create table public.items (
  id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  list_id uuid not null references public.lists (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  quantity numeric(7, 2) not null check (quantity > 0 and quantity < 100000),
  unit text not null check (unit in ('unit', 'kg', 'gram', 'liter', 'pack', 'tray')),
  department text not null check (department in (
    'produce', 'dairy', 'meat', 'fish', 'bakery', 'dryGoods', 'canned', 'frozen',
    'drinks', 'snacks', 'cleaning', 'hygiene', 'baby', 'pets', 'other')),
  status text not null default 'toBuy' check (status in ('toBuy', 'bought', 'missing')),
  added_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index items_sync_idx on public.items (household_id, updated_at);
create index items_list_idx on public.items (list_id);

create table public.product_memory (
  household_id uuid not null references public.households (id) on delete cascade,
  key text not null check (char_length(key) between 1 and 80),
  department text,
  unit text,
  times_added integer not null default 0,
  last_added_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (household_id, key)
);
create index product_memory_sync_idx on public.product_memory (household_id, updated_at);

-- Idempotency for operations that are not naturally idempotent (quantity deltas).
create table public.applied_ops (
  op_id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  applied_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- server-owned timestamps

create function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  -- clock_timestamp(): distinct per row even inside one transaction.
  new.updated_at := clock_timestamp();
  return new;
end $$;

create trigger households_touch before insert or update on public.households
  for each row execute function public.touch_updated_at();
create trigger profiles_touch before insert or update on public.profiles
  for each row execute function public.touch_updated_at();
create trigger lists_touch before insert or update on public.lists
  for each row execute function public.touch_updated_at();
create trigger items_touch before insert or update on public.items
  for each row execute function public.touch_updated_at();
create trigger product_memory_touch before insert or update on public.product_memory
  for each row execute function public.touch_updated_at();

-- Clients may not move rows between households or rewrite authorship.
create function public.items_guard() returns trigger
language plpgsql as $$
begin
  if tg_op = 'UPDATE' then
    new.household_id := old.household_id;
    new.added_by := old.added_by;
    new.created_at := old.created_at;
  else
    new.added_by := coalesce(new.added_by, auth.uid());
  end if;
  new.updated_by := auth.uid();
  return new;
end $$;
create trigger items_guard before insert or update on public.items
  for each row execute function public.items_guard();

create function public.lists_guard() returns trigger
language plpgsql as $$
begin
  new.household_id := old.household_id;
  new.created_at := old.created_at;
  return new;
end $$;
create trigger lists_guard before update on public.lists
  for each row execute function public.lists_guard();

-- ---------------------------------------------------------------- helpers

-- The caller's household. SECURITY DEFINER so policies on profiles can use it without recursion.
create function public.my_household() returns uuid
language sql stable security definer set search_path = '' as $$
  select household_id from public.profiles where id = auth.uid()
$$;

-- ---------------------------------------------------------------- row level security

alter table public.households enable row level security;
alter table public.profiles enable row level security;
alter table public.household_invites enable row level security;
alter table public.lists enable row level security;
alter table public.items enable row level security;
alter table public.product_memory enable row level security;
alter table public.applied_ops enable row level security;

create policy households_select on public.households for select to authenticated
  using (id = public.my_household());
create policy households_update on public.households for update to authenticated
  using (id = public.my_household()) with check (id = public.my_household());

-- Members see each other (name and ink); everyone edits only their own profile.
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or household_id = public.my_household());
create policy profiles_insert on public.profiles for insert to authenticated
  with check (id = auth.uid() and household_id is null);
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid())
  -- Joining and leaving go through the RPCs below, never a direct update.
  with check (id = auth.uid() and household_id is not distinct from public.my_household());

create policy invites_select on public.household_invites for select to authenticated
  using (household_id = public.my_household());

create policy lists_all on public.lists for all to authenticated
  using (household_id = public.my_household()) with check (household_id = public.my_household());
create policy items_all on public.items for all to authenticated
  using (household_id = public.my_household()) with check (household_id = public.my_household());
create policy product_memory_all on public.product_memory for all to authenticated
  using (household_id = public.my_household()) with check (household_id = public.my_household());
-- applied_ops: no policies; only the SECURITY DEFINER functions touch it.

-- ---------------------------------------------------------------- RPCs

-- Creates a household for the caller (leaving any previous one) and returns its id.
create function public.create_household(household_name text default 'הבית שלנו')
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  new_id uuid;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '28000'; end if;
  if not exists (select 1 from public.profiles where id = auth.uid()) then
    raise exception 'profile missing' using errcode = 'P0002';
  end if;
  insert into public.households (name, created_by) values (household_name, auth.uid())
    returning id into new_id;
  update public.profiles set household_id = new_id where id = auth.uid();
  return new_id;
end $$;

-- A short code (no 0/O/1/I) that lets someone join the caller's household for 7 days.
create function public.create_invite() returns text
language plpgsql security definer set search_path = '' as $$
declare
  household uuid := public.my_household();
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  candidate text;
begin
  if household is null then raise exception 'no household' using errcode = 'P0002'; end if;
  -- Reuse a fresh code rather than piling them up.
  select code into candidate from public.household_invites
    where household_id = household and expires_at > now() + interval '1 day'
    order by created_at desc limit 1;
  if candidate is not null then return candidate; end if;
  loop
    candidate := '';
    for i in 1..6 loop
      candidate := candidate || substr(alphabet, 1 + (get_byte(extensions.gen_random_bytes(1), 0) % 32), 1);
    end loop;
    begin
      insert into public.household_invites (code, household_id, created_by)
        values (candidate, household, auth.uid());
      return candidate;
    exception when unique_violation then
      -- try another code
    end;
  end loop;
end $$;

-- Joins the household behind an invite code (leaving the current one). Returns its id.
create function public.join_household(invite_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  household uuid;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '28000'; end if;
  select household_id into household from public.household_invites
    where code = upper(trim(invite_code)) and expires_at > now();
  if household is null then raise exception 'invalid or expired code' using errcode = 'P0002'; end if;
  update public.profiles set household_id = household where id = auth.uid();
  if not found then raise exception 'profile missing' using errcode = 'P0002'; end if;
  return household;
end $$;

create function public.leave_household() returns void
language sql security definer set search_path = '' as $$
  update public.profiles set household_id = null where id = auth.uid()
$$;

-- Adds `delta` to an item's quantity exactly once per `op_id`, so two phones adding at the same
-- time both count, and a retried request does not count twice. Returns the new quantity.
create function public.increment_qty(op_id uuid, item_id uuid, delta numeric)
returns numeric language plpgsql security definer set search_path = '' as $$
declare
  household uuid := public.my_household();
  result numeric;
begin
  if household is null then raise exception 'no household' using errcode = 'P0002'; end if;
  insert into public.applied_ops (op_id, household_id) values (op_id, household)
    on conflict do nothing;
  if not found then
    select quantity into result from public.items where id = item_id and household_id = household;
    return result;
  end if;
  update public.items
    set quantity = greatest(0.01, least(99999, quantity + delta)), updated_by = auth.uid()
    where id = item_id and household_id = household
    returning quantity into result;
  return result;
end $$;

revoke all on function public.create_household(text) from public, anon;
revoke all on function public.create_invite() from public, anon;
revoke all on function public.join_household(text) from public, anon;
revoke all on function public.leave_household() from public, anon;
revoke all on function public.increment_qty(uuid, uuid, numeric) from public, anon;
revoke all on function public.my_household() from public, anon;
grant execute on function public.create_household(text) to authenticated;
grant execute on function public.create_invite() to authenticated;
grant execute on function public.join_household(text) to authenticated;
grant execute on function public.leave_household() to authenticated;
grant execute on function public.increment_qty(uuid, uuid, numeric) to authenticated;
grant execute on function public.my_household() to authenticated;

-- ---------------------------------------------------------------- realtime

alter publication supabase_realtime add table public.items, public.lists, public.profiles;
