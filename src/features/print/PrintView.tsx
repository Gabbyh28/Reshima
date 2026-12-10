import type { CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { NOTE_LINES, printDensity, type PrintPage } from '../../lib/list/print';
import { formatQuantity } from '../../lib/list/format';
import { he } from '../../strings/he';
import styles from './PrintView.module.css';

const dateFormat = new Intl.DateTimeFormat('he-IL', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

/**
 * The printed pages: rendered next to the app (outside #root) and shown only in print media,
 * in plain black on white with an empty box to tick beside every product. Each list fits on one
 * sheet: the longer it is, the more columns and the tighter the rows (see printDensity).
 */
export function PrintView({ pages, date }: { pages: readonly PrintPage[]; date: Date }) {
  return createPortal(
    <div className={styles.print} data-testid="print-view">
      {pages.map((page) => {
        const { list, groups, count } = page;
        const density = printDensity(page);
        const style = {
          '--columns': density.columns,
          '--row': `${density.rowMm}mm`,
          '--font': `${density.fontPt}pt`,
        } as CSSProperties;
        return (
          <article
            key={list.id}
            className={styles.page}
            style={style}
            data-columns={density.columns}
          >
            <header className={styles.header}>
              <h1 className={styles.title}>{list.name}</h1>
              <p className={styles.meta}>
                {dateFormat.format(date)} · {he.printCount(count)}
              </p>
            </header>

            <div className={styles.columns}>
              {groups.map((group) => (
                <section key={group.department} className={styles.department}>
                  <h2 className={styles.heading}>{he.departments[group.department]}</h2>
                  <ul className={styles.items}>
                    {group.items.map((item) => (
                      <li key={item.id} className={styles.item} data-status={item.status}>
                        <span className={styles.box} aria-hidden="true">
                          {item.status === 'bought' ? '✓' : ''}
                        </span>
                        <span className={styles.name}>
                          {item.name}
                          {item.status === 'missing' && (
                            <span className={styles.note}> ({he.printMissing})</span>
                          )}
                        </span>
                        <span className={styles.quantity}>
                          <bdi dir="ltr">{formatQuantity(item.quantity)}</bdi> {he.units[item.unit]}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}

              <section className={styles.department}>
                <h2 className={styles.heading}>{he.printNotes}</h2>
                <ul className={styles.items}>
                  {Array.from({ length: NOTE_LINES }, (_, i) => (
                    <li key={i} className={styles.item}>
                      <span className={styles.box} aria-hidden="true" />
                      <span className={styles.blank} />
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </article>
        );
      })}
    </div>,
    document.body,
  );
}
