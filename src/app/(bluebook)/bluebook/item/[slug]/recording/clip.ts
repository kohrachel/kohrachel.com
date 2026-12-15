import { useEffect, useRef, useState } from "react";

/** A recording held in the browser, before it is uploaded. */
export type Clip = {
  blob: Blob;
  url: string;
  durationMs: number;
};

/** "0:42", or "1:02:05" past an hour. */
export function formatClock(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, "0");
  return hours
    ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}`
    : `${minutes}:${seconds}`;
}

/**
 * How many bars of `bar` px with `gap` px between them fit across the
 * element, kept up to date as it resizes.
 */
export function useBarCount(bar: number, gap: number) {
  const ref = useRef<HTMLSpanElement>(null);
  const [count, setCount] = useState(0);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width;
      setCount(Math.max(1, Math.floor((width + gap) / (bar + gap))));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [bar, gap]);
  return [ref, count] as const;
}

/** `peaks` squeezed or stretched to `count` bars, keeping each loudest. */
export function resample(peaks: number[], count: number) {
  return Array.from({ length: count }, (_, index) => {
    const from = Math.floor((index * peaks.length) / count);
    const to = Math.max(
      from + 1,
      Math.floor(((index + 1) * peaks.length) / count),
    );
    return Math.max(...peaks.slice(from, to));
  });
}
