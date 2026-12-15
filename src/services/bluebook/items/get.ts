import "server-only";
import { and, asc, desc, eq, inArray, max } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import {
  entries,
  favorites,
  items,
  mentions,
  recordings,
  transcriptSegments,
  users,
} from "@/db/schema";
import type { ItemPageData, LinkedItem } from "@/domain-types/bluebook/items";
import { mentionedItemIds } from "@/services/bluebook/entries/content";
import { itemTag } from "./cache-tags";

/**
 * The item with this public code, with its entries (newest first), the items
 * they mention, and the other items' entries that mention it; `null` if
 * missing or deleted.
 */
export async function getItemService(
  publicId: string,
): Promise<ItemPageData | null> {
  cacheLife("hours");

  const [row] = await db
    .select({
      id: items.id,
      publicId: items.publicId,
      slug: items.slug,
      url: items.url,
      normalizedUrl: items.normalizedUrl,
      platform: items.platform,
      title: items.title,
      creator: items.creator,
      publishedAt: items.publishedAt,
      metadata: items.metadata,
      deletedAt: items.deletedAt,
    })
    .from(items)
    .where(eq(items.publicId, publicId));
  if (!row) return null;
  // Tagged even when deleted, so restoring it refreshes the page.
  cacheTag(itemTag(row.id));
  const { deletedAt, ...item } = row;
  if (deletedAt) return null;
  const { id } = item;

  const itemEntries = await db
    .select({
      id: entries.id,
      consumedOn: entries.consumedOn,
      consumedPrecision: entries.consumedPrecision,
      content: entries.content,
      plainText: entries.plainText,
      contentEditedAt: entries.contentEditedAt,
      author: {
        id: users.id,
        username: users.username,
        displayName: users.displayName,
      },
    })
    .from(entries)
    .innerJoin(users, eq(users.id, entries.userId))
    .where(eq(entries.itemId, id))
    .orderBy(desc(entries.consumedOn), desc(entries.id));

  const entryIds = itemEntries.map((entry) => entry.id);
  const itemRecordings = entryIds.length
    ? await db
        .select({
          id: recordings.id,
          entryId: recordings.entryId,
          durationMs: recordings.durationMs,
          waveform: recordings.waveform,
          transcribedAt: recordings.transcribedAt,
        })
        .from(recordings)
        .where(
          and(
            inArray(recordings.entryId, entryIds),
            eq(recordings.status, "ready"),
          ),
        )
        .orderBy(asc(recordings.id))
    : [];

  const recordingIds = itemRecordings.map((recording) => recording.id);
  const segments = recordingIds.length
    ? await db
        .select({
          recordingId: transcriptSegments.recordingId,
          text: transcriptSegments.text,
        })
        .from(transcriptSegments)
        .where(inArray(transcriptSegments.recordingId, recordingIds))
        .orderBy(asc(transcriptSegments.position))
    : [];
  const transcriptOf = (recordingId: number) =>
    segments
      .filter((segment) => segment.recordingId === recordingId)
      .map((segment) => segment.text)
      .join(" ");

  const favoritedBy = (
    await db
      .select({ userId: favorites.userId })
      .from(favorites)
      .where(eq(favorites.itemId, id))
      .orderBy(asc(favorites.userId))
  ).map((row) => row.userId);

  // A mentioned item's title shows here, so its changes refresh this page.
  const ids = [
    ...new Set(itemEntries.flatMap((entry) => mentionedItemIds(entry.content))),
  ];
  for (const mentionedId of ids) cacheTag(itemTag(mentionedId));
  const mentioned = ids.length
    ? await db
        .select({ id: items.id, ...linkedFields })
        .from(items)
        .where(inArray(items.id, ids))
    : [];
  const mentionedItems = Object.fromEntries(
    mentioned.map((linked) => [linked.id, linkedItem(linked)]),
  );

  const latestMention = max(entries.consumedOn);
  const linksOut = (
    await db
      .select({ id: items.id, ...linkedFields, latestMention })
      .from(mentions)
      .innerJoin(entries, eq(entries.id, mentions.entryId))
      .innerJoin(items, eq(items.id, mentions.targetItemId))
      .where(eq(entries.itemId, id))
      .groupBy(items.id)
      .orderBy(desc(latestMention), asc(items.id))
  ).map((linked) => ({ id: linked.id, item: linkedItem(linked) }));

  const mentionedIn = (
    await db
      .select({
        itemId: items.id,
        ...linkedFields,
        consumedOn: entries.consumedOn,
        consumedPrecision: entries.consumedPrecision,
        context: mentions.context,
      })
      .from(mentions)
      .innerJoin(entries, eq(entries.id, mentions.entryId))
      .innerJoin(items, eq(items.id, entries.itemId))
      .where(eq(mentions.targetItemId, id))
      .orderBy(desc(entries.consumedOn), desc(entries.id))
  ).map((mention) => ({
    itemId: mention.itemId,
    item: linkedItem(mention),
    consumedOn: mention.consumedOn,
    consumedPrecision: mention.consumedPrecision,
    context: mention.deletedAt ? "" : mention.context,
  }));

  // Linked items' titles show here, so their changes refresh this page.
  for (const link of [...linksOut, ...mentionedIn]) {
    cacheTag(itemTag("itemId" in link ? link.itemId : link.id));
  }

  return {
    ...item,
    entries: itemEntries.map(({ author, ...entry }) => ({
      ...entry,
      author: {
        id: author.id,
        username: author.username ?? "",
        displayName: author.displayName ?? author.username ?? "",
      },
      recordings: itemRecordings
        .filter((recording) => recording.entryId === entry.id)
        .map(({ id, durationMs, waveform, transcribedAt }) => ({
          id,
          durationMs: durationMs ?? 0,
          waveform,
          transcript: transcribedAt ? transcriptOf(id) : null,
        })),
    })),
    favoritedBy,
    mentionedItems,
    linksOut,
    mentionedIn,
  };
}

const linkedFields = {
  publicId: items.publicId,
  slug: items.slug,
  title: items.title,
  deletedAt: items.deletedAt,
};

function linkedItem({
  publicId,
  slug,
  title,
  deletedAt,
}: {
  publicId: string;
  slug: string;
  title: string;
  deletedAt: Date | null;
}): LinkedItem {
  return deletedAt ? null : { publicId, slug, title };
}
