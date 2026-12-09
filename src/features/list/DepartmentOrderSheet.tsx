import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Sheet } from '../../components/common/Sheet';
import { setSetting } from '../../lib/db/settings';
import { DEFAULT_DEPARTMENT_ORDER, type DepartmentId } from '../../lib/departments/departments';
import { useUi } from '../../store/ui';
import { he } from '../../strings/he';
import styles from './DepartmentOrderSheet.module.css';

interface DepartmentOrderSheetProps {
  order: readonly DepartmentId[];
}

export function DepartmentOrderSheet({ order }: DepartmentOrderSheetProps) {
  const open = useUi((s) => s.sheet.kind === 'departmentOrder');
  const closeSheet = useUi((s) => s.closeSheet);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const save = (next: DepartmentId[]) => void setSetting('departmentOrder', next);
  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= order.length) return;
    save(arrayMove([...order], index, target));
  };
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = order.indexOf(active.id as DepartmentId);
    const to = order.indexOf(over.id as DepartmentId);
    save(arrayMove([...order], from, to));
  };

  return (
    <Sheet open={open} title={he.departmentOrder} onClose={closeSheet}>
      <p className={styles.hint}>{he.departmentOrderHint}</p>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={[...order]} strategy={verticalListSortingStrategy}>
          <ol className={styles.list}>
            {order.map((department, index) => (
              <SortableDepartment
                key={department}
                department={department}
                index={index}
                last={index === order.length - 1}
                onMove={move}
              />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
      <div className={styles.actions}>
        <button type="button" className="btn btn-primary" onClick={closeSheet}>
          {he.done}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => save([...DEFAULT_DEPARTMENT_ORDER])}
        >
          {he.resetOrder}
        </button>
      </div>
    </Sheet>
  );
}

interface SortableDepartmentProps {
  department: DepartmentId;
  index: number;
  last: boolean;
  onMove: (index: number, delta: -1 | 1) => void;
}

function SortableDepartment({ department, index, last, onMove }: SortableDepartmentProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: department,
  });
  const label = he.departments[department];

  return (
    <li
      ref={setNodeRef}
      className={styles.item}
      data-dragging={isDragging}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <button
        type="button"
        className={styles.handle}
        aria-label={he.dragHandle(label)}
        {...attributes}
        {...listeners}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
          <path d="M3 5 H13 M3 8 H13 M3 11 H13" />
        </svg>
      </button>
      <span className={styles.name}>
        <span className={styles.number}>{index + 1}.</span> {label}
      </span>
      <button
        type="button"
        className={styles.arrow}
        aria-label={he.moveUp(label)}
        disabled={index === 0}
        onClick={() => onMove(index, -1)}
      >
        ↑
      </button>
      <button
        type="button"
        className={styles.arrow}
        aria-label={he.moveDown(label)}
        disabled={last}
        onClick={() => onMove(index, 1)}
      >
        ↓
      </button>
    </li>
  );
}
