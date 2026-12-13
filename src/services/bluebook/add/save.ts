import "server-only";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { entries, items } from "@/db/schema";
import type { ParsedSaveInput, SaveResult } from "@/domain-types/bluebook/add";
import { startOfPeriod } from "@/lib/bluebook/dates";
import { canDeleteItem, type Actor } from "@/lib/bluebook/permissions";
import { setUserFavorite } from "@/services/bluebook/items/favorites";
import { itemAuthorIds } from "@/services/bluebook/items/edit";
import { normalizeUrl } from "@/services/bluebook/links/normalize";
import { isPublicHttpUrl } from "@/services/bluebook/links/resolve";

/**
 * Saves a confirmed link, in one transaction, as one of:
 * - `created`: a new item and its first entry. Something saved without a
 *   link is always a new item, since there's no link to match it by.
 * - `added_entry`: a new entry on the item that already has this link. The
 *   item's own details are left as they are.
 * - `restored`: the deleted item that had this link comes back, with the
 *   form's details and its old entries, plus a new entry. Metadata fetched
 *   again replaces the old values; anything not fetched again is kept. Only
 *   someone who could have deleted it can bring it back.
 *
 * The new entry is the actor's, and the favorite box stars or unstars the
 * item for the actor.
 */
export async function saveLinkService(
  actor: Actor,
  input: ParsedSaveInput,
): Promise<SaveResult> {
  const link = checkedLink(input.resolvedUrl);
  if (!link.ok) return link;
  const { normalizedUrl } = link;

  const fields = {
    url: input.url,
    title: input.title,
    creator: input.creator,
    publishedAt: input.publishedAt ? new Date(input.publishedAt) : null,
    metadata: withoutEmpty(input.metadata),
  };

  return db.transaction(async (tx) => {
    const insert = tx.insert(items).values({ ...fields, normalizedUrl });
    const [created] = await (
      normalizedUrl === null
        ? insert
        : insert.onConflictDoNothing({ target: items.normalizedUrl })
    ).returning({
      id: items.id,
      publicId: items.publicId,
      slug: items.slug,
    });

    const reused = created
      ? {
          itemId: created.id,
          address: { publicId: created.publicId, slug: created.slug },
          outcome: "created" as const,
        }
      : // Only an item with a link can clash with one already saved.
        await reuseItem(tx, actor, normalizedUrl!, fields);
    if (!reused) {
      return {
        ok: false,
        error:
          "This was deleted, and others had logged it, so only the owner or an admin can bring it back.",
      };
    }
    const { itemId, address, outcome } = reused;

    await setUserFavorite(tx, actor.id, itemId, input.isFavorite);
    const [entry] = await tx
      .insert(entries)
      .values({
        itemId,
        userId: actor.id,
        consumedOn: startOfPeriod(input.consumedOn, input.consumedPrecision),
        consumedPrecision: input.consumedPrecision,
      })
      .returning({ id: entries.id });
    return { ok: true, outcome, itemId, address, entryId: entry.id };
  });
}

/**
 * The duplicate key for the page a link led to, computed here so it never
 * comes from the browser; `null` without a link.
 */
function checkedLink(
  resolvedUrl: string | null,
): { ok: true; normalizedUrl: string | null } | { ok: false; error: string } {
  if (resolvedUrl === null) return { ok: true, normalizedUrl: null };
  if (!isPublicHttpUrl(new URL(resolvedUrl))) {
    return { ok: false, error: "That link can't be saved." };
  }
  const normalized = normalizeUrl(resolvedUrl);
  return normalized.ok
    ? { ok: true, normalizedUrl: normalized.normalizedUrl }
    : { ok: false, error: "That kind of page can't be saved." };
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * The item that already has this link, restored with `fields` if it was
 * deleted; `null` if it was deleted and the actor can't restore it.
 */
async function reuseItem(
  tx: Tx,
  actor: Actor,
  normalizedUrl: string,
  fields: Partial<typeof items.$inferInsert> & {
    metadata: Record<string, unknown>;
  },
) {
  const [current] = await tx
    .select({
      id: items.id,
      publicId: items.publicId,
      slug: items.slug,
      deletedAt: items.deletedAt,
    })
    .from(items)
    .where(eq(items.normalizedUrl, normalizedUrl))
    .for("update");
  if (!current.deletedAt) {
    return {
      itemId: current.id,
      address: { publicId: current.publicId, slug: current.slug },
      outcome: "added_entry" as const,
    };
  }
  if (!canDeleteItem(actor, await itemAuthorIds(tx, current.id))) return null;
  const [restored] = await tx
    .update(items)
    .set({
      ...fields,
      metadata: sql`${items.metadata} || ${JSON.stringify(fields.metadata)}::jsonb`,
      deletedAt: null,
      updatedAt: sql`now()`,
    })
    .where(eq(items.id, current.id))
    .returning({ publicId: items.publicId, slug: items.slug });
  return {
    itemId: current.id,
    address: restored,
    outcome: "restored" as const,
  };
}

function withoutEmpty(metadata: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(metadata).filter(([, value]) => value != null),
  );
}
