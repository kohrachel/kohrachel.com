"use client";

import "./recording.css";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { getRecordingPlayUrl } from "@/server/bluebook/recordings";
import { formatClock, resample, useBarCount, type Clip } from "./clip";
import { measureClip, type Measure } from "./measure-clip";
import { useAnimationFrame } from "./use-animation-frame";
import { useScrub } from "./use-scrub";

/** The arrow keys move this far. */
const KEY_STEP_MS = 5000;
/** A bar's height before the waveform is known, from 0 to 1. */
const FLAT = 0.15;

/** A clip still in the browser. `tools` (Redo, Remove) sit at its end. */
export function RecordedClip({
  clip,
  tools,
}: {
  clip: Clip;
  tools?: ReactNode;
}) {
  const [measured, setMeasured] = useState<{
    blob: Blob;
    measure: Measure;
  } | null>(null);
  useEffect(() => {
    const unmounted = new AbortController();
    void measureClip(clip.blob).then((measure) => {
      if (!measure || unmounted.signal.aborted) return;
      setMeasured({ blob: clip.blob, measure });
    });
    return () => unmounted.abort();
  }, [clip.blob]);

  // A measure of an earlier clip doesn't describe this one.
  const measure = measured?.blob === clip.blob ? measured.measure : null;
  return (
    <ClipPlayer
      url={clip.url}
      peaks={measure?.peaks ?? null}
      durationMs={measure?.durationMs ?? clip.durationMs}
      tools={tools}
    />
  );
}

/** A saved recording on its entry. Its file loads on the first play. */
export function SavedClip({
  recordingId,
  durationMs,
  waveform,
}: {
  recordingId: number;
  durationMs: number;
  waveform: number[] | null;
}) {
  const peaks = useMemo(
    () => waveform?.map((level) => level / 100) ?? null,
    [waveform],
  );
  async function loadUrl() {
    const result = await getRecordingPlayUrl({ recordingId });
    return result.ok ? result.url : null;
  }
  return (
    <ClipPlayer
      loadUrl={loadUrl}
      peaks={peaks}
      durationMs={durationMs}
      compact
    />
  );
}

/**
 * Play and pause, a waveform to tap or drag, and a clock. `loadUrl` fetches
 * the file's link when it is first needed.
 */
function ClipPlayer({
  url,
  loadUrl,
  peaks,
  durationMs,
  compact = false,
  tools,
}: {
  url?: string;
  loadUrl?: () => Promise<string | null>;
  peaks: number[] | null;
  durationMs: number;
  compact?: boolean;
  tools?: ReactNode;
}) {
  const [waveRef, barCount] = useBarCount(3, 3);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  /** How far through the clip, from 0 to 1. */
  const [progress, setProgress] = useState(0);
  const [failed, setFailed] = useState(false);

  /** The audio element once its file is set, or null if the file can't be reached. */
  const loading = useRef<Promise<HTMLAudioElement | null> | null>(null);
  function loadedAudio() {
    const audio = audioRef.current;
    if (!audio || !loadUrl) return Promise.resolve(audio);
    loading.current ??= loadUrl()
      .catch(() => null)
      .then((link) => {
        setFailed(!link);
        if (!link) {
          loading.current = null;
          return null;
        }
        audio.src = link;
        return audio;
      });
    return loading.current;
  }

  function play(audio: HTMLAudioElement) {
    void audio.play().catch(() => setFailed(true));
  }

  async function toggle() {
    const audio = await loadedAudio();
    if (!audio) return;
    if (audio.paused) play(audio);
    else audio.pause();
  }

  /** Moves playback to `fraction` of the clip. */
  async function seek(fraction: number, thenPlay = false) {
    const at = Math.min(1, Math.max(0, fraction));
    setProgress(at);
    const audio = await loadedAudio();
    if (!audio) return;
    audio.currentTime = (at * durationMs) / 1000;
    if (thenPlay) play(audio);
  }

  // timeupdate fires only about four times a second, so while playing, read
  // the position every frame to sweep the waveform smoothly.
  useAnimationFrame(playing, () => {
    const audio = audioRef.current;
    if (audio) setProgress((audio.currentTime * 1000) / durationMs);
  });

  // Dragging pauses, and letting go resumes if it was playing.
  const resume = useRef(false);
  const scrub = useScrub(waveRef, {
    onStart: () => {
      resume.current = !(audioRef.current?.paused ?? true);
      audioRef.current?.pause();
    },
    onMove: setProgress,
    onEnd: (fraction) => {
      void seek(fraction, resume.current);
      resume.current = false;
    },
  });

  function onKeyDown(event: KeyboardEvent<HTMLSpanElement>) {
    const step = KEY_STEP_MS / durationMs;
    const moves: Record<string, number> = {
      ArrowLeft: progress - step,
      ArrowDown: progress - step,
      ArrowRight: progress + step,
      ArrowUp: progress + step,
      Home: 0,
      End: 1,
    };
    if (!(event.key in moves)) return;
    event.preventDefault();
    void seek(moves[event.key]);
  }

  function clock() {
    if (failed) return "Can’t play";
    const started = playing || scrub.scrubbing || progress > 0;
    if (!started) return formatClock(durationMs);
    // The nearest second, so a tap at 2.0s never reads 0:01.
    return formatClock(Math.round((progress * durationMs) / 1000) * 1000);
  }

  const bars = peaks
    ? resample(peaks, barCount)
    : Array<number>(barCount).fill(FLAT);
  const scrubbedBar = scrub.scrubbing ? Math.floor(progress * barCount) : -1;

  return (
    <div className={`bb-clip ${compact ? "bb-clip--compact" : ""}`}>
      <audio
        ref={audioRef}
        src={url}
        preload={url ? "auto" : "none"}
        onError={() => {
          // A saved link expires, so the next play fetches a fresh one.
          loading.current = null;
          setFailed(true);
        }}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setProgress(0);
        }}
      />
      <button
        type="button"
        className="bb-clip__play"
        onClick={() => void toggle()}
        aria-label={playing ? "Pause" : "Play"}
      >
        {playing ? <PauseIcon /> : <PlayIcon />}
      </button>
      <span
        className="bb-clip__wave"
        ref={waveRef}
        role="slider"
        tabIndex={0}
        aria-label="Position"
        aria-valuemin={0}
        aria-valuemax={Math.round(durationMs / 1000)}
        aria-valuenow={Math.round((progress * durationMs) / 1000)}
        aria-valuetext={`${formatClock(progress * durationMs)} of ${formatClock(durationMs)}`}
        data-scrubbing={scrub.scrubbing || undefined}
        onKeyDown={onKeyDown}
        {...scrub.handlers}
      >
        {bars.map((peak, index) => (
          <span
            key={index}
            data-scrubbed={index === scrubbedBar || undefined}
            style={
              {
                height: `${Math.max(12, peak * 100)}%`,
                // How much of this bar has played, 0 to 1, so the bar the
                // playhead is in fills in gradually.
                "--played": Math.min(
                  1,
                  Math.max(0, progress * barCount - index),
                ),
              } as CSSProperties
            }
          />
        ))}
      </span>
      <span
        className="bb-clip__length"
        style={{ minWidth: `${formatClock(durationMs).length}ch` }}
      >
        {clock()}
      </span>
      {tools && <span className="bb-clip__tools">{tools}</span>}
    </div>
  );
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 14 16" aria-hidden="true">
      <path d="M2 1.5 L13 8 L2 14.5 Z" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 14 16" aria-hidden="true">
      <rect x="2" y="1" width="3.5" height="14" rx="1" />
      <rect x="8.5" y="1" width="3.5" height="14" rx="1" />
    </svg>
  );
}
