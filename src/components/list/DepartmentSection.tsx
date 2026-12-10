import { AnimatePresence, motion } from 'motion/react';
import { useId } from 'react';
import type { DepartmentGroup } from '../../lib/list/grouping';
import type { Member } from '../../lib/types';
import { normalizeName } from '../../lib/text/normalize';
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
}

export function DepartmentSection({
  group,
  members,
  collapsed,
  onToggleCollapsed,
  actions,
  staples,
}: DepartmentSectionProps) {
  const headingId = useId();
  const listId = useId();
  const label = he.departments[group.department];
  const remaining = group.items.filter((item) => item.status !== 'bought').length;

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
              {group.items.map((item) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  author={members.get(item.addedBy)}
                  actions={actions}
                  isStaple={staples?.has(normalizeName(item.name)) ?? false}
                />
              ))}
            </AnimatePresence>
          </motion.ul>
        )}
      </AnimatePresence>
    </section>
  );
}
