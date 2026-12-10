import { useState } from 'react';
import { Sheet } from '../../components/common/Sheet';
import { copyTripItems } from '../../lib/db/trips';
import type { DepartmentId } from '../../lib/departments/departments';
import { formatQuantity } from '../../lib/list/format';
import type { Member, ShoppingTrip, TripItem } from '../../lib/types';
import { useUi } from '../../store/ui';
import { he } from '../../strings/he';
import { useTrips } from '../list/useListData';
import styles from './Archive.module.css';
import { HandText } from '../../components/common/HandText';

interface ArchiveSheetProps {
  listId: string;
  addedBy: string;
  members: ReadonlyMap<string, Member>;
  onAdded: (departments: DepartmentId[]) => void;
}

const dateFormat = new Intl.DateTimeFormat('he-IL', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

/** Old notes, newest first; open one to copy products back onto the list. */
export function ArchiveSheet(props: ArchiveSheetProps) {
  const open = useUi((s) => s.sheet.kind === 'archive');
  const closeSheet = useUi((s) => s.closeSheet);
  return (
    <Sheet open={open} title={he.archiveTitle} onClose={closeSheet}>
      {open && <ArchiveContent {...props} onDone={closeSheet} />}
    </Sheet>
  );
}

function ArchiveContent({
  listId,
  addedBy,
  members,
  onAdded,
  onDone,
}: ArchiveSheetProps & { onDone: () => void }) {
  const trips = useTrips();
  const [openTrip, setOpenTrip] = useState<ShoppingTrip | null>(null);
  if (!trips) return null;
  if (openTrip) {
    return (
      <TripNote
        trip={openTrip}
        onBack={() => setOpenTrip(null)}
        onCopy={async (items) => {
          const result = await copyTripItems(listId, addedBy, items);
          onAdded(result.departments);
          onDone();
          return result.added + result.merged;
        }}
      />
    );
  }
  if (trips.length === 0) return <p className={styles.hint}>{he.archiveEmpty}</p>;

  return (
    <ul className={styles.trips}>
      {trips.map((trip) => (
        <li key={trip.id}>
          <button type="button" className={styles.trip} onClick={() => setOpenTrip(trip)}>
            <span className={styles.tripTitle}>
              <HandText
                text={he.archiveTripLabel(trip.listName, dateFormat.format(trip.finishedAt))}
              />
            </span>
            <span className={styles.tripMeta}>
              {he.archiveTripMeta(
                members.get(trip.finishedBy)?.name ?? he.someone,
                trip.bought.length,
                trip.missing.length,
              )}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

interface TripNoteProps {
  trip: ShoppingTrip;
  onBack: () => void;
  onCopy: (items: TripItem[]) => Promise<number>;
}

/** One old note: what was bought and what was missing, with boxes to pick what to copy. */
function TripNote({ trip, onBack, onCopy }: TripNoteProps) {
  const showSnackbar = useUi((s) => s.showSnackbar);
  const all = [...trip.bought, ...trip.missing];
  const [chosen, setChosen] = useState<ReadonlySet<number>>(new Set());
  const toggle = (index: number) =>
    setChosen((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });

  const copy = async () => {
    try {
      const count = await onCopy(all.filter((_, index) => chosen.has(index)));
      showSnackbar({ message: he.addedCount(count) });
    } catch {
      showSnackbar({ message: he.errorGeneric });
    }
  };

  const section = (title: string, items: TripItem[], offset: number) =>
    items.length > 0 && (
      <section className={styles.tripSection}>
        <h3 className={styles.subtitle}>{title}</h3>
        <ul className={styles.tripItems}>
          {items.map((item, i) => (
            <li key={offset + i}>
              <label className={styles.tripItem}>
                <input
                  type="checkbox"
                  checked={chosen.has(offset + i)}
                  onChange={() => toggle(offset + i)}
                />
                <span className={styles.tripName}>
                  <bdi>{item.name}</bdi>
                </span>
                <span className={styles.tripAmount}>
                  <bdi dir="ltr">{formatQuantity(item.quantity)}</bdi> {he.units[item.unit]}
                </span>
              </label>
            </li>
          ))}
        </ul>
      </section>
    );

  return (
    <div className={styles.stack}>
      <button type="button" className={styles.back} onClick={onBack}>
        {he.archiveBack}
      </button>
      <p className={styles.summary}>
        <HandText text={he.archiveTripLabel(trip.listName, dateFormat.format(trip.finishedAt))} />
      </p>
      {section(he.archiveBought, trip.bought, 0)}
      {section(he.archiveMissing, trip.missing, trip.bought.length)}
      <button
        type="button"
        className="btn btn-secondary"
        onClick={() => setChosen(new Set(all.map((_, index) => index)))}
      >
        {he.archiveSelectAll}
      </button>
      <button
        type="button"
        className="btn btn-primary"
        disabled={chosen.size === 0}
        onClick={() => void copy()}
      >
        {he.archiveCopy(chosen.size)}
      </button>
    </div>
  );
}
