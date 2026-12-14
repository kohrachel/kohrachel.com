import {
  bigint,
  foreignKey,
  primaryKey,
  text,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { bluebook } from "./schema";
import { users } from "./users";

// Someone who can be a voice in a recording, whether or not they are a user.
export const entities = bluebook.table.withRLS(
  "entities",
  {
    id: bigint({ mode: "number" }).generatedByDefaultAsIdentity(),
    name: text().notNull(),
    // Set when this entity is a user.
    userId: bigint("user_id", { mode: "number" }),
  },
  (table) => [
    primaryKey({ columns: [table.id], name: "entities_pkey" }),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [users.id],
      name: "entities_user_id_fkey",
    })
      .onDelete("restrict")
      .onUpdate("cascade"),
    uniqueIndex("entities_user_id_unique").on(table.userId),
  ],
);

export type Entity = typeof entities.$inferSelect;
export type IEntity = typeof entities.$inferInsert;
