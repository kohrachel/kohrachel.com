"use client";

import "./recording.css";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { capture, type Capture } from "./capture";
import { formatClock, useBarCount, type Clip } from "./clip";

/** Level history kept while recording; the meter shows as many as fit. */
const HISTORY = 400;
/** Recording stops by itself here, keeping what was recorded. */
const LIMIT_MS = 2 * 60 * 60 * 1000;
/** The clock warns this long before the limit. */
const WARN_MS = 5 * 60 * 1000;

type Status = "starting" | "recording" | "denied" | "failed";

const PROBLEMS = {
  denied:
    "Your browser blocked the microphone. Allow it in the address bar, then tap Record again.",
  failed: "No microphone was found. Plug one in, then tap Record again.",
};

function problemOf(error: unknown): "denied" | "failed" {
  const blocked =
    error instanceof DOMException && error.name === "NotAllowedError";
  return blocked ? "denied" : "failed";
}

/**
 * Records from the microphone as soon as it mounts, with a running clock and
 * a live level. Stop hands back the clip. The microphone is released on Stop
 * and on unmount.
 */
export function Recorder({
  onDone,
  onDiscard,
  onProblem,
  onMinutesLeft,
}: {
  onDone: (clip: Clip) => void;
  onDiscard: () => void;
  /** The microphone was blocked or missing. */
  onProblem?: () => void;
  /** Minutes left before the 2 hour stop, once 5 or fewer; else null. */
  onMinutesLeft?: (minutes: number | null) => void;
}) {
  const [status, setStatus] = useState<Status>("starting");
  const [elapsed, setElapsed] = useState(0);
  const [levels, setLevels] = useState<number[]>([]);
  const [levelRef, levelCount] = useBarCount(4, 3);
  const active = useRef<Capture | null>(null);

  async function stop() {
    const current = active.current;
    if (!current) return;
    active.current = null;
    onDone(await current.stop());
  }
  const stopAtLimit = useEffectEvent(stop);
  const reportProblem = useEffectEvent(() => onProblem?.());
  const reportMinutesLeft = useEffectEvent((minutes: number | null) =>
    onMinutesLeft?.(minutes),
  );

  useEffect(() => {
    const unmounted = new AbortController();
    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => {
        if (unmounted.signal.aborted) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        active.current = capture(stream, (level, elapsedMs) => {
          setLevels((previous) => [...previous.slice(1 - HISTORY), level]);
          setElapsed(Math.min(elapsedMs, LIMIT_MS));
        });
        setStatus("recording");
      })
      .catch((error: unknown) => {
        if (unmounted.signal.aborted) return;
        reportProblem();
        setStatus(problemOf(error));
      });
    return () => {
      unmounted.abort();
      active.current?.release();
      active.current = null;
    };
  }, []);

  useEffect(() => {
    if (elapsed >= LIMIT_MS) void stopAtLimit();
  }, [elapsed]);

  const left = LIMIT_MS - elapsed;
  const warning = left <= WARN_MS;
  const minutesLeft = warning ? Math.max(1, Math.ceil(left / 60000)) : null;
  useEffect(() => reportMinutesLeft(minutesLeft), [minutesLeft]);

  if (status === "denied" || status === "failed") {
    return (
      <div className="bb-rec bb-rec--problem" role="alert">
        <p className="bb-rec__problem-title">bluebook can&apos;t hear you</p>
        <p className="bb-rec__problem-body">{PROBLEMS[status]}</p>
        <button type="button" className="bb-rec__link" onClick={onDiscard}>
          Back to writing
        </button>
      </div>
    );
  }

  // Quiet bars first, so the meter spans its width from the start.
  const quiet = Array<number>(Math.max(0, levelCount - levels.length)).fill(0);
  const bars = [...quiet, ...levels.slice(-levelCount)];

  return (
    <div className={`bb-rec ${warning ? "bb-rec--warning" : ""}`}>
      <div className="bb-rec__clock">
        <span
          className="bb-rec__rec"
          data-starting={status === "starting" || undefined}
        >
          <span aria-hidden="true" className="bb-rec__dot" />
          <span className="bb-rec__rec-label">REC</span>
        </span>
        <span className="bb-rec__time">{formatClock(elapsed)}</span>
      </div>
      <span className="bb-rec__level" aria-hidden="true" ref={levelRef}>
        {bars.map((level, index) => (
          <span
            key={index}
            style={{ height: `${Math.max(8, level * 100)}%` }}
          />
        ))}
      </span>
      <div className="bb-rec__actions">
        <button
          type="button"
          className="bb-rec__stop"
          disabled={status !== "recording"}
          onClick={() => void stop()}
          aria-label="Stop recording"
        >
          <span aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
