-- Security hardening (review of 2026-12-11).

-- ---------------------------------------------------------------- invite codes: no guessing

-- 32^6 codes is a lot, but not without a limit on tries. Attempts are kept per user; after 10
-- in an hour joining is refused for a while. An invalid code returns null (not an exception),
-- so the attempt is recorded rather than rolled back.
create table public.join_attempts (
  user_id uuid not null references auth.users (id) on delete cascade,
  attempted_at timestamptz not null default now()
);
create index join_attempts_user_idx on public.join_attempts (user_id, attempted_at);
alter table public.join_attempts enable row level security;
-- No policies: only join_household() touches it.

create or replace function public.join_household(invite_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  household uuid;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '28000'; end if;
  delete from public.join_attempts where attempted_at < now() - interval '1 day';
  if (select count(*) from public.join_attempts
      where user_id = auth.uid() and attempted_at > now() - interval '1 hour') >= 10 then
    -- PT429: PostgREST answers with HTTP 429.
    raise exception 'too many attempts' using errcode = 'PT429';
  end if;
  select household_id into household from public.household_invites
    where code = upper(trim(invite_code)) and expires_at > now();
  if household is null then
    insert into public.join_attempts (user_id) values (auth.uid());
    return null;
  end if;
  update public.profiles set household_id = household where id = auth.uid();
  if not found then raise exception 'profile missing' using errcode = 'P0002'; end if;
  return household;
end $$;

-- ---------------------------------------------------------------- items: honest authorship

-- An item's writer (whose ink it is in) must be a member of the household, and its list must
-- belong to the same household.
create or replace function public.items_guard() returns trigger
language plpgsql as $$
begin
  if tg_op = 'UPDATE' then
    new.household_id := old.household_id;
    new.list_id := old.list_id;
    new.added_by := old.added_by;
    new.created_at := old.created_at;
  else
    if new.added_by is null or not exists (
      select 1 from public.profiles where id = new.added_by and household_id = new.household_id
    ) then
      new.added_by := auth.uid();
    end if;
    if not exists (
      select 1 from public.lists where id = new.list_id and household_id = new.household_id
    ) then
      raise exception 'list not in household' using errcode = '42501';
    end if;
  end if;
  new.updated_by := auth.uid();
  return new;
end $$;

-- ---------------------------------------------------------------- AI: signed-in users, capped

-- The parse-items Edge Function calls this with the user's token before asking the model:
-- at most 60 calls an hour per user, so a leaked anon key cannot run up the bill.
create table public.ai_calls (
  user_id uuid not null references auth.users (id) on delete cascade,
  called_at timestamptz not null default now()
);
create index ai_calls_user_idx on public.ai_calls (user_id, called_at);
alter table public.ai_calls enable row level security;

create function public.use_ai_quota() returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return false; end if;
  delete from public.ai_calls where called_at < now() - interval '1 day';
  if (select count(*) from public.ai_calls
      where user_id = auth.uid() and called_at > now() - interval '1 hour') >= 60 then
    return false;
  end if;
  insert into public.ai_calls (user_id) values (auth.uid());
  return true;
end $$;

revoke all on function public.use_ai_quota() from public, anon;
grant execute on function public.use_ai_quota() to authenticated;
revoke all on function public.join_household(text) from public, anon;
grant execute on function public.join_household(text) to authenticated;
