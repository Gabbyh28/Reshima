import { useMemo, useState } from 'react';
import { HandText } from '../../components/common/HandText';
import { Sheet } from '../../components/common/Sheet';
import { formatQuantity } from '../../lib/list/format';
import { copyText, openWhatsApp } from '../../lib/platform/share';
import { recapYears, yearRecap, type YearRecap } from '../../lib/recap/yearRecap';
import type { Member } from '../../lib/types';
import { useUi } from '../../store/ui';
import { he } from '../../strings/he';
import { useTrips } from '../list/useListData';
import styles from './RecapSheet.module.css';

interface RecapSheetProps {
  members: ReadonlyMap<string, Member>;
}

const weekdayName = (weekday: number) =>
  // 2026-11-01 was a Sunday: add the weekday to reach it.
  new Intl.DateTimeFormat('he-IL', { weekday: 'long' }).format(new Date(2026, 10, 1 + weekday));
const monthName = (month: number) =>
  new Intl.DateTimeFormat('he-IL', { month: 'long' }).format(new Date(2026, month, 1));

/** "סיכום השנה": a year of shopping from the archive, as a few cards to scroll through. */
export function RecapSheet({ members }: RecapSheetProps) {
  const open = useUi((s) => s.sheet.kind === 'recap');
  const closeSheet = useUi((s) => s.closeSheet);
  return (
    <Sheet open={open} title={he.recapTitle} onClose={closeSheet}>
      {open && <RecapContent members={members} />}
    </Sheet>
  );
}

function RecapContent({ members }: RecapSheetProps) {
  const trips = useTrips();
  const showSnackbar = useUi((s) => s.showSnackbar);
  const years = useMemo(() => recapYears(trips ?? []), [trips]);
  const [chosen, setChosen] = useState<number | null>(null);
  // This year; in January, the year that just ended (recap season).
  const now = new Date();
  const preferred = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
  const year = chosen ?? (years.includes(preferred) ? preferred : years[0]);
  const recap = useMemo(
    () => (trips && year !== undefined ? yearRecap(trips, year) : undefined),
    [trips, year],
  );
  if (!trips) return null;
  if (!recap || recap.trips === 0) return <p className={styles.hint}>{he.recapEmpty}</p>;

  const nameOf = (id: string) => members.get(id)?.name ?? he.someone;
  const family = members.size > 1;
  const message = recapMessage(recap, nameOf, family);

  return (
    <div className={styles.recap}>
      {years.length > 1 && (
        <div className={styles.years} role="group" aria-label={he.recapYearsLabel}>
          {years.map((y) => (
            <button
              key={y}
              type="button"
              className={styles.year}
              aria-pressed={y === recap.year}
              onClick={() => setChosen(y)}
            >
              {y}
            </button>
          ))}
        </div>
      )}

      <section className={`${styles.card} ${styles.hero}`}>
        <h3 className={styles.heroTitle}>
          <HandText text={he.recapHeroTitle(recap.year)} />
        </h3>
        <p className={styles.big}>
          <HandText text={he.recapTrips(recap.trips)} />
        </p>
        <p>{he.recapItems(recap.itemsBought)}</p>
        <p>{he.recapDistinct(recap.distinctProducts)}</p>
      </section>

      {recap.topProducts[0] && (
        <section className={styles.card}>
          <h3>{he.recapTopTitle}</h3>
          <p className={styles.big}>
            <bdi>{recap.topProducts[0].name}</bdi>
          </p>
          <p>{he.recapTopCount(recap.topProducts[0].trips)}</p>
          {recap.topProducts.length > 1 && (
            <p className={styles.muted}>
              {he.recapRunnersUp}{' '}
              {recap.topProducts
                .slice(1)
                .map((p) => p.name)
                .join(' · ')}
            </p>
          )}
        </section>
      )}

      {recap.favoriteWeekday && recap.busiestMonth && (
        <section className={styles.card}>
          <h3>{he.recapDayTitle}</h3>
          <p className={styles.big}>{weekdayName(recap.favoriteWeekday.weekday)}</p>
          <p>{he.recapDayCount(recap.favoriteWeekday.trips)}</p>
          <p className={styles.muted}>
            {he.recapBusiestMonth(monthName(recap.busiestMonth.month), recap.busiestMonth.trips)}
          </p>
        </section>
      )}

      {family && recap.topShopper && recap.topWriter && (
        <section className={styles.card}>
          <h3>{he.recapPeopleTitle}</h3>
          <p>{he.recapTopShopper(nameOf(recap.topShopper.id), recap.topShopper.count)}</p>
          <p>{he.recapTopWriter(nameOf(recap.topWriter.id), recap.topWriter.count)}</p>
        </section>
      )}

      {recap.topDepartment && (
        <section className={styles.card}>
          <h3>{he.recapDepartmentTitle}</h3>
          <p className={styles.big}>{he.departments[recap.topDepartment.department]}</p>
          <p>{he.recapDepartmentCount(recap.topDepartment.items)}</p>
        </section>
      )}

      {recap.elusive && (
        <section className={styles.card}>
          <h3>{he.recapElusiveTitle}</h3>
          <p className={styles.big}>
            <bdi>{recap.elusive.name}</bdi>
          </p>
          <p>{he.recapElusive(recap.elusive.trips)}</p>
        </section>
      )}

      {recap.produceKg > 0 && (
        <section className={styles.card}>
          <h3>{he.recapProduceTitle}</h3>
          <p className={styles.big}>
            <HandText text={`${formatQuantity(recap.produceKg)} ${he.units.kg}`} />
          </p>
        </section>
      )}

      <button type="button" className="btn btn-primary" onClick={() => openWhatsApp(message)}>
        {he.recapShare}
      </button>
      <button
        type="button"
        className="btn btn-secondary"
        onClick={() =>
          void copyText(message).then((ok) =>
            showSnackbar({ message: ok ? he.shareCopied : he.errorGeneric }),
          )
        }
      >
        {he.shareCopy}
      </button>
    </div>
  );
}

/** The recap as a chat message, one line per card. */
function recapMessage(recap: YearRecap, nameOf: (id: string) => string, family: boolean): string {
  const top = recap.topProducts[0];
  const lines = [
    he.recapShareHeading(recap.year),
    `🛒 ${he.recapTrips(recap.trips)} · ${he.recapItems(recap.itemsBought)}`,
    top && `🏆 ${he.recapTopTitle}: ${top.name} (${he.recapTopCount(top.trips)})`,
    recap.favoriteWeekday &&
      `📅 ${he.recapDayTitle}: ${weekdayName(recap.favoriteWeekday.weekday)}`,
    family &&
      recap.topShopper &&
      `👑 ${he.recapTopShopper(nameOf(recap.topShopper.id), recap.topShopper.count)}`,
    recap.topDepartment &&
      `❤️ ${he.recapDepartmentTitle}: ${he.departments[recap.topDepartment.department]}`,
    recap.elusive &&
      `🕵️ ${he.recapElusiveTitle}: ${recap.elusive.name} (${he.recapElusive(recap.elusive.trips)})`,
    recap.produceKg > 0 &&
      `🥕 ${he.recapProduceTitle}: ${he.recapProduce(formatQuantity(recap.produceKg))}`,
  ];
  return lines.filter((line): line is string => typeof line === 'string').join('\n');
}
