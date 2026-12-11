import { lazy, Suspense, useEffect, useMemo } from 'react';
import { keepScreenOn } from '../../lib/platform/wakeLock';
import { Snackbar } from '../../components/common/Snackbar';
import { DepartmentSection } from '../../components/list/DepartmentSection';
import { PaperSheet } from '../../components/paper/PaperSheet';
import { setSetting, toggleCollapsed } from '../../lib/db/settings';
import type { DepartmentId } from '../../lib/departments/departments';
import { groupByDepartment } from '../../lib/list/grouping';
import type { Settings } from '../../lib/db/settings';
import type { InkId, ShoppingList } from '../../lib/types';
import { SettingsSheet } from '../settings/SettingsSheet';
import { useUi } from '../../store/ui';
import { Composer } from './Composer';
import { EmptyNote } from './EmptyNote';
import { ItemEditor } from './ItemEditor';
import { ListHeader } from './ListHeader';
import { MenuSheet } from './MenuSheet';
import { PrintSheet } from '../print/PrintSheet';
import { ShareListSheet } from '../share/ShareListSheet';
import { RecapSheet } from '../recap/RecapSheet';
import { OfflineSheet } from './OfflineSheet';
import { useBackOnlineNotice } from './useBackOnlineNotice';
import { NewListSheet } from './NewListSheet';
import { useItemActions } from './useItemActions';
import { useListItems, useMembers, useProductMemory } from './useListData';
import { StaplesSheet } from '../staples/StaplesSheet';
import { SuggestionNote } from '../suggest/SuggestionNote';
import { FinishSheet } from '../archive/FinishSheet';
import { useFinishTrip } from '../archive/useFinishTrip';
import { ArchiveSheet } from '../archive/ArchiveSheet';
import { splitStaples } from '../../lib/suggest/staples';
import { normalizeName } from '../../lib/text/normalize';
import { useSyncState } from '../../store/sync';
import { he } from '../../strings/he';
import styles from './ListScreen.module.css';

// Drag-and-drop is only needed on this sheet, so its library loads on first use.
const DepartmentOrderSheet = lazy(() =>
  import('./DepartmentOrderSheet').then((m) => ({ default: m.DepartmentOrderSheet })),
);

interface ListScreenProps {
  lists: readonly ShoppingList[];
  activeList: ShoppingList;
  settings: Settings;
  /** Synced with a household: the family button and the sync status are shown. */
  synced?: boolean;
  /** Synced mode: signing out is offered in the menu. */
  onSignOut?: (() => void) | undefined;
  /** Synced mode: name and ink are saved to the household profile. */
  onSaveProfile?: ((name: string, ink: InkId) => Promise<boolean>) | undefined;
}

export function ListScreen({
  lists,
  activeList,
  settings,
  synced = false,
  onSignOut,
  onSaveProfile,
}: ListScreenProps) {
  const items = useListItems(activeList.id);
  const actions = useItemActions();
  const openSheet = useUi((s) => s.openSheet);
  const orderSheetOpen = useUi((s) => s.sheet.kind === 'departmentOrder');
  const household = useMembers();
  const members = useMemo(
    () =>
      new Map([[settings.me.id, settings.me], ...(household ?? []).map((m) => [m.id, m] as const)]),
    [settings.me, household],
  );
  const shopping = settings.shoppingListId !== null;
  const trip = useFinishTrip(activeList.id, settings.me.id);
  useEffect(() => (shopping ? keepScreenOn() : undefined), [shopping]);
  const shoppingIds = useSyncState((s) => s.shopping);
  const othersShopping = shoppingIds
    .filter((id) => id !== settings.me.id)
    .map((id) => members.get(id)?.name ?? he.someone);
  const syncStatus = useSyncState((s) => s.status);
  const pending = useSyncState((s) => s.pending);
  useBackOnlineNotice(synced);
  const syncNote = synced && syncStatus === 'offline' ? he.syncOffline(pending) : undefined;
  const groups = useMemo(
    () => (items ? groupByDepartment(items, settings.departmentOrder) : []),
    [items, settings.departmentOrder],
  );
  const leftToBuy = items?.filter((item) => item.status === 'toBuy').length ?? 0;
  const memories = useProductMemory();
  const staples = useMemo(
    () => new Set((memories ?? []).filter((m) => m.isStaple).map((m) => m.key)),
    [memories],
  );
  const staplesToAdd = useMemo(() => {
    const waiting = new Set(
      (items ?? []).filter((i) => i.status !== 'bought').map((i) => normalizeName(i.name)),
    );
    return splitStaples(memories ?? [], waiting).missing.length;
  }, [memories, items]);

  const revealDepartments = (departments: DepartmentId[]) => {
    for (const department of new Set(departments)) {
      if (settings.collapsedDepartments.includes(department)) void toggleCollapsed(department);
    }
  };

  return (
    <main className={styles.screen}>
      <PaperSheet
        tearing={trip.tearing}
        onTorn={trip.onTorn}
        header={
          <ListHeader
            lists={lists}
            activeListId={activeList.id}
            onSelectList={(id) => void setSetting('activeListId', id)}
            onNewList={() => openSheet({ kind: 'newList' })}
            onOpenMenu={() => openSheet({ kind: 'menu' })}
            date={new Date()}
            leftToBuy={leftToBuy}
            totalItems={items?.length ?? 0}
            members={[...members.values()]}
            {...(synced ? { onOpenFamily: () => openSheet({ kind: 'family' }) } : {})}
            syncNote={syncNote}
            onOpenSyncNote={() => openSheet({ kind: 'offline' })}
            shopping={shopping}
            onStartShopping={() => void setSetting('shoppingListId', activeList.id)}
            onFinishShopping={() => openSheet({ kind: 'finish' })}
            onExitShopping={() => void setSetting('shoppingListId', null)}
            othersShopping={othersShopping}
          />
        }
      >
        <SuggestionNote
          listId={activeList.id}
          addedBy={settings.me.id}
          onAdded={revealDepartments}
        />
        {items && items.length === 0 && (
          <EmptyNote
            staplesToAdd={staplesToAdd}
            onAddStaples={() => openSheet({ kind: 'staples' })}
          />
        )}
        {groups.map((group) => (
          <DepartmentSection
            key={group.department}
            group={group}
            members={members}
            collapsed={settings.collapsedDepartments.includes(group.department)}
            onToggleCollapsed={() => void toggleCollapsed(group.department)}
            actions={actions}
            staples={staples}
            shopping={shopping}
          />
        ))}
      </PaperSheet>

      <Composer listId={activeList.id} addedBy={settings.me.id} onAdded={revealDepartments} />
      <Snackbar />
      <ItemEditor />
      {orderSheetOpen && (
        <Suspense fallback={null}>
          <DepartmentOrderSheet order={settings.departmentOrder} />
        </Suspense>
      )}
      <NewListSheet />
      <MenuSheet onSignOut={onSignOut} />
      <SettingsSheet settings={settings} onSaveProfile={onSaveProfile} />
      <StaplesSheet listId={activeList.id} addedBy={settings.me.id} onAdded={revealDepartments} />
      <FinishSheet items={items ?? []} onFinish={trip.start} />
      <ArchiveSheet
        listId={activeList.id}
        addedBy={settings.me.id}
        members={members}
        onAdded={revealDepartments}
      />
      <RecapSheet members={members} />
      <OfflineSheet />
      <ShareListSheet
        listName={activeList.name}
        items={items ?? []}
        departmentOrder={settings.departmentOrder}
      />
      <PrintSheet
        lists={lists}
        activeListId={activeList.id}
        departmentOrder={settings.departmentOrder}
      />
    </main>
  );
}
