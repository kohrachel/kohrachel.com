"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/server/bluebook/auth/gate";
import {
  MAX_WAVEFORM_SLICES,
  type FinishRecordingUploadResult,
  type RecordingPlayUrlResult,
  type StartRecordingUploadResult,
} from "@/domain-types/bluebook/recordings";
import { itemTag } from "@/services/bluebook/items/cache-tags";
import { recordingPlayUrlService } from "@/services/bluebook/recordings/play";
import {
  finishRecordingUploadService,
  startRecordingUploadService,
} from "@/services/bluebook/recordings/upload";

const startRecordingUploadSchema = z.object({
  entryId: z.number().int().positive(),
  contentType: z.string().max(100),
});

/** Starts a recording on an entry and returns the link to upload its file to. */
export async function startRecordingUpload(input: {
  entryId: number;
  contentType: string;
}): Promise<StartRecordingUploadResult> {
  const actor = await requireMember();
  const parsed = startRecordingUploadSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid" };
  const { entryId, contentType } = parsed.data;
  return startRecordingUploadService(actor, entryId, contentType);
}

const finishRecordingUploadSchema = z.object({
  recordingId: z.number().int().positive(),
  durationMs: z.number().int().positive(),
  waveform: z
    .array(z.number().int().min(0).max(100))
    .max(MAX_WAVEFORM_SLICES)
    .nullable(),
});

/** Marks a recording ready once its file is uploaded, and refreshes its item's page. */
export async function finishRecordingUpload(input: {
  recordingId: number;
  durationMs: number;
  waveform: number[] | null;
}): Promise<FinishRecordingUploadResult> {
  const actor = await requireMember();
  const parsed = finishRecordingUploadSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid" };
  const { recordingId, durationMs, waveform } = parsed.data;
  const result = await finishRecordingUploadService(
    actor,
    recordingId,
    durationMs,
    waveform,
  );
  if (result.ok) updateTag(itemTag(result.itemId));
  return result;
}

const recordingPlayUrlSchema = z.object({
  recordingId: z.number().int().positive(),
});

/** A short-lived link to play a recording from. */
export async function getRecordingPlayUrl(input: {
  recordingId: number;
}): Promise<RecordingPlayUrlResult> {
  const actor = await requireMember();
  const parsed = recordingPlayUrlSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid" };
  return recordingPlayUrlService(actor, parsed.data.recordingId);
}
