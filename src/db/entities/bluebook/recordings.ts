import {
  bigint,
  foreignKey,
  index,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { bluebook } from "./schema";
import { entries } from "./entries";
import { users } from "./users";

export const recordingStatus = bluebook.enum("recording_status", [
  "uploading",
  "ready",
  "failed",
]);

// One row per audio file attached to an entry.
export const recordings = bluebook.table.withRLS(
  "recordings",
  {
    id: bigint({ mode: "number" }).generatedByDefaultAsIdentity(),
    entryId: bigint("entry_id", { mode: "number" }).notNull(),
    userId: bigint("user_id", { mode: "number" }).notNull(),
    storageKey: text("storage_key").notNull(),
    contentType: text("content_type").notNull(),
    sizeBytes: bigint("size_bytes", { mode: "number" }),
    durationMs: bigint("duration_ms", { mode: "number" }),
    // The loudness of each slice of the audio, from 0 to 100, for drawing its waveform.
    waveform: smallint().array(),
    status: recordingStatus().default("uploading").notNull(),
    // When its transcript was saved. Null until then.
    transcribedAt: timestamp("transcribed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .default(sql`now()`)
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.id], name: "recordings_pkey" }),
    foreignKey({
      columns: [table.entryId],
      foreignColumns: [entries.id],
      name: "recordings_entry_id_fkey",
    })
      .onDelete("restrict")
      .onUpdate("cascade"),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [users.id],
      name: "recordings_user_id_fkey",
    })
      .onDelete("restrict")
      .onUpdate("cascade"),
    uniqueIndex("recordings_storage_key_unique").on(table.storageKey),
    index("recordings_entry_id_idx").on(table.entryId),
  ],
);

export type Recording = typeof recordings.$inferSelect;
export type IRecording = typeof recordings.$inferInsert;
