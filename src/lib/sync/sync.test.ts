import { db } from '../db/db';
import {
  addItem,
  changeQuantity,
  deleteItem,
  increaseQuantity,
  restoreItem,
  toggleBought,
} from '../db/items';
import { addList, ensureDefaultLists } from '../db/lists';
import { setOutboxRecording } from '../db/outbox';
import { getSetting, saveDepartmentOrder } from '../db/settings';
import { resetDb } from '../../test/db';
import { FakeServer } from '../../test/fakeRemote';
import { adoptLocalData, resetLocalData } from './adopt';
import { SyncEngine, type SyncStatus } from './engine';
import { mergeRows } from './merge';
import { pullAll } from './pull';
import { pushOutbox } from './push';
import { finishShopping } from '../db/trips';
import { setStaple } from '../db/memory';
import { setStatus } from '../db/items';

const HOME = '11111111-1111-4111-8111-111111111111';
const ME = '22222222-2222-4222-8222-222222222222';
const MOM = '33333333-3333-4333-8333-333333333333';

let server: FakeServer;

beforeEach(async () => {
  await resetDb();
  setOutboxRecording(false);
  server = new FakeServer();
});

afterEach(() => setOutboxRecording(false));

/** A device that already belongs to HOME, with its starter lists on the server. */
async function linkedDevice() {
  await ensureDefaultLists();
  await adoptLocalData(server, HOME, ME);
  await pushOutbox(server, HOME);
  const main = (await db.lists.toArray()).find((l) => l.isDefault);
  if (!main) throw new Error('no main list');
  return main.id;
}

const add = (listId: string, name: string, quantity = 1) =>
  addItem({ listId, name, quantity, unit: 'unit', addedBy: ME });

describe('the outbox', () => {
  it('records nothing while the app is local-only', async () => {
    const list = await ensureDefaultLists();
    await add(list.id, 'חלב');
    expect(await db.outbox.count()).toBe(0);
  });

  it('queues every kind of write, in order', async () => {
    const list = await linkedDevice();
    const milk = await add(list, 'חלב');
    await changeQuantity(milk.id, 1);
    await toggleBought(milk.id);
    await deleteItem(milk.id);
    await saveDepartmentOrder(['dairy', 'produce']);
    const kinds = (await db.outbox.orderBy('seq').toArray()).map((entry) => entry.op.kind);
    expect(kinds).toEqual([
      'insertItem',
      'upsertMemory',
      'deltaItem',
      'patchItem',
      // Crossing out is a purchase, remembered for suggestions.
      'upsertMemory',
      'deleteItem',
      'setDepartmentOrder',
    ]);
  });
});

describe('pushing', () => {
  it('sends the queue in order and empties it', async () => {
    const list = await linkedDevice();
    const milk = await add(list, 'חלב');
    await changeQuantity(milk.id, 1);
    await toggleBought(milk.id);
    expect(await pushOutbox(server, HOME)).toBe('done');
    expect(await db.outbox.count()).toBe(0);
    expect(server.tables.items.get(milk.id)).toMatchObject({
      name: 'חלב',
      quantity: 2,
      status: 'bought',
      household_id: HOME,
    });
  });

  it('keeps everything while offline and loses nothing when back', async () => {
    const list = await linkedDevice();
    server.online = false;
    const milk = await add(list, 'חלב');
    const bread = await add(list, 'לחם');
    await deleteItem(bread.id);
    expect(await pushOutbox(server, HOME)).toBe('offline');
    expect(await db.outbox.count()).toBe(5); // 2 inserts, 2 memory updates, 1 delete
    expect((await db.outbox.orderBy('seq').first())?.attempts).toBe(1);

    server.online = true;
    expect(await pushOutbox(server, HOME)).toBe('done');
    expect(server.tables.items.get(milk.id)?.deleted_at).toBeNull();
    expect(server.tables.items.get(bread.id)?.deleted_at).toBeTruthy();
  });

  it('a retried push creates no duplicates and counts a delta once', async () => {
    const list = await linkedDevice();
    const milk = await add(list, 'חלב');
    await changeQuantity(milk.id, 1);
    const entries = await db.outbox.orderBy('seq').toArray();
    // The replies were lost: everything is sent again.
    for (const entry of entries) await server.apply(entry, HOME);
    await pushOutbox(server, HOME);
    expect(server.tables.items.size).toBe(1);
    expect(server.tables.items.get(milk.id)?.quantity).toBe(2);
  });

  it('drops an operation the server rejects for good, and goes on', async () => {
    const list = await linkedDevice();
    await add(list, 'חלב');
    const bread = await add(list, 'לחם');
    server.rejectNext = 1;
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(await pushOutbox(server, HOME)).toBe('done');
    expect(server.tables.items.has(bread.id)).toBe(true);
  });
});

describe('merging remote changes', () => {
  it('two phones adding to the same item both count', async () => {
    const list = await linkedDevice();
    const milk = await add(list, 'חלב', 2);
    await pushOutbox(server, HOME);

    // Mom adds 3 on her phone while we, offline, add 1.
    server.write('items', milk.id, { quantity: 5 });
    server.online = false;
    await increaseQuantity(milk.id, 1);
    expect((await db.items.get(milk.id))?.quantity).toBe(3);

    // Her change arrives live before ours is sent: our pending +1 stays on top.
    await mergeRows('items', [server.tables.items.get(milk.id)], { live: true, me: ME });
    expect((await db.items.get(milk.id))?.quantity).toBe(6);

    server.online = true;
    await pushOutbox(server, HOME);
    await pullAll(server, HOME, ME);
    expect(server.tables.items.get(milk.id)?.quantity).toBe(6);
    expect((await db.items.get(milk.id))?.quantity).toBe(6);
  });

  it('a pending local edit is not undone by an older remote row', async () => {
    const list = await linkedDevice();
    const milk = await add(list, 'חלב');
    await pushOutbox(server, HOME);
    server.online = false;
    await toggleBought(milk.id);
    server.write('items', milk.id, { name: 'חלב 3%' });
    await mergeRows('items', [server.tables.items.get(milk.id)]);
    // Field by field: their rename and our "bought" both survive.
    expect(await db.items.get(milk.id)).toMatchObject({ name: 'חלב 3%', status: 'bought' });
  });

  it('a deletion elsewhere removes the item here; ours wins while it is pending', async () => {
    const list = await linkedDevice();
    const milk = await add(list, 'חלב');
    const bread = await add(list, 'לחם');
    await pushOutbox(server, HOME);

    server.write('items', milk.id, { deleted_at: server.now() });
    await pullAll(server, HOME, ME);
    expect(await db.items.get(milk.id)).toBeUndefined();

    server.online = false;
    await deleteItem(bread.id);
    server.write('items', bread.id, { status: 'bought' });
    await mergeRows('items', [server.tables.items.get(bread.id)]);
    expect(await db.items.get(bread.id)).toBeUndefined();
  });

  it('undo after a deletion brings the item back everywhere', async () => {
    const list = await linkedDevice();
    const milk = await add(list, 'חלב');
    await pushOutbox(server, HOME);
    const deleted = await deleteItem(milk.id);
    await pushOutbox(server, HOME);
    if (deleted) await restoreItem(deleted);
    await pushOutbox(server, HOME);
    expect(server.tables.items.get(milk.id)?.deleted_at).toBeNull();
  });

  it('marks items written on another phone so they are written in on screen', async () => {
    const list = await linkedDevice();
    const id = crypto.randomUUID();
    const row = server.write('items', id, {
      id,
      household_id: HOME,
      list_id: list,
      name: 'ביצים',
      quantity: 12,
      unit: 'unit',
      department: 'dairy',
      status: 'toBuy',
      added_by: MOM,
      created_at: server.now(),
      deleted_at: null,
    });
    await mergeRows('items', [row], { live: true, me: ME });
    expect((await db.items.get(id))?.arrivedAt).toBeGreaterThan(0);
  });

  it('skips rows that do not validate', async () => {
    await linkedDevice();
    await mergeRows('items', [{ id: 'not-a-uuid', name: '' }, null, 42]);
    expect(await db.items.count()).toBe(0);
  });

  it('catch-up pulls only what changed since the cursor', async () => {
    const list = await linkedDevice();
    await add(list, 'חלב');
    await pushOutbox(server, HOME);
    await pullAll(server, HOME, ME);
    const cursor = (await getSetting('syncCursors')).items;
    expect(cursor).toBeTruthy();
    const pull = vi.spyOn(server, 'pull');
    await pullAll(server, HOME, ME);
    expect(pull).toHaveBeenCalledWith('items', HOME, expect.any(String));
  });

  it('takes the shared department order', async () => {
    await linkedDevice();
    server.departmentOrder = ['frozen', 'dairy'];
    await pullAll(server, HOME, ME);
    expect((await getSetting('departmentOrder')).slice(0, 2)).toEqual(['frozen', 'dairy']);
  });
});

describe('stage 6: staples, purchases and the archive', () => {
  const DAY = 24 * 60 * 60 * 1000;

  it('a staple and its purchases reach the server and come back on another phone', async () => {
    const list = await linkedDevice();
    const milk = await add(list, 'חלב');
    await setStaple('חלב', true, { quantity: 2, unit: 'liter' });
    await toggleBought(milk.id);
    await pushOutbox(server, HOME);
    const row = server.tables.product_memory.get('חלב');
    expect(row).toMatchObject({ is_staple: true, staple_quantity: 2, unit: 'liter' });
    expect(row?.purchases).toHaveLength(1);

    // Another phone: a fresh database that pulls everything.
    await resetDb();
    await pullAll(server, HOME, MOM);
    expect(await db.productMemory.get('חלב')).toMatchObject({
      displayName: 'חלב',
      isStaple: true,
      stapleQuantity: 2,
      purchases: [expect.any(Number)],
    });
  });

  it('a stale copy from another phone does not erase a purchase made here', async () => {
    const list = await linkedDevice();
    const bread = await add(list, 'לחם');
    await toggleBought(bread.id);
    await pushOutbox(server, HOME);
    const mine = (await db.productMemory.get('לחם'))?.purchases ?? [];

    // Mom's phone, which never saw that purchase, writes the memory with an older one only.
    const older = new Date(Date.now() - 6 * DAY).toISOString();
    server.write('product_memory', 'לחם', { purchases: [older], is_staple: true });
    await pullAll(server, HOME, ME);

    const merged = await db.productMemory.get('לחם');
    expect(merged?.isStaple).toBe(true);
    expect(merged?.purchases).toEqual([Date.parse(older), ...mine]);
    // ...and the merged history goes back up.
    await pushOutbox(server, HOME);
    expect(server.tables.product_memory.get('לחם')?.purchases).toHaveLength(2);
  });

  it('crossing out by mistake and back takes the purchase back', async () => {
    const list = await linkedDevice();
    const eggs = await add(list, 'ביצים');
    await toggleBought(eggs.id);
    await toggleBought(eggs.id);
    expect((await db.productMemory.get('ביצים'))?.purchases ?? []).toEqual([]);
    await setStatus(eggs.id, 'bought');
    expect((await db.productMemory.get('ביצים'))?.purchases).toHaveLength(1);
  });

  it('finishing a trip archives it, clears what was bought and keeps what was missing', async () => {
    const list = await linkedDevice();
    const milk = await add(list, 'חלב');
    const rice = await add(list, 'אורז');
    await add(list, 'לחם');
    await toggleBought(milk.id);
    await setStatus(rice.id, 'missing');

    const trip = await finishShopping(list, ME);
    expect(trip?.bought.map((i) => i.name)).toEqual(['חלב']);
    expect(trip?.missing.map((i) => i.name)).toEqual(['אורז']);
    const left = await db.items.where('listId').equals(list).toArray();
    expect(left.map((i) => [i.name, i.status]).sort()).toEqual([
      ['אורז', 'toBuy'],
      ['לחם', 'toBuy'],
    ]);

    await pushOutbox(server, HOME);
    expect(server.tables.shopping_trips.size).toBe(1);
    expect(server.tables.items.get(milk.id)?.deleted_at).toBeTruthy();

    // Another phone gets the old note.
    await resetDb();
    await pullAll(server, HOME, MOM);
    expect(await db.trips.toArray()).toEqual([trip]);
  });

  it('finishing with nothing bought or missing archives nothing', async () => {
    const list = await linkedDevice();
    await add(list, 'לחם');
    expect(await finishShopping(list, ME)).toBeUndefined();
    expect(await db.trips.count()).toBe(0);
  });
});

describe('joining a household', () => {
  it('merges same-named lists and uploads the rest with every item', async () => {
    // The household already has a main list and a "סופר" list.
    const mainId = crypto.randomUUID();
    const superId = crypto.randomUUID();
    for (const [id, name, isDefault] of [
      [mainId, 'רשימה ראשית', true],
      [superId, 'סופר', false],
    ] as const) {
      server.write('lists', id, {
        id,
        household_id: HOME,
        name,
        is_default: isDefault,
        sort_order: 0,
        created_at: server.now(),
        deleted_at: null,
      });
    }

    // Written before signing in.
    const local = await ensureDefaultLists();
    const garden = await addList('גינה');
    await addItem({ listId: local.id, name: 'חלב', quantity: 1, unit: 'unit', addedBy: 'me' });
    await addItem({ listId: garden.id, name: 'עציץ', quantity: 1, unit: 'unit', addedBy: 'me' });

    await adoptLocalData(server, HOME, ME);
    await pushOutbox(server, HOME);

    const names = (await db.lists.toArray()).map((l) => l.name).sort();
    expect(names).toEqual(['גינה', 'סופר', 'פארם', 'רשימה ראשית', 'שוק'].sort());
    const milk = [...server.tables.items.values()].find((row) => row.name === 'חלב');
    expect(milk).toMatchObject({ list_id: mainId, added_by: ME });
    expect(server.tables.lists.size).toBe(5);
    expect(await getSetting('householdId')).toBe(HOME);
  });

  it('leaving wipes the household data and starts a fresh local note', async () => {
    const list = await linkedDevice();
    await add(list, 'חלב');
    await resetLocalData();
    expect(await db.items.count()).toBe(0);
    expect(await db.outbox.count()).toBe(0);
    expect(await getSetting('householdId')).toBeNull();
    expect(await db.lists.count()).toBe(4);
  });
});

describe('the sync engine', () => {
  it('pushes local writes by itself and retries with backoff until the server is back', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      const list = await linkedDevice();
      const statuses: SyncStatus[] = [];
      const engine = new SyncEngine({
        remote: server,
        householdId: HOME,
        userId: ME,
        backoff: [1000],
        onStatus: (status) => statuses.push(status),
      });
      engine.start();
      await engine.sync();
      expect(statuses.at(-1)).toBe('synced');

      server.online = false;
      const milk = await add(list, 'חלב');
      await vi.advanceTimersByTimeAsync(200);
      await engine.sync();
      expect(statuses.at(-1)).toBe('offline');

      server.online = true;
      await vi.advanceTimersByTimeAsync(1000);
      await engine.sync();
      expect(statuses.at(-1)).toBe('synced');
      expect(server.tables.items.has(milk.id)).toBe(true);
      engine.stop();
    } finally {
      vi.useRealTimers();
    }
  });
});
