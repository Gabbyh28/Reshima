-- Stage 6: staples, purchase history for smart suggestions, and the archive of finished trips.

-- ---------------------------------------------------------------- product memory

alter table public.product_memory
  add column display_name text check (display_name is null or char_length(display_name) between 1 and 80),
  add column is_staple boolean not null default false,
  add column staple_quantity numeric(7, 2)
    check (staple_quantity is null or (staple_quantity > 0 and staple_quantity < 100000)),
  -- When the product was crossed out as bought, oldest first (the client keeps the last 12).
  add column purchases timestamptz[] not null default '{}' check (cardinality(purchases) <= 24),
  add column snoozed_until timestamptz,
  add column never_suggest boolean not null default false;

-- ---------------------------------------------------------------- archive

create table public.shopping_trips (
  id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  -- No foreign key: an old note stays readable after its list is deleted.
  list_id uuid not null,
  list_name text not null check (char_length(list_name) between 1 and 40),
  finished_by uuid references auth.users (id) on delete set null,
  finished_at timestamptz not null,
  -- {"bought": [...], "missing": [...]}; validated by the client on the way in and out.
  items jsonb not null check (jsonb_typeof(items) = 'object' and pg_column_size(items) < 200000),
  updated_at timestamptz not null default now()
);
create index shopping_trips_sync_idx on public.shopping_trips (household_id, updated_at);

create trigger shopping_trips_touch before insert on public.shopping_trips
  for each row execute function public.touch_updated_at();

-- Whoever finished the trip is the signed-in user, whatever the client says.
create function public.shopping_trips_guard() returns trigger
language plpgsql as $$
begin
  new.finished_by := auth.uid();
  return new;
end $$;
create trigger shopping_trips_guard before insert on public.shopping_trips
  for each row execute function public.shopping_trips_guard();

-- An archived trip is read and written once: no update or delete policies.
alter table public.shopping_trips enable row level security;
create policy shopping_trips_select on public.shopping_trips for select to authenticated
  using (household_id = public.my_household());
create policy shopping_trips_insert on public.shopping_trips for insert to authenticated
  with check (household_id = public.my_household());

grant select, insert on public.shopping_trips to authenticated;

alter publication supabase_realtime add table public.product_memory, public.shopping_trips;
