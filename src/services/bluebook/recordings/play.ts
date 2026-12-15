import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { recordings } from "@/db/schema";
import type { RecordingPlayUrlResult } from "@/domain-types/bluebook/recordings";
import { canPlayRecording, type Actor } from "@/lib/bluebook/permissions";
import { createAudioPlayUrl } from "@/services/storage/r2";

/** A link to play a ready recording from, if the actor may hear it. */
export async function recordingPlayUrlService(
  actor: Actor,
  recordingId: number,
): Promise<RecordingPlayUrlResult> {
  const [recording] = await db
    .select({
      userId: recordings.userId,
      storageKey: recordings.storageKey,
      status: recordings.status,
    })
    .from(recordings)
    .where(eq(recordings.id, recordingId));
  if (!recording || recording.status !== "ready") {
    return { ok: false, error: "That recording doesn't exist." };
  }
  if (!canPlayRecording(actor, recording.userId)) {
    return { ok: false, error: "You can't play that recording." };
  }
  return { ok: true, url: await createAudioPlayUrl(recording.storageKey) };
}
