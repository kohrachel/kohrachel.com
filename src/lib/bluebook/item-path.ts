import type { ItemAddress } from "@/domain-types/bluebook/items";

const PUBLIC_ID_AT_END = /(?:^|-)([a-z0-9]{6})$/i;

/** The item's part of its address: `<slug>-<code>`, or the code alone. */
export function itemSegment({ slug, publicId }: ItemAddress) {
  return slug ? `${slug}-${publicId}` : publicId;
}

export function itemPath(basePath: string, item: ItemAddress) {
  return `${basePath}/item/${itemSegment(item)}`;
}

/** The code at the end of an item address, or `null` without one. */
export function publicIdFrom(segment: string) {
  return PUBLIC_ID_AT_END.exec(segment)?.[1].toLowerCase() ?? null;
}

/** Whether a segment from the address bar is this item's current one. */
export function isCurrentSegment(segment: string, item: ItemAddress) {
  return decoded(segment).normalize("NFC") === itemSegment(item);
}

function decoded(segment: string) {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}
