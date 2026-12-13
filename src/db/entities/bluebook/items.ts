import {
  bigint,
  check,
  index,
  jsonb,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { bluebook } from "./schema";

export const ITEM_PUBLIC_ID_LENGTH = 6;
export const ITEM_SLUG_MAX_LENGTH = 60;

const SCRIPT_MARKS =
  "\\u0300-\\u036f\\u0483-\\u0489\\u0591-\\u05c7\\u0610-\\u061a\\u064b-\\u065f\\u0670\\u06d6-\\u06ed\\u0900-\\u0dff\\u0e00-\\u0eff\\u0f00-\\u109f\\u1780-\\u17ff\\u3099\\u309a";
const folded = `lower(normalize(title collate "und-x-icu", NFKC))`;
const unaccented = `normalize(regexp_replace(regexp_replace(normalize(${folded}, NFD), '([a-z])[\\u0300-\\u036f]+', '\\1', 'g'), '[''’]', '', 'g'), NFC)`;
const hyphenated = `btrim(regexp_replace(${unaccented}, '[^[:alnum:]${SCRIPT_MARKS}]+', '-', 'g'), '-')`;
const slug = `btrim(left(regexp_replace(left(${hyphenated} || '-', ${ITEM_SLUG_MAX_LENGTH + 1}), '-[^-]*$', ''), ${ITEM_SLUG_MAX_LENGTH}), '-')`;

export const items = bluebook.table.withRLS(
  "items",
  {
    id: bigint({ mode: "number" }).generatedByDefaultAsIdentity(),
    publicId: text("public_id")
      .notNull()
      .default(sql`bluebook.new_public_id()`),
    /** `null` for something logged without a link, such as a book or a film. */
    url: text(),
    normalizedUrl: text("normalized_url"),
    /** `null` without a link. */
    platform: text().generatedAlwaysAs(
      sql`regexp_replace(substring(normalized_url from '^https://([^/?#:]+)'), '^www\\.', '')`,
    ),
    title: text().notNull(),
    slug: text().notNull().generatedAlwaysAs(sql.raw(slug)),
    creator: text(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    metadata: jsonb().$type<Record<string, unknown>>().default({}).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .default(sql`now()`)
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .default(sql`now()`)
      .notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    primaryKey({ columns: [table.id], name: "items_pkey" }),
    uniqueIndex("items_normalized_url_unique").on(table.normalizedUrl),
    uniqueIndex("items_public_id_unique").on(table.publicId),
    index("items_search_idx").using(
      "pgroonga",
      table.title,
      table.creator,
      table.platform,
    ),
    check("items_title_not_blank_check", sql`btrim(${table.title}) <> ''`),
    check(
      "items_public_id_format_check",
      sql.raw(`public_id ~ '^[a-z0-9]{${ITEM_PUBLIC_ID_LENGTH}}$'`),
    ),
    check(
      "items_url_and_normalized_url_together_check",
      sql`(${table.url} is null) = (${table.normalizedUrl} is null)`,
    ),
    check(
      "items_normalized_url_format_check",
      sql`${table.normalizedUrl} ~ '^https://[a-z0-9.-]+(:[0-9]+)?/'`,
    ),
  ],
);

export type Item = typeof items.$inferSelect;
export type IItem = typeof items.$inferInsert;
