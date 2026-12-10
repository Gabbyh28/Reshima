import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';

const LONG_PRESS_MS = 500;
const MOVE_TOLERANCE = 10;
export const SWIPE_THRESHOLD = 72;

/**
 * The physical direction the finger moved. Deliberately not logical (start/end): the meaning of
 * each direction is the familiar phone convention (swipe left to delete), the same in RTL.
 */
export type SwipeDirection = 'left' | 'right';

interface Options {
  onLongPress: () => void;
  onSwipe: (direction: SwipeDirection) => void;
}

/**
 * Pointer gestures for an item row: horizontal swipe (reported with its direction) and long press. Taps are left to the regular click handler; when a gesture
 * fired, `consumeClick()` returns true once so the click that follows is ignored.
 */
export function useItemGestures({ onLongPress, onSwipe }: Options) {
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const mode = useRef<'idle' | 'pressing' | 'swiping' | 'scrolling' | 'fired'>('idle');
  const suppressClick = useRef(false);
  const [offset, setOffset] = useState(0);

  const clearTimer = () => window.clearTimeout(timer.current);
  useEffect(() => clearTimer, []);

  const reset = useCallback(() => {
    clearTimer();
    start.current = null;
    mode.current = 'idle';
    setOffset(0);
  }, []);

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    start.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
    mode.current = 'pressing';
    suppressClick.current = false;
    clearTimer();
    timer.current = window.setTimeout(() => {
      if (mode.current !== 'pressing') return;
      mode.current = 'fired';
      suppressClick.current = true;
      onLongPress();
    }, LONG_PRESS_MS);
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const origin = start.current;
    if (!origin || origin.id !== event.pointerId) return;
    const dx = event.clientX - origin.x;
    const dy = event.clientY - origin.y;

    if (mode.current === 'pressing') {
      if (Math.abs(dy) > MOVE_TOLERANCE && Math.abs(dy) > Math.abs(dx)) {
        mode.current = 'scrolling';
        clearTimer();
      } else if (Math.abs(dx) > MOVE_TOLERANCE) {
        mode.current = 'swiping';
        clearTimer();
        event.currentTarget.setPointerCapture(event.pointerId);
      }
    }
    if (mode.current === 'swiping') {
      // Resist past the threshold, like paper being dragged.
      const sign = Math.sign(dx);
      const abs = Math.abs(dx);
      setOffset(
        sign * (abs < SWIPE_THRESHOLD ? abs : SWIPE_THRESHOLD + (abs - SWIPE_THRESHOLD) * 0.25),
      );
    }
  };

  const onPointerUp = (event: PointerEvent<HTMLElement>) => {
    const origin = start.current;
    if (mode.current === 'swiping' && origin) {
      suppressClick.current = true;
      const dx = event.clientX - origin.x;
      if (Math.abs(dx) >= SWIPE_THRESHOLD) onSwipe(dx < 0 ? 'left' : 'right');
    }
    reset();
  };

  const consumeClick = () => {
    const suppressed = suppressClick.current;
    suppressClick.current = false;
    return suppressed;
  };

  return {
    offset,
    swiping: offset !== 0,
    consumeClick,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: reset,
      onContextMenu: (event: { preventDefault: () => void }) => event.preventDefault(),
    },
  };
}
