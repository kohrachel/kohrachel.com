import type { JSONContent } from "@tiptap/core";
import type { DatePrecision } from "./add";

/** What an item's address is built from: `/item/<slug>-<publicId>`. */
export type ItemAddress = { publicId: string; slug: string };

/** An item that's linked to, with its current title; `null` once deleted. */
export type LinkedItem = (ItemAddress & { title: string }) | null;

/** An item and its entries, as its page shows them. */
export type ItemPageData = ItemAddress & {
  id: number;
  url: string;
  normalizedUrl: string;
  platform: string;
  title: string;
  creator: string | null;
  publishedAt: Date | null;
  metadata: Record<string, unknown>;
  /** Ids of the users who starred it. */
  favoritedBy: number[];
  entries: {
    id: number;
    consumedOn: string;
    consumedPrecision: DatePrecision;
    content: JSONContent;
    plainText: string;
    contentEditedAt: Date | null;
    author: { id: number; username: string; displayName: string };
    /**
     * Its uploaded recordings, oldest first. `waveform` is loudness from 0 to
     * 100. `transcript` is null until it's transcribed, and empty for silence.
     */
    recordings: {
      id: number;
      durationMs: number;
      waveform: number[] | null;
      transcript: string | null;
    }[];
  }[];
  /** The items its entries mention, by id. */
  mentionedItems: Record<number, LinkedItem>;
  /** Items its entries mention, most recently mentioned first. */
  linksOut: { id: number; item: LinkedItem }[];
  /**
   * Other items' entries that mention it, newest first. A deleted item's
   * sentence is empty.
   */
  mentionedIn: {
    itemId: number;
    item: LinkedItem;
    consumedOn: string;
    consumedPrecision: DatePrecision;
    context: string;
  }[];
};

/**
 * Players for the videos that play on their item page, read from the item's
 * cleaned-up link (see `CANONICAL_URL`) and its saved `playerId`.
 */
export const EMBEDS: {
  link: RegExp;
  player: (ids: string[], playerId: string | null) => string;
}[] = [
  {
    link: /^https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})$/,
    player: ([id]) => `https://www.youtube-nocookie.com/embed/${id}`,
  },
  {
    link: /^https:\/\/www\.bilibili\.com\/video\/(BV[0-9A-Za-z]{10})(?:\?p=(\d+))?$/,
    // Without the cid, Bilibili's player refuses some videos.
    player: ([bvid, part = "1"], cid) =>
      `https://player.bilibili.com/player.html?bvid=${bvid}${cid ? `&cid=${cid}` : ""}&p=${part}&danmaku=1&autoplay=0`,
  },
];

/** Videos without a known size are shown 16:9. */
export const DEFAULT_EMBED_SIZE = { width: 16, height: 9 };
