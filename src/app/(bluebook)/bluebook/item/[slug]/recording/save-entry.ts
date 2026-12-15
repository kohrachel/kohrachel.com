import { useState, useTransition } from "react";
import type { AddEntryInput } from "@/domain-types/bluebook/edit";
import { addEntry } from "@/server/bluebook/edit";
import {
  finishRecordingUpload,
  startRecordingUpload,
} from "@/server/bluebook/recordings";
import type { Clip } from "./clip";
import { measureClip, waveformOf } from "./measure-clip";

const SAVE_FAILED =
  "Couldn't save. Try again, or check you're still logged in.";
const UPLOAD_FAILED =
  "The entry is saved, but its recording didn't upload. Try again.";

/** Uploads the clip onto an entry; the error to show, or null once it's saved. */
async function uploadClip(entryId: number, clip: Clip): Promise<string | null> {
  // "audio/webm;codecs=opus" is stored as "audio/webm".
  const contentType = clip.blob.type.split(";")[0];
  const started = await startRecordingUpload({ entryId, contentType });
  if (!started.ok) return started.error;

  const put = await fetch(started.uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": contentType },
    body: clip.blob,
  });
  if (!put.ok) return UPLOAD_FAILED;

  const measure = await measureClip(clip.blob);
  const finished = await finishRecordingUpload({
    recordingId: started.recordingId,
    durationMs: Math.max(1, Math.round(measure?.durationMs ?? clip.durationMs)),
    waveform: measure ? waveformOf(measure.peaks) : null,
  });
  return finished.ok ? null : finished.error;
}

/**
 * Saves a new entry, then uploads its recording if it has one. If only the
 * upload fails, the entry is kept and saving again retries just the upload.
 */
export function useSaveEntry(onDone: () => void) {
  /** The entry, once saved, so a retry doesn't add it twice. */
  const [entryId, setEntryId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  /** The saved entry's id, or the error to show. */
  async function saveEntry(input: AddEntryInput) {
    if (entryId !== null) return { ok: true as const, entryId };
    const result = await addEntry(input);
    if (!result.ok) return result;
    if (!result.entryId) return { ok: false as const, error: SAVE_FAILED };
    setEntryId(result.entryId);
    return { ok: true as const, entryId: result.entryId };
  }

  function save(input: AddEntryInput, clip: Clip | null) {
    startTransition(async () => {
      const saved = await saveEntry(input).catch(() => ({
        ok: false as const,
        error: SAVE_FAILED,
      }));
      if (!saved.ok) return setError(saved.error);
      if (!clip) return onDone();

      const problem = await uploadClip(saved.entryId, clip).catch(
        () => UPLOAD_FAILED,
      );
      if (problem) return setError(problem);
      onDone();
    });
  }

  return { save, pending, error, entrySaved: entryId !== null };
}
