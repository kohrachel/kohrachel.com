import type { ItemDetails } from "@/domain-types/bluebook/details";
import { cleanText, positiveNumber } from "./page-meta";

type Size = { width?: unknown; height?: unknown };

type Note = {
  user?: { nickName?: unknown };
  /** Milliseconds since 1970. */
  time?: unknown;
  imageList?: Size[];
  video?: {
    capa?: { duration?: unknown };
    media?: { stream?: Record<string, Size[] | undefined> };
  };
};

/**
 * Details of a Xiaohongshu note that its meta tags leave out, from the app
 * data in the page a phone browser gets (`window.__INITIAL_STATE__`): who
 * posted it and when, a video's length, and the shape of the video or of the
 * first image.
 *
 * Fields the page doesn't have are left out.
 */
export function xiaohongshuNoteDetails(html: string): Partial<ItemDetails> {
  const note = noteIn(html);
  if (!note) return {};

  const streams = Object.values(note.video?.media?.stream ?? {}).flat();
  const size = [...streams, ...(note.imageList ?? [])].find(
    (size) => positiveNumber(size?.width) && positiveNumber(size?.height),
  );
  const time = positiveNumber(note.time);

  return Object.fromEntries(
    Object.entries({
      creator: cleanText(note.user?.nickName),
      publishedAt: time ? new Date(time).toISOString() : null,
      durationSeconds: positiveNumber(note.video?.capa?.duration),
      width: positiveNumber(size?.width),
      height: positiveNumber(size?.height),
    }).filter(([, value]) => value !== null),
  );
}

function noteIn(html: string): Note | null {
  const state = html.match(
    /window\.__INITIAL_STATE__\s*=\s*([\s\S]*?)<\/script>/,
  )?.[1];
  if (!state) return null;
  try {
    // The data is JavaScript, not JSON: missing values are `undefined`.
    const data = JSON.parse(
      state.replace(/(?<=[:[,])undefined(?=[,}\]])/g, "null"),
    ) as { noteData?: { data?: { noteData?: Note } } };
    return data.noteData?.data?.noteData ?? null;
  } catch {
    return null;
  }
}
