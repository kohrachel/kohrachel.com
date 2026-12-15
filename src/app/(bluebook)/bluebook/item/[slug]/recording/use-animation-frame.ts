import { useEffect, useEffectEvent, useRef } from "react";

/** Calls `onFrame` before every repaint while `active`. */
export function useAnimationFrame(active: boolean, onFrame: () => void) {
  const frame = useRef(0);
  const run = useEffectEvent(onFrame);
  useEffect(() => {
    if (!active) return;
    const loop = () => {
      run();
      frame.current = requestAnimationFrame(loop);
    };
    frame.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame.current);
  }, [active]);
}
