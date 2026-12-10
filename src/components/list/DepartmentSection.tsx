import { AnimatePresence, motion } from 'motion/react';
import { useId, useState } from 'react';
import type { DepartmentGroup } from '../../lib/list/grouping';
import type { Member } from '../../lib/types';
import { normalizeName } from '../../lib/text/normalize';
import { HandText } from '../common/HandText';
import { he } from '../../strings/he';
import { ItemRow, type ItemActions } from './ItemRow';
import styles from './DepartmentSection.module.css';

interface DepartmentSectionProps {
  group: DepartmentGroup;
  members: ReadonlyMap<string, Member>;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  actions: ItemActions;
  /** Normalized names of the household's staples. */
  staples?: ReadonlySet<string>;
  /** Shopping mode: what was bought fades out and folds into one line. */
  shopping?: boolean;
}

export function DepartmentSection({
  group,
  members,
  collapsed,
  onToggleCollapsed,
  actions,
  staples,
  shopping = false,
}: DepartmentSectionProps) {
  const [showBought, setShowBought] = useState(false);
  const headingId = useId();
  const listId = useId();
  const label = he.departments[group.department];
  const remaining = group.items.filter((item) => item.status !== 'bought').length;
  const boughtCount = group.items.length - remaining;
  const folded = shopping && !showBought;
  const visible = folded ? group.items.filter((item) => item.status !== 'bought') : group.items;

  return (
    <section className={styles.section} aria-labelledby={headingId}>
      <h2 id={headingId} className={styles.heading}>
        <button
          type="button"
          className={styles.headingButton}
          aria-expanded={!collapsed}
          aria-controls={listId}
          aria-label={collapsed ? he.expand(label, remaining) : he.collapse(label)}
          onClick={onToggleCollapsed}
        >
          <span className={styles.headingText}>
            {label}
            <svg
              className={styles.underline}
              viewBox="0 0 100 8"
              preserveAspectRatio="none"
              aria-hidden="true"
              focusable="false"
            >
              <path d="M99 3 C 70 5.5, 40 1.5, 1 4.5" />
            </svg>
          </span>
          {collapsed && (
            <span className={styles.count} aria-hidden="true">
              ({remaining})
            </span>
          )}
          <svg
            className={styles.chevron}
            data-collapsed={collapsed}
            viewBox="0 0 16 16"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M3 6 L8 11 L13 6" />
          </svg>
        </button>
      </h2>
      <AnimatePresence initial={false}>
        {!collapsed && (
          <motion.ul
            id={listId}
            key="items"
            className={styles.items}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeInOut' }}
          >
            <AnimatePresence initial={false}>
              {visible.map((item) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  author={members.get(item.addedBy)}
                  actions={actions}
                  isStaple={staples?.has(normalizeName(item.name)) ?? false}
                />
              ))}
            </AnimatePresence>
            {shopping && boughtCount > 0 && (
              <li className={styles.foldedRow}>
                <button
                  type="button"
                  className={styles.folded}
                  aria-expanded={showBought}
                  aria-label={showBought ? he.boughtHide : he.boughtFoldedLabel(label, boughtCount)}
                  onClick={() => setShowBought((v) => !v)}
                >
                  <HandText text={he.boughtFolded(boughtCount)} />
                </button>
              </li>
            )}
          </motion.ul>
        )}
      </AnimatePresence>
    </section>
  );
}
