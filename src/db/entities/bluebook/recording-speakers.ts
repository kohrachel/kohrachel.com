import {
  bigint,
  foreignKey,
  index,
  integer,
  primaryKey,
} from "drizzle-orm/pg-core";
import { bluebook } from "./schema";
import { entities } from "./entities";
import { recordings } from "./recordings";

// Who a numbered voice in a recording is.
export const recordingSpeakers = bluebook.table.withRLS(
  "recording_speakers",
  {
    recordingId: bigint("recording_id", { mode: "number" }).notNull(),
    speaker: integer().notNull(),
    entityId: bigint("entity_id", { mode: "number" }).notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.recordingId, table.speaker],
      name: "recording_speakers_pkey",
    }),
    foreignKey({
      columns: [table.recordingId],
      foreignColumns: [recordings.id],
      name: "recording_speakers_recording_id_fkey",
    })
      .onDelete("cascade")
      .onUpdate("cascade"),
    foreignKey({
      columns: [table.entityId],
      foreignColumns: [entities.id],
      name: "recording_speakers_entity_id_fkey",
    })
      .onDelete("restrict")
      .onUpdate("cascade"),
    index("recording_speakers_entity_id_idx").on(table.entityId),
  ],
);

export type RecordingSpeaker = typeof recordingSpeakers.$inferSelect;
export type IRecordingSpeaker = typeof recordingSpeakers.$inferInsert;
