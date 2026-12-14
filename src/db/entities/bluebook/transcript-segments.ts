import {
  bigint,
  foreignKey,
  index,
  integer,
  primaryKey,
  text,
} from "drizzle-orm/pg-core";
import { bluebook } from "./schema";
import { recordings } from "./recordings";

// A recording's transcript, one row per stretch of speech, in order.
export const transcriptSegments = bluebook.table.withRLS(
  "transcript_segments",
  {
    recordingId: bigint("recording_id", { mode: "number" }).notNull(),
    position: integer().notNull(),
    startMs: bigint("start_ms", { mode: "number" }).notNull(),
    endMs: bigint("end_ms", { mode: "number" }).notNull(),
    // The voice's number within the recording, or null when its only voice is the recording's user.
    speaker: integer(),
    text: text().notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.recordingId, table.position],
      name: "transcript_segments_pkey",
    }),
    foreignKey({
      columns: [table.recordingId],
      foreignColumns: [recordings.id],
      name: "transcript_segments_recording_id_fkey",
    })
      .onDelete("cascade")
      .onUpdate("cascade"),
    index("transcript_segments_text_search_idx").using("pgroonga", table.text),
  ],
);

export type TranscriptSegment = typeof transcriptSegments.$inferSelect;
export type ITranscriptSegment = typeof transcriptSegments.$inferInsert;
