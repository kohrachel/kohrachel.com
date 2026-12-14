import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { entries, recordings, transcriptSegments } from "@/db/schema";
import type { TranscribeRecordingResult } from "@/domain-types/bluebook/recordings";
import { canPlayRecording, type Actor } from "@/lib/bluebook/permissions";
import { readAudio } from "@/services/storage/r2";
import {
  transcribe,
  type SpokenSegment,
} from "@/services/transcription/whisper";

/**
 * Saves a ready recording's transcript, if it has none yet. Safe to call
 * again: a recording is only ever transcribed once.
 */
export async function transcribeRecordingService(
  actor: Actor,
  recordingId: number,
): Promise<TranscribeRecordingResult> {
  const [recording] = await db
    .select({
      userId: recordings.userId,
      storageKey: recordings.storageKey,
      status: recordings.status,
      transcribedAt: recordings.transcribedAt,
      itemId: entries.itemId,
    })
    .from(recordings)
    .innerJoin(entries, eq(entries.id, recordings.entryId))
    .where(eq(recordings.id, recordingId));
  if (!recording || recording.status !== "ready") {
    return { ok: false, error: "That recording doesn't exist." };
  }
  if (!canPlayRecording(actor, recording.userId)) {
    return { ok: false, error: "You can't transcribe that recording." };
  }
  const { itemId } = recording;
  if (recording.transcribedAt) return { ok: true, itemId };

  const segments = await transcribe(await readAudio(recording.storageKey));
  await saveTranscript(recordingId, segments);
  return { ok: true, itemId };
}

/** Saves the segments and marks the recording transcribed, in one step. */
async function saveTranscript(recordingId: number, segments: SpokenSegment[]) {
  await db.transaction(async (tx) => {
    // Locks the recording, so two runs at once save one transcript.
    const [recording] = await tx
      .select({ transcribedAt: recordings.transcribedAt })
      .from(recordings)
      .where(eq(recordings.id, recordingId))
      .for("update");
    if (!recording || recording.transcribedAt) return;

    if (segments.length > 0) {
      await tx.insert(transcriptSegments).values(
        segments.map((segment, position) => ({
          recordingId,
          position,
          ...segment,
        })),
      );
    }
    await tx
      .update(recordings)
      .set({ transcribedAt: new Date() })
      .where(eq(recordings.id, recordingId));
  });
}
