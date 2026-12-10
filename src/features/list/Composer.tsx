import { useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Sheet } from '../../components/common/Sheet';
import { QuantityInput } from '../../components/list/QuantityInput';
import { UnitPicker } from '../../components/list/UnitPicker';
import type { DepartmentId } from '../../lib/departments/departments';
import { addItem, findDuplicate, getProductMemory, increaseQuantity } from '../../lib/db/items';
import { formatQuantity } from '../../lib/list/format';
import { cleanPastedText, parseItems, REVIEW_THRESHOLD, type ParsedItem } from '../../lib/parser';
import { haptic } from '../../lib/platform/haptics';
import { completions } from '../../lib/suggest/autocomplete';
import type { Item, ProductMemory, UnitId } from '../../lib/types';
import { useUi } from '../../store/ui';
import { he } from '../../strings/he';
import { ConfirmItemsSheet } from '../add/ConfirmItemsSheet';
import { VoiceInput } from '../add/VoiceInput';
import { useProductMemory, useWaitingKeys } from './useListData';
import styles from './Composer.module.css';
import { useNow } from '../../hooks/useNow';

interface ComposerProps {
  listId: string;
  addedBy: string;
  /** Called with the departments that just received items, so collapsed ones can open. */
  onAdded: (departments: DepartmentId[]) => void;
}

interface Draft {
  name: string;
  quantity: number;
  unit: UnitId;
}

interface Confirming {
  items: ParsedItem[];
  /** Set when the items came from the microphone. */
  heard?: string | undefined;
}

const label = (quantity: number, unit: UnitId) => `${formatQuantity(quantity)} ${he.units[unit]}`;

export function Composer({ listId, addedBy, onAdded }: ComposerProps) {
  const inputId = useId();
  const unitGroup = useId();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const showSnackbar = useUi((s) => s.showSnackbar);

  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState<number | null>(1);
  const [unit, setUnit] = useState<UnitId>('unit');
  const [unitTouched, setUnitTouched] = useState(false);
  const [duplicate, setDuplicate] = useState<{ existing: Item; draft: Draft } | null>(null);
  const [confirming, setConfirming] = useState<Confirming | null>(null);
  const [thinking, setThinking] = useState(false);

  // The same parser as voice input: "3 מלפפונים 2 חלב" becomes two items.
  const parsed = useMemo(() => parseItems(name), [name]);
  const single = parsed.items.length === 1 ? parsed.items[0] : undefined;
  const textHasAmount = single !== undefined && (single.explicitQuantity || single.explicitUnit);
  const showPreview = parsed.items.length > 1 || textHasAmount;

  // Products written before that start with what is being typed ("2 חל" → חלב, חלה).
  const memories = useProductMemory();
  const waiting = useWaitingKeys(listId);
  const now = useNow();
  const suggestions = useMemo(
    () => (single && memories ? completions(single.name, memories, waiting ?? new Set(), now) : []),
    [single, memories, waiting, now],
  );

  const reset = () => {
    setName('');
    setQuantity(1);
    setUnit('unit');
    setUnitTouched(false);
    inputRef.current?.focus();
  };

  const write = async (draft: Draft) => {
    const item = await addItem({ listId, addedBy, ...draft });
    haptic('light');
    onAdded([item.department]);
  };

  /**
   * Shared by typing and voice: the local parse, a second opinion from the AI layer when the
   * parser was unsure (online only), and then always the "what I understood" screen.
   */
  const openConfirm = async (text: string, heard?: string) => {
    const local = parseItems(text);
    let refined = { items: local.items };
    if (local.needsReview) {
      // Loaded on demand: zod and the AI client stay out of the main bundle.
      const ai = await import('../../lib/ai/refine');
      if (ai.shouldAskAi(local)) refined = await ai.refineItems(cleanPastedText(text), local);
    }
    if (refined.items.length === 0) {
      showSnackbar({
        message: heard ? he.nothingUnderstoodHeard(heard) : he.nothingUnderstood,
      });
      return;
    }
    setConfirming({ items: refined.items, heard });
  };

  /**
   * The field is a one-row textarea, so a list pasted from a chat keeps its lines however it
   * arrives (a paste, or the keyboard's clipboard chip, which is no paste event). Several lines go
   * straight to the "what I understood" screen; a lone new line is Enter, which adds.
   */
  const change = (value: string) => {
    if (!value.includes('\n')) {
      setName(value);
      return;
    }
    if (!value.trim().includes('\n')) {
      setName(value.replace(/\r?\n/g, ''));
      formRef.current?.requestSubmit();
      return;
    }
    if (thinking) return;
    setName('');
    setThinking(true);
    openConfirm(value)
      .catch(() => showSnackbar({ message: he.errorGeneric }))
      .finally(() => setThinking(false));
  };

  const enter = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    formRef.current?.requestSubmit();
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim() || thinking) return;
    if (!single || single.confidence < REVIEW_THRESHOLD) {
      // Several items, or one we are unsure about: let the user check them first.
      setThinking(true);
      try {
        await openConfirm(name);
      } finally {
        setThinking(false);
      }
      return;
    }
    if (!single.explicitQuantity && quantity === null) {
      showSnackbar({ message: he.invalidQuantity });
      return;
    }
    try {
      const remembered =
        single.explicitUnit || unitTouched
          ? undefined
          : (await getProductMemory(single.name))?.unit;
      await submitDraft({
        name: single.name,
        quantity: single.explicitQuantity ? single.quantity : (quantity ?? 1),
        unit: single.explicitUnit ? single.unit : (remembered ?? unit),
      });
    } catch {
      showSnackbar({ message: he.errorGeneric });
    }
  };

  /** Writes the item, or asks first when it is already on the list. */
  const submitDraft = async (draft: Draft) => {
    // The field is free for the next item at once: what is typed meanwhile is not wiped later.
    reset();
    try {
      const existing = await findDuplicate(listId, draft.name);
      if (existing) setDuplicate({ existing, draft });
      else await write(draft);
    } catch (error) {
      setName(draft.name);
      throw error;
    }
  };

  /** A tapped completion: its name, with the typed amount or the one it is usually bought in. */
  const pickCompletion = async (memory: ProductMemory) => {
    if (!single) return;
    try {
      await submitDraft({
        name: memory.displayName ?? memory.key,
        quantity: single.explicitQuantity ? single.quantity : (quantity ?? 1),
        unit: single.explicitUnit ? single.unit : unitTouched ? unit : (memory.unit ?? unit),
      });
    } catch {
      showSnackbar({ message: he.errorGeneric });
    }
  };

  const resolveDuplicate = async (choice: 'increase' | 'separate') => {
    if (!duplicate) return;
    const { existing, draft } = duplicate;
    setDuplicate(null);
    try {
      if (choice === 'increase') {
        await increaseQuantity(existing.id, draft.quantity);
        haptic('light');
        onAdded([existing.department]);
        reset();
      } else {
        await write(draft);
      }
    } catch {
      showSnackbar({ message: he.errorGeneric });
    }
  };

  const expanded = name.trim().length > 0;
  const sameUnit = duplicate && duplicate.existing.unit === duplicate.draft.unit;

  return (
    <>
      <form
        ref={formRef}
        className={styles.composer}
        onSubmit={(e) => void submit(e)}
        data-expanded={expanded}
      >
        {expanded && suggestions.length > 0 && (
          <ul className={styles.completions} aria-label={he.completionsLabel}>
            {suggestions.map((memory) => {
              const shown = memory.displayName ?? memory.key;
              return (
                <li key={memory.key}>
                  <button
                    type="button"
                    className={styles.completion}
                    aria-label={he.completionAdd(shown)}
                    onClick={() => void pickCompletion(memory)}
                  >
                    {memory.isStaple && <span aria-hidden="true">{he.stapleMark} </span>}
                    <bdi>{shown}</bdi>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <div className={styles.row}>
          <label htmlFor={inputId} className="visually-hidden">
            {he.composerLabel}
          </label>
          <textarea
            ref={inputRef}
            id={inputId}
            className={styles.input}
            placeholder={he.composerPlaceholder}
            autoComplete="off"
            enterKeyHint="done"
            rows={1}
            wrap="off"
            value={name}
            onChange={(e) => change(e.target.value)}
            onKeyDown={enter}
          />
          {expanded ? (
            <button
              type="submit"
              className={styles.add}
              aria-label={thinking ? he.thinking : he.add}
              aria-busy={thinking}
              disabled={thinking}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M12 5 V19 M5 12 H19" />
              </svg>
            </button>
          ) : (
            <VoiceInput onResult={(text) => openConfirm(text, text)} />
          )}
        </div>
        {expanded && showPreview && (
          <p className={styles.preview} aria-live="polite">
            <span className={styles.previewLabel}>
              {parsed.items.length === 1 ? he.willAdd : he.willAddMany(parsed.items.length)}
            </span>{' '}
            {parsed.items.map((item, index) => (
              <span key={index} className={styles.previewItem}>
                <bdi>{item.name}</bdi>{' '}
                <span className={styles.previewAmount}>
                  <bdi dir="ltr">{formatQuantity(item.quantity)}</bdi> {he.units[item.unit]}
                </span>
              </span>
            ))}
          </p>
        )}
        {expanded && !showPreview && (
          <div className={styles.details}>
            <QuantityInput
              value={quantity ?? 1}
              unit={unit}
              onChange={setQuantity}
              label={he.quantity}
            />
            <UnitPicker
              name={unitGroup}
              value={unit}
              onChange={(next) => {
                setUnit(next);
                setUnitTouched(true);
              }}
            />
          </div>
        )}
      </form>

      <ConfirmItemsSheet
        items={confirming?.items ?? null}
        heard={confirming?.heard}
        listId={listId}
        addedBy={addedBy}
        onClose={() => setConfirming(null)}
        onAdded={(departments) => {
          onAdded(departments);
          reset();
        }}
      />

      <Sheet open={duplicate !== null} title={he.duplicateTitle} onClose={() => setDuplicate(null)}>
        {duplicate && (
          <div className={styles.duplicate}>
            <p>
              {he.duplicateBody(
                duplicate.existing.name,
                label(duplicate.existing.quantity, duplicate.existing.unit),
              )}
            </p>
            <div className={styles.duplicateActions}>
              {sameUnit && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => void resolveDuplicate('increase')}
                >
                  {he.duplicateIncrease(
                    label(
                      duplicate.existing.quantity + duplicate.draft.quantity,
                      duplicate.existing.unit,
                    ),
                  )}
                </button>
              )}
              <button
                type="button"
                className={sameUnit ? 'btn btn-secondary' : 'btn btn-primary'}
                onClick={() => void resolveDuplicate('separate')}
              >
                {he.duplicateAddAnyway}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDuplicate(null)}
              >
                {he.cancel}
              </button>
            </div>
          </div>
        )}
      </Sheet>
    </>
  );
}
