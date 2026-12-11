import { useEffect, useRef, type CSSProperties } from 'react';
import type { Member, ShoppingList } from '../../lib/types';
import { he } from '../../strings/he';
import styles from './ListHeader.module.css';
import { HandText } from '../../components/common/HandText';

interface ListHeaderProps {
  lists: readonly ShoppingList[];
  activeListId: string;
  onSelectList: (id: string) => void;
  onNewList: () => void;
  onOpenMenu: () => void;
  date: Date;
  leftToBuy: number;
  totalItems: number;
  members: readonly Member[];
  /** Synced mode: the family's inks become a button that opens the family sheet. */
  onOpenFamily?: () => void;
  /** Shown under the date when changes are waiting for the network. */
  syncNote?: string | undefined;
  /** Opens the explanation of working without a network. */
  onOpenSyncNote?: () => void;
  /** "I'm at the store" on this phone. */
  shopping: boolean;
  onStartShopping: () => void;
  onFinishShopping: () => void;
  onExitShopping: () => void;
  /** Other family members at the store right now. */
  othersShopping: readonly string[];
}

const dateFormat = new Intl.DateTimeFormat('he-IL', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

export function ListHeader({
  lists,
  activeListId,
  onSelectList,
  onNewList,
  onOpenMenu,
  date,
  leftToBuy,
  totalItems,
  members,
  onOpenFamily,
  syncNote,
  onOpenSyncNote,
  shopping,
  onStartShopping,
  onFinishShopping,
  onExitShopping,
  othersShopping,
}: ListHeaderProps) {
  // Keep the active list's tab in view (after returning from a sheet the strip may have scrolled).
  const tabsRef = useRef<HTMLElement>(null);
  useEffect(() => {
    tabsRef.current
      ?.querySelector('[aria-current="page"]')
      ?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [activeListId]);
  const inks = (
    <ul className={styles.inks} aria-label={he.familyInks}>
      {members.map((member) => (
        <li key={member.id} className={styles.ink} style={{ '--ink': member.ink } as CSSProperties}>
          <span className={styles.dot} aria-hidden="true" />
          {member.name}
        </li>
      ))}
    </ul>
  );

  return (
    <div className={styles.header} data-shopping={shopping}>
      <div className={styles.titleRow}>
        <h1 className={styles.title}>{he.appName}</h1>
        {totalItems > 0 && (
          <p className={styles.progress} aria-live="polite">
            <HandText text={he.leftToBuy(leftToBuy)} />
          </p>
        )}
      </div>

      <nav ref={tabsRef} className={styles.tabs} aria-label={he.lists}>
        {lists.map((list) => (
          <button
            key={list.id}
            type="button"
            className={styles.tab}
            aria-current={list.id === activeListId ? 'page' : undefined}
            onClick={() => onSelectList(list.id)}
          >
            {list.name}
          </button>
        ))}
        <button type="button" className={styles.tab} aria-label={he.newList} onClick={onNewList}>
          +
        </button>
      </nav>

      <div className={styles.metaRow}>
        <p className={styles.meta}>
          <time dateTime={date.toISOString().slice(0, 10)}>{dateFormat.format(date)}</time>
        </p>
        <button type="button" className={styles.menuButton} onClick={onOpenMenu}>
          <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
            <path d="M2 4 H14 M2 8 H14 M2 12 H14" />
          </svg>
          {he.menu}
        </button>
      </div>

      {shopping ? (
        <div className={styles.shoppingBar}>
          <p className={styles.shoppingNote}>{he.shoppingBanner}</p>
          <button type="button" className={styles.done} onClick={onFinishShopping}>
            {he.shoppingDone}
          </button>
          <button
            type="button"
            className={styles.exit}
            aria-label={he.shoppingExitLabel}
            onClick={onExitShopping}
          >
            {he.shoppingExit}
          </button>
        </div>
      ) : (
        <button type="button" className={styles.startShopping} onClick={onStartShopping}>
          {he.shoppingStart}
        </button>
      )}

      {othersShopping.length > 0 && (
        <p className={styles.othersShopping} role="status">
          {he.othersShopping(othersShopping.join(he.and))}
        </p>
      )}

      {syncNote && (
        <div role="status" className={styles.syncNoteRow}>
          <button type="button" className={styles.syncNote} onClick={onOpenSyncNote}>
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 9.6 4.2 4.2 0 0 0 7 18Z" />
              <path d="M4 4 20 20" />
            </svg>
            {syncNote}
          </button>
        </div>
      )}

      {onOpenFamily ? (
        <button
          type="button"
          className={`${styles.familyButton} ${styles.inks}`}
          onClick={onOpenFamily}
        >
          <span className="visually-hidden">{he.family}: </span>
          {members.map((member) => (
            <span
              key={member.id}
              className={styles.ink}
              style={{ '--ink': member.ink } as CSSProperties}
            >
              <span className={styles.dot} aria-hidden="true" />
              {member.name}
            </span>
          ))}
        </button>
      ) : (
        members.length > 1 && inks
      )}
    </div>
  );
}
