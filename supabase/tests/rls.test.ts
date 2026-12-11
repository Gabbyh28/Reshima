import { describe, expect, it } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import { createUser, isLocalStackUp, LOCAL_ANON_KEY, LOCAL_URL, type TestUser } from './helpers';

const up = await isLocalStackUp();

/** Unwraps a Supabase response or fails the test with its error. */
function ok<T>(result: { data: T; error: unknown }): T {
  if (result.error) throw new Error(JSON.stringify(result.error));
  return result.data;
}

/** Like ok, for a select whose rows the test reads. */
function rows<T>(result: { data: T[] | null; error: unknown }): T[] {
  return ok(result) ?? [];
}

async function household(owner: TestUser, member?: TestUser) {
  const id = ok(await owner.client.rpc('create_household', { household_name: 'בית בדיקה' }));
  if (member) {
    const code = ok(await owner.client.rpc('create_invite'));
    ok(await member.client.rpc('join_household', { invite_code: code }));
  }
  return id as string;
}

async function addList(user: TestUser, householdId: string, name = 'רשימה ראשית') {
  const id = crypto.randomUUID();
  ok(
    await user.client
      .from('lists')
      .insert({ id, household_id: householdId, name, is_default: true }),
  );
  return id;
}

async function addItem(user: TestUser, householdId: string, listId: string, name = 'חלב') {
  const id = crypto.randomUUID();
  ok(
    await user.client.from('items').insert({
      id,
      household_id: householdId,
      list_id: listId,
      name,
      quantity: 1,
      unit: 'unit',
      department: 'dairy',
    }),
  );
  return id;
}

describe.skipIf(!up)('database rules (local Supabase)', () => {
  it('members of one household share lists and items', async () => {
    const mom = await createUser('mom', 'purple');
    const kid = await createUser('kid', 'green');
    const home = await household(mom, kid);
    const list = await addList(mom, home);
    const item = await addItem(mom, home, list);

    const seen = ok(await kid.client.from('items').select('id, name, added_by'));
    expect(seen).toEqual([{ id: item, name: 'חלב', added_by: mom.id }]);
    const members = ok(await kid.client.from('profiles').select('display_name, ink_color'));
    expect(members).toHaveLength(2);
  });

  it('another household sees nothing and cannot write in', async () => {
    const mom = await createUser('mom');
    const stranger = await createUser('stranger');
    const home = await household(mom);
    const list = await addList(mom, home);
    const item = await addItem(mom, home, list);
    await household(stranger);

    expect(ok(await stranger.client.from('items').select('id'))).toEqual([]);
    expect(ok(await stranger.client.from('lists').select('id'))).toEqual([]);
    expect(ok(await stranger.client.from('profiles').select('id'))).toHaveLength(1);

    const insert = await stranger.client.from('items').insert({
      id: crypto.randomUUID(),
      household_id: home,
      list_id: list,
      name: 'פלישה',
      quantity: 1,
      unit: 'unit',
      department: 'other',
    });
    expect(insert.error?.code).toBe('42501');

    const update = await stranger.client
      .from('items')
      .update({ name: 'שונה' })
      .eq('id', item)
      .select();
    expect(update.data).toEqual([]);
    const delta = await stranger.client.rpc('increment_qty', {
      op_id: crypto.randomUUID(),
      item_id: item,
      delta: 5,
    });
    expect(delta.data).toBeNull();
    const [row] = rows(await mom.client.from('items').select('name, quantity').eq('id', item));
    expect(row).toEqual({ name: 'חלב', quantity: 1 });
  });

  it('nobody can move themselves into a household without a code', async () => {
    const mom = await createUser('mom');
    const intruder = await createUser('intruder');
    const home = await household(mom);
    const direct = await intruder.client
      .from('profiles')
      .update({ household_id: home })
      .eq('id', intruder.id)
      .select();
    expect(direct.error ?? direct.data).toBeTruthy();
    expect(ok(await intruder.client.from('items').select('id'))).toEqual([]);

    // A wrong code joins nothing (null, so the attempt is counted rather than rolled back).
    const wrong = await intruder.client.rpc('join_household', { invite_code: 'ZZZZZZ' });
    expect(wrong.error).toBeNull();
    expect(wrong.data).toBeNull();
    expect(ok(await intruder.client.from('items').select('id'))).toEqual([]);
  });

  it('guessing invite codes stops after 10 tries in an hour, even with the right one', async () => {
    const mom = await createUser('mom');
    const guesser = await createUser('guesser');
    await household(mom);
    const code = ok(await mom.client.rpc('create_invite'));
    for (let i = 0; i < 10; i++) {
      const miss = await guesser.client.rpc('join_household', {
        invite_code: 'ZZZZZ' + ((i % 8) + 2),
      });
      expect(miss.data).toBeNull();
    }
    const blocked = await guesser.client.rpc('join_household', { invite_code: code });
    expect(blocked.error?.code).toBe('PT429');
  });

  it('an item is written in the ink of a household member, on a list of that household', async () => {
    const mom = await createUser('mom');
    const kid = await createUser('kid');
    const stranger = await createUser('stranger');
    const home = await household(mom, kid);
    const away = await household(stranger);
    const list = await addList(mom, home);
    const strangerList = await addList(stranger, away);

    // Claiming someone outside the household wrote it: the writer becomes the caller.
    const id = crypto.randomUUID();
    ok(
      await mom.client.from('items').insert({
        id,
        household_id: home,
        list_id: list,
        name: 'חלב',
        quantity: 1,
        unit: 'unit',
        department: 'dairy',
        added_by: stranger.id,
      }),
    );
    const [row] = rows(await mom.client.from('items').select('added_by').eq('id', id));
    expect(row?.added_by).toBe(mom.id);
    // A household member is fine (an item copied back from the archive keeps its writer).
    const copied = crypto.randomUUID();
    ok(
      await mom.client.from('items').insert({
        id: copied,
        household_id: home,
        list_id: list,
        name: 'לחם',
        quantity: 1,
        unit: 'unit',
        department: 'bakery',
        added_by: kid.id,
      }),
    );
    const [kidRow] = rows(await mom.client.from('items').select('added_by').eq('id', copied));
    expect(kidRow?.added_by).toBe(kid.id);

    // Hanging an item on another household's list is refused.
    const foreign = await mom.client.from('items').insert({
      id: crypto.randomUUID(),
      household_id: home,
      list_id: strangerList,
      name: 'x',
      quantity: 1,
      unit: 'unit',
      department: 'other',
    });
    expect(foreign.error).toBeTruthy();
  });

  it('the AI quota needs a signed-in user', async () => {
    const mom = await createUser('mom');
    expect(ok(await mom.client.rpc('use_ai_quota'))).toBe(true);
    const anon = createClient(LOCAL_URL, LOCAL_ANON_KEY);
    const refused = await anon.rpc('use_ai_quota');
    expect(refused.error ?? refused.data === false).toBeTruthy();
  });

  it('a household is left by RPC, after which its data is out of reach', async () => {
    const mom = await createUser('mom');
    const kid = await createUser('kid');
    const home = await household(mom, kid);
    await addItem(mom, home, await addList(mom, home));
    ok(await kid.client.rpc('leave_household'));
    expect(ok(await kid.client.from('items').select('id'))).toEqual([]);
  });

  it('invite codes look right and are reused while fresh', async () => {
    const mom = await createUser('mom');
    await household(mom);
    const first = ok(await mom.client.rpc('create_invite'));
    const second = ok(await mom.client.rpc('create_invite'));
    expect(first).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect(second).toBe(first);
  });

  it('increment_qty counts every operation once, even when retried', async () => {
    const mom = await createUser('mom');
    const dad = await createUser('dad');
    const home = await household(mom, dad);
    const item = await addItem(mom, home, await addList(mom, home));
    const op = crypto.randomUUID();
    await Promise.all([
      mom.client.rpc('increment_qty', { op_id: op, item_id: item, delta: 2 }),
      dad.client.rpc('increment_qty', { op_id: crypto.randomUUID(), item_id: item, delta: 3 }),
    ]);
    // The same op again (a retry after a lost response) changes nothing.
    ok(await mom.client.rpc('increment_qty', { op_id: op, item_id: item, delta: 2 }));
    const [row] = rows(await dad.client.from('items').select('quantity').eq('id', item));
    expect(row).toEqual({ quantity: 6 });
  });

  it('the server owns updated_at, authorship and household of a row', async () => {
    const mom = await createUser('mom');
    const dad = await createUser('dad');
    const home = await household(mom, dad);
    const other = await household(await createUser('other'));
    const item = await addItem(mom, home, await addList(mom, home));
    const [before] = rows(await mom.client.from('items').select('updated_at').eq('id', item));

    ok(
      await dad.client
        .from('items')
        .update({ status: 'bought', added_by: dad.id, updated_at: '2000-01-01T00:00:00Z' })
        .eq('id', item),
    );
    // Moving to another household is silently ignored by the guard trigger.
    await dad.client.from('items').update({ household_id: other }).eq('id', item);

    const [after] = rows(
      await mom.client
        .from('items')
        .select('household_id, status, added_by, updated_by, updated_at')
        .eq('id', item),
    );
    expect(after).toMatchObject({
      household_id: home,
      status: 'bought',
      added_by: mom.id,
      updated_by: dad.id,
    });
    expect(Date.parse(after?.updated_at ?? '')).toBeGreaterThan(
      Date.parse(before?.updated_at ?? ''),
    );
  });

  it('anonymous requests see nothing', async () => {
    const { createClient } = await import('@supabase/supabase-js');
    const { LOCAL_URL, LOCAL_ANON_KEY } = await import('./helpers');
    const anon = createClient(LOCAL_URL, LOCAL_ANON_KEY, { auth: { persistSession: false } });
    expect((await anon.from('items').select('id')).data ?? []).toEqual([]);
    expect((await anon.rpc('create_invite')).error).toBeTruthy();
  });

  it('an archived trip is shared with the household only, written once, signed by the server', async () => {
    const mom = await createUser('mom');
    const dad = await createUser('dad');
    const stranger = await createUser('stranger');
    const home = await household(mom, dad);
    await household(stranger);
    const list = await addList(mom, home);
    const id = crypto.randomUUID();
    const trip = {
      id,
      household_id: home,
      list_id: list,
      list_name: 'רשימה ראשית',
      finished_at: new Date().toISOString(),
      // Pretending to be someone else is ignored.
      finished_by: stranger.id,
      items: { bought: [], missing: [] },
    };
    ok(
      await dad.client
        .from('shopping_trips')
        .upsert(trip, { onConflict: 'id', ignoreDuplicates: true }),
    );
    // A retry is harmless.
    ok(
      await dad.client
        .from('shopping_trips')
        .upsert(trip, { onConflict: 'id', ignoreDuplicates: true }),
    );

    const [seen] = rows(await mom.client.from('shopping_trips').select('finished_by').eq('id', id));
    expect(seen).toEqual({ finished_by: dad.id });
    expect(rows(await stranger.client.from('shopping_trips').select('id'))).toEqual([]);

    // Nobody rewrites or deletes history.
    await mom.client.from('shopping_trips').update({ list_name: 'אחר' }).eq('id', id);
    await mom.client.from('shopping_trips').delete().eq('id', id);
    const [after] = rows(await dad.client.from('shopping_trips').select('list_name').eq('id', id));
    expect(after).toEqual({ list_name: 'רשימה ראשית' });
  });

  it('product memory keeps staples and purchase history', async () => {
    const mom = await createUser('mom');
    const home = await household(mom);
    const purchases = [new Date(Date.now() - 86_400_000).toISOString(), new Date().toISOString()];
    ok(
      await mom.client.from('product_memory').upsert(
        {
          household_id: home,
          key: 'חלב',
          display_name: 'חלב',
          times_added: 2,
          is_staple: true,
          staple_quantity: 2,
          purchases,
        },
        { onConflict: 'household_id,key' },
      ),
    );
    const [row] = rows(
      await mom.client.from('product_memory').select('is_staple, staple_quantity, purchases'),
    );
    expect(row?.is_staple).toBe(true);
    expect(row?.purchases).toHaveLength(2);
  });
});
