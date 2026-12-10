import { motion, type MotionStyle } from 'motion/react';
import { useEffect, useState, type CSSProperties } from 'react';
import { useItemGestures, SWIPE_THRESHOLD } from '../../hooks/useItemGestures';
import { formatQuantity } from '../../lib/list/format';
import type { Item, ItemStatus, Member } from '../../lib/types';
import { he } from '../../strings/he';
import { PenStrike, STRIKE_MS } from './PenStrike';
import styles from './ItemRow.module.css';

export interface ItemActions {
  toggleBought: (item: Item) => void;
  toggleMissing: (item: Item) => void;
  step: (item: Item, direction: 1 | -1) => void;
  edit: (item: Item, focus: 'name' | 'quantity') => void;
  remove: (item: Item) => void;
}

interface ItemRowProps {
  item: Item;
  author: Member | undefined;
  actions: ItemActions;
  /** A staple: marked with a handwritten star. */
  isStaple?: boolean;
}

/** Items added this recently are "written in" letter by letter when they appear. */
const FRESH_MS = 2500;
const MS_PER_LETTER = 55;

export function ItemRow({ item, author, actions, isStaple = false }: ItemRowProps) {
  const { offset, swiping, consumeClick, handlers } = useItemGestures({
    onLongPress: () => actions.toggleMissing(item),
    onSwipe: (direction) =>
      direction === 'left' ? actions.remove(item) : actions.toggleMissing(item),
  });

  // A tap shows the pen strike at once; the saved status follows when the stroke is done.
  const [optimistic, setOptimistic] = useState<ItemStatus | null>(null);
  const status = optimistic ?? item.status;

  // Animate only changes that happen while the row is on screen, not the initial render.
  const [previousStatus, setPreviousStatus] = useState<ItemStatus>(status);
  const [animateStrike, setAnimateStrike] = useState(false);
  if (previousStatus !== status) {
    setPreviousStatus(status);
    setAnimateStrike(status === 'bought');
  }
  const [savedStatus, setSavedStatus] = useState(item.status);
  if (savedStatus !== item.status) {
    setSavedStatus(item.status);
    setOptimistic(null);
  }
  useEffect(() => {
    if (!optimistic) return;
    // If saving failed, fall back to what is stored.
    const timer = window.setTimeout(() => setOptimistic(null), STRIKE_MS + 1500);
    return () => window.clearTimeout(timer);
  }, [optimistic]);

  // Reordering moves the element in the DOM, which restarts CSS animations; write in only once.
  const [isFresh, setIsFresh] = useState(
    () => Date.now() - Math.max(item.createdAt, item.arrivedAt ?? 0) < FRESH_MS,
  );
  const missingLabel = status === 'missing' ? he.statuses.toBuy : he.statuses.missing;

  const style = {
    '--ink': author?.ink ?? 'var(--ink-black)',
    '--write-ms': `${Math.min(1400, 250 + item.name.length * MS_PER_LETTER)}ms`,
    '--swipe': `${offset}px`,
    '--swipe-progress': Math.min(1, Math.abs(offset) / SWIPE_THRESHOLD),
  } as CSSProperties as MotionStyle;
  const bought = status === 'bought';

  return (
    <motion.li
      layout="position"
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.18 } }}
      transition={{ layout: { duration: 0.35, ease: 'easeInOut' } }}
      className={styles.row}
      data-status={status}
      data-swiping={swiping}
      style={style}
      {...handlers}
    >
      {/* The row slides away from the hint: left uncovers the right edge, and vice versa. */}
      <span className={styles.swipeHint} aria-hidden="true">
        {offset < 0 && <span className={styles.deleteHint}>{he.swipeDelete}</span>}
        {offset > 0 && <span className={styles.missingHint}>{missingLabel}</span>}
      </span>
      <div className={styles.content}>
        <button
          type="button"
          className={styles.toggle}
          aria-pressed={bought}
          onClick={() => {
            if (consumeClick()) return;
            if (status !== 'bought') setOptimistic('bought');
            actions.toggleBought(item);
          }}
        >
          <span className={styles.name}>
            <bdi
              className={styles.nameText}
              data-fresh={isFresh}
              onAnimationEnd={() => setIsFresh(false)}
            >
              {item.name}
            </bdi>
            {bought && <PenStrike animate={animateStrike} />}
          </span>
          {isStaple && (
            <span className={styles.stapleMark} aria-hidden="true">
              {he.stapleMark}
            </span>
          )}
          {isStaple && <span className="visually-hidden">, {he.staple}</span>}
          {status === 'missing' && (
            <span className={styles.missingMark} aria-hidden="true">
              {he.missingMark}
            </span>
          )}
          {status !== 'toBuy' && (
            <span className="visually-hidden">
              , {status === 'bought' ? he.boughtLabel : he.missingLabel}
            </span>
          )}
          {author && <span className="visually-hidden">, {he.addedBy(author.name)}</span>}
        </button>

        <div className={styles.quantityControl}>
          {!bought && (
            <button
              type="button"
              className={styles.stepper}
              aria-label={he.decrease(item.name)}
              onClick={() => actions.step(item, -1)}
            >
              <span aria-hidden="true">−</span>
            </button>
          )}
          <button
            type="button"
            className={styles.quantity}
            aria-label={`${formatQuantity(item.quantity)} ${he.units[item.unit]}. ${he.editQuantity(item.name)}`}
            onClick={() => actions.edit(item, 'quantity')}
          >
            {/* Isolated as LTR so "1½" never renders as "½1" inside RTL text. */}
            <span>
              <bdi dir="ltr">{formatQuantity(item.quantity)}</bdi> {he.units[item.unit]}
            </span>
          </button>
          {!bought && (
            <button
              type="button"
              className={styles.stepper}
              aria-label={he.increase(item.name)}
              onClick={() => actions.step(item, 1)}
            >
              <span aria-hidden="true">+</span>
            </button>
          )}
        </div>
      </div>
    </motion.li>
  );
}
