/** A recording larger than this is refused. */
export const MAX_RECORDING_BYTES = 100 * 1024 * 1024;
/** A recording longer than this is refused. */
export const MAX_RECORDING_MS = 2 * 60 * 60 * 1000;

/** The most slices a recording's waveform may have. */
export const MAX_WAVEFORM_SLICES = 200;

/** The audio formats a recording may be stored as, and the file extension of each. */
export const RECORDING_EXTENSIONS: Record<string, string> = {
  "audio/webm": "webm",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
  "audio/ogg": "ogg",
  "audio/flac": "flac",
};

export type StartRecordingUploadResult =
  | { ok: true; recordingId: number; uploadUrl: string }
  | { ok: false; error: string };

export type FinishRecordingUploadResult =
  { ok: true; itemId: number } | { ok: false; error: string };

export type RecordingPlayUrlResult =
  { ok: true; url: string } | { ok: false; error: string };

export type TranscribeRecordingResult =
  { ok: true; itemId: number } | { ok: false; error: string };
