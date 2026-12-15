import type { Clip } from "./clip";

/** Enough for speech, and keeps 2 hours near 30 MB, under the upload limit. */
const VOICE_BITS_PER_SECOND = 32_000;
/** How often the level and the clock are reported. */
const TICK_MS = 80;

export type Capture = {
  /** Ends the recording and resolves with it. */
  stop: () => Promise<Clip>;
  /** Frees the microphone, throwing away anything not stopped. */
  release: () => void;
};

/** How loud the microphone is right now, from 0 to 1. */
function loudness(analyser: AnalyserNode) {
  const samples = new Uint8Array(analyser.fftSize);
  analyser.getByteTimeDomainData(samples);
  const power =
    samples.reduce((sum, sample) => sum + (sample - 128) ** 2, 0) /
    samples.length;
  return Math.min(1, Math.sqrt(power) / 40);
}

/**
 * Records `stream`, calling `onTick` with the loudness and the time recorded
 * so far.
 */
export function capture(
  stream: MediaStream,
  onTick: (level: number, elapsedMs: number) => void,
): Capture {
  const context = new AudioContext();
  const analyser = context.createAnalyser();
  analyser.fftSize = 1024;
  context.createMediaStreamSource(stream).connect(analyser);

  const recorder = new MediaRecorder(stream, {
    audioBitsPerSecond: VOICE_BITS_PER_SECOND,
  });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => chunks.push(event.data);
  const startedAt = performance.now();
  recorder.start(250);

  const timer = setInterval(
    () => onTick(loudness(analyser), performance.now() - startedAt),
    TICK_MS,
  );

  const release = () => {
    clearInterval(timer);
    stream.getTracks().forEach((track) => track.stop());
    if (context.state !== "closed") void context.close();
  };

  const stop = () =>
    new Promise<Clip>((resolve) => {
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: recorder.mimeType });
        resolve({
          blob,
          url: URL.createObjectURL(blob),
          durationMs: performance.now() - startedAt,
        });
      };
      recorder.stop();
      release();
    });

  return { stop, release };
}
