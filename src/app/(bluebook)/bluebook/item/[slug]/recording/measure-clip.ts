import { MAX_WAVEFORM_SLICES } from "@/domain-types/bluebook/recordings";
import { resample } from "./clip";

/** Waveform detail decoded once, then resampled to the bars that fit. */
const DETAIL = 1000;

export type Measure = {
  /** Loudness of each stretch of the clip, from 0 to 1. */
  peaks: number[];
  durationMs: number;
};

/** The loudest sample in each of `DETAIL` stretches, scaled so the loudest is 1. */
function peaksOf(audio: AudioBuffer) {
  const channel = audio.getChannelData(0);
  const size = Math.max(1, Math.floor(channel.length / DETAIL));
  const raw = Array.from({ length: DETAIL }, (_, index) =>
    channel
      .subarray(index * size, (index + 1) * size)
      .reduce((max, sample) => Math.max(max, Math.abs(sample)), 0),
  );
  const loudest = Math.max(...raw, 0.01);
  return raw.map((peak) => peak / loudest);
}

/** Null for a format the browser can't decode: it still plays, without a waveform. */
async function decode(blob: Blob): Promise<Measure | null> {
  const context = new AudioContext();
  try {
    const audio = await context.decodeAudioData(await blob.arrayBuffer());
    return { peaks: peaksOf(audio), durationMs: audio.duration * 1000 };
  } catch {
    return null;
  } finally {
    void context.close();
  }
}

const measured = new WeakMap<Blob, Promise<Measure | null>>();

/** A clip's waveform and exact length, decoded once per clip. */
export function measureClip(blob: Blob) {
  const cached = measured.get(blob);
  if (cached) return cached;
  const measure = decode(blob);
  measured.set(blob, measure);
  return measure;
}

/** `peaks` as the whole numbers from 0 to 100 that are saved with a recording. */
export function waveformOf(peaks: number[]) {
  return resample(peaks, Math.min(peaks.length, MAX_WAVEFORM_SLICES)).map(
    (peak) => Math.round(peak * 100),
  );
}
