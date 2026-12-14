import { useRef, useState, type PointerEvent, type RefObject } from "react";

/** A finger has to move this far before it counts as a drag. */
const SLOP_PX = 6;

type Drag = { id: number; x: number; y: number; scrubbing: boolean };

const clamp = (fraction: number) => Math.min(1, Math.max(0, fraction));

/**
 * Tap or drag across `track` to pick a position from 0 to 1. A tap picks at
 * once; a mostly sideways drag scrubs; a mostly vertical one is left to
 * scroll the page.
 */
export function useScrub(
  track: RefObject<HTMLElement | null>,
  {
    onStart,
    onMove,
    onEnd,
  }: {
    /** A drag began. */
    onStart: () => void;
    /** The position under the pointer, while dragging. */
    onMove: (fraction: number) => void;
    /** The position picked, by a tap or at the end of a drag. */
    onEnd: (fraction: number) => void;
  },
) {
  const drag = useRef<Drag | null>(null);
  const [scrubbing, setScrubbing] = useState(false);

  function fractionAt(clientX: number) {
    const box = track.current?.getBoundingClientRect();
    if (!box) return 0;
    return clamp((clientX - box.left) / box.width);
  }

  function startScrub(event: PointerEvent<HTMLElement>, current: Drag) {
    drag.current = { ...current, scrubbing: true };
    event.currentTarget.setPointerCapture(event.pointerId);
    setScrubbing(true);
    onStart();
    onMove(fractionAt(event.clientX));
  }

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    if (event.button !== 0) return;
    const current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      scrubbing: false,
    };
    drag.current = current;
    // A mouse never scrolls, so it can scrub straight away.
    if (event.pointerType === "mouse") startScrub(event, current);
  }

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    if (current.scrubbing) return onMove(fractionAt(event.clientX));

    const dx = Math.abs(event.clientX - current.x);
    const dy = Math.abs(event.clientY - current.y);
    if (dy > SLOP_PX && dy > dx) drag.current = null;
    else if (dx > SLOP_PX) startScrub(event, current);
  }

  function onPointerUp(event: PointerEvent<HTMLElement>) {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    drag.current = null;
    setScrubbing(false);
    onEnd(fractionAt(event.clientX));
  }

  function onPointerCancel() {
    drag.current = null;
    setScrubbing(false);
  }

  return {
    scrubbing,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel },
  };
}
