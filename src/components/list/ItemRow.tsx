import type { CSSProperties } from 'react';
import { formatQuantity } from '../../lib/list/format';
import type { Item, Member } from '../../lib/types';
import { he } from '../../strings/he';
import { PenStrike } from './PenStrike';
import styles from './ItemRow.module.css';

interface ItemRowProps {
  item: Item;
  author: Member | undefined;
}

export function ItemRow({ item, author }: ItemRowProps) {
  const inkStyle = { '--ink': author?.ink ?? 'var(--ink-black)' } as CSSProperties;
  const statusLabel =
    item.status === 'bought' ? he.boughtLabel : item.status === 'missing' ? he.missingLabel : null;

  return (
    <li className={styles.row} data-status={item.status} style={inkStyle}>
      <span className={styles.name}>
        <bdi className={styles.nameText}>{item.name}</bdi>
        {item.status === 'bought' && <PenStrike />}
      </span>
      {item.status === 'missing' && (
        <span className={styles.missingMark} aria-hidden="true">
          {he.missingMark}
        </span>
      )}
      <span className={styles.quantity}>
        {/* The number is isolated as LTR so "1½" never renders as "½1" inside RTL text. */}
        <bdi dir="ltr">{formatQuantity(item.quantity)}</bdi> {he.units[item.unit]}
      </span>
      {statusLabel && <span className="visually-hidden">, {statusLabel}</span>}
      {author && <span className="visually-hidden">, {he.addedBy(author.name)}</span>}
    </li>
  );
}
