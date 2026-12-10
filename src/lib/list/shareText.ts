import type { DepartmentId } from '../departments/departments';
import type { Item, UnitId } from '../types';
import { formatQuantity } from './format';
import { groupByDepartment } from './grouping';

export interface ShareLabels {
  departments: Record<DepartmentId, string>;
  units: Record<UnitId, string>;
}

/** "2", "1½ ק"ג", or nothing for a single unit. */
function amount(item: Item, units: Record<UnitId, string>): string {
  if (item.unit === 'unit') return item.quantity === 1 ? '' : formatQuantity(item.quantity);
  return `${formatQuantity(item.quantity)} ${units[item.unit]}`;
}

/**
 * The list as a chat message (WhatsApp): what is still to buy, grouped by department in the
 * household's order, with *bold* headings. Pasted back into the app, it parses to the same items:
 * headings end with a colon and are skipped, bullets are stripped.
 */
export function shareText(
  title: string,
  items: readonly Item[],
  order: readonly DepartmentId[],
  labels: ShareLabels,
): string {
  const waiting = items.filter((item) => item.status !== 'bought');
  const sections = groupByDepartment(waiting, order).map(({ department, items: group }) =>
    [
      `*${labels.departments[department]}:*`,
      ...group.map(
        (item) => `• ${[item.name, amount(item, labels.units)].filter(Boolean).join(' ')}`,
      ),
    ].join('\n'),
  );
  return [`🛒 *${title}:*`, ...sections].join('\n\n');
}
