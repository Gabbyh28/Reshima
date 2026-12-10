import { HandText } from '../../components/common/HandText';
import { Sheet } from '../../components/common/Sheet';
import type { Item } from '../../lib/types';
import { useUi } from '../../store/ui';
import { he } from '../../strings/he';
import styles from './Archive.module.css';

interface FinishSheetProps {
  items: readonly Item[];
  /** Tears the sheet off and archives the trip. */
  onFinish: () => void;
}

/** The summary at the end of a trip: what was bought, what was missing, what is left. */
export function FinishSheet({ items, onFinish }: FinishSheetProps) {
  const open = useUi((s) => s.sheet.kind === 'finish');
  const closeSheet = useUi((s) => s.closeSheet);
  const bought = items.filter((item) => item.status === 'bought');
  const missing = items.filter((item) => item.status === 'missing');
  const left = items.filter((item) => item.status === 'toBuy');

  const list = (title: string, group: readonly Item[], tone: 'bought' | 'missing' | 'left') =>
    group.length > 0 && (
      <section className={styles.summaryGroup} data-tone={tone}>
        <h3 className={styles.subtitle}>{title}</h3>
        <p className={styles.names}>
          {group.map((item, index) => (
            <span key={item.id}>
              {index > 0 && ', '}
              <bdi>{item.name}</bdi>
            </span>
          ))}
        </p>
      </section>
    );

  return (
    <Sheet open={open} title={he.finishTitle} onClose={closeSheet}>
      {bought.length + missing.length === 0 ? (
        <p className={styles.hint}>{he.finishNothing}</p>
      ) : (
        <div className={styles.stack}>
          <p className={styles.summary}>
            <HandText text={he.finishSummary(bought.length, missing.length)} />
          </p>
          {list(he.finishBoughtList, bought, 'bought')}
          {list(he.finishMissingList, missing, 'missing')}
          {list(he.finishLeftList, left, 'left')}
          <p className={styles.hint}>{he.finishHint}</p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              closeSheet();
              onFinish();
            }}
          >
            {he.finishAction}
          </button>
          <button type="button" className="btn btn-secondary" onClick={closeSheet}>
            {he.cancel}
          </button>
        </div>
      )}
    </Sheet>
  );
}
