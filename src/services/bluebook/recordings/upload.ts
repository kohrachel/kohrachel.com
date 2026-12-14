import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { entries, items, recordings } from "@/db/schema";
import {
  MAX_RECORDING_BYTES,
  MAX_RECORDING_MS,
  RECORDING_EXTENSIONS,
  type FinishRecordingUploadResult,
  type StartRecordingUploadResult,
} from "@/domain-types/bluebook/recordings";
import { canEditEntry, type Actor } from "@/lib/bluebook/permissions";
import {
  audioSize,
  createAudioUploadUrl,
  deleteAudio,
} from "@/services/storage/r2";

/**
 * Starts a recording on an entry, if the actor may: saves it as `uploading`
 * and returns a link the browser uploads the file to.
 */
export async function startRecordingUploadService(
  actor: Actor,
  entryId: number,
  contentType: string,
): Promise<StartRecordingUploadResult> {
  const extension = RECORDING_EXTENSIONS[contentType];
  if (!extension) {
    return { ok: false, error: "That kind of file can't be uploaded." };
  }

  const [entry] = await db
    .select({ userId: entries.userId })
    .from(entries)
    .innerJoin(
      items,
      and(eq(items.id, entries.itemId), isNull(items.deletedAt)),
    )
    .where(eq(entries.id, entryId));
  if (!entry) return { ok: false, error: "That entry doesn't exist." };
  if (!canEditEntry(actor, entry.userId)) {
    return { ok: false, error: "You can only record on your own entries." };
  }

  const storageKey = `recordings/${actor.id}/${crypto.randomUUID()}.${extension}`;
  const uploadUrl = await createAudioUploadUrl(storageKey, contentType);
  const [recording] = await db
    .insert(recordings)
    .values({ entryId, userId: actor.id, storageKey, contentType })
    .returning({ id: recordings.id });
  return { ok: true, recordingId: recording.id, uploadUrl };
}

/**
 * Finishes a recording once the browser has uploaded its file, if the actor
 * may: marks it `ready`, or `failed` if the file is missing or over a limit.
 */
export async function finishRecordingUploadService(
  actor: Actor,
  recordingId: number,
  durationMs: number,
  waveform: number[] | null,
): Promise<FinishRecordingUploadResult> {
  const [recording] = await db
    .select({
      userId: recordings.userId,
      storageKey: recordings.storageKey,
      status: recordings.status,
      itemId: entries.itemId,
    })
    .from(recordings)
    .innerJoin(entries, eq(entries.id, recordings.entryId))
    .where(eq(recordings.id, recordingId));
  if (!recording) return { ok: false, error: "That recording doesn't exist." };
  if (!canEditEntry(actor, recording.userId)) {
    return { ok: false, error: "You can only finish your own recordings." };
  }
  const done = { ok: true as const, itemId: recording.itemId };
  if (recording.status === "ready") return done;
  if (recording.status === "failed") {
    return { ok: false, error: "That upload failed. Try again." };
  }

  const sizeBytes = await audioSize(recording.storageKey);
  const error = uploadProblem(sizeBytes, durationMs);
  if (!error) {
    await db
      .update(recordings)
      .set({ status: "ready", sizeBytes, durationMs, waveform })
      .where(eq(recordings.id, recordingId));
    return done;
  }

  await db
    .update(recordings)
    .set({ status: "failed" })
    .where(eq(recordings.id, recordingId));
  if (sizeBytes !== null) await deleteAudio(recording.storageKey);
  return { ok: false, error };
}

/** Why an uploaded file can't be kept, or null if it can. */
function uploadProblem(sizeBytes: number | null, durationMs: number) {
  if (sizeBytes === null) return "The file didn't arrive. Try again.";
  if (sizeBytes > MAX_RECORDING_BYTES)
    return "That file is larger than 100 MB.";
  if (durationMs > MAX_RECORDING_MS) {
    return "That recording is longer than 2 hours.";
  }
  return null;
}
