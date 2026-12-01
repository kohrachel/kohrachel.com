import type { JSONContent } from "@tiptap/core";
import { renderToReactElement } from "@tiptap/static-renderer/pm/react";
import Link from "next/link";
import type { LinkedItem } from "@/domain-types/bluebook/items";
import { itemPath } from "@/lib/bluebook/item-path";
import { withTrailingBreaks } from "@/lib/with-trailing-breaks";
import { ENTRY_EXTENSIONS } from "./extensions";

/** Drops blank lines at the end; Tiptap adds one after a last list or quote. */
function withoutBlankEnd(doc: JSONContent): JSONContent {
  const blocks = doc.content ?? [];
  const end = blocks.findLastIndex(
    (block) => block.type !== "paragraph" || block.content?.length,
  );
  return { ...doc, content: blocks.slice(0, end + 1) };
}

/**
 * An entry's text on the ruled sheet, or "No notes." without any. Mentions
 * link to their items and show each item's current title, or "[removed]"
 * once it's deleted.
 */
export function EntryText({
  content,
  edited,
  mentionedItems,
  basePath,
}: {
  content: JSONContent | null;
  edited: boolean;
  mentionedItems: Record<number, LinkedItem>;
  basePath: string;
}) {
  if (!content) {
    return <p className="bb-entry__text bb-entry__text--empty">No notes.</p>;
  }
  return (
    <div
      className={`bb-entry__text bb-prose ${edited ? "bb-entry__text--edited" : ""}`}
    >
      {renderToReactElement({
        content: withTrailingBreaks(withoutBlankEnd(content)),
        extensions: ENTRY_EXTENSIONS,
        options: {
          markMapping: {
            link: ({ mark, children }) => (
              <Link
                href={String(mark.attrs.href)}
                target="_blank"
                rel="noopener noreferrer nofollow"
              >
                {children}
              </Link>
            ),
          },
          nodeMapping: {
            mention: ({ node }) => {
              const item = mentionedItems[Number(node.attrs.id)];
              return item ? (
                <Link href={itemPath(basePath, item)} className="bb-mention">
                  {item.title}
                </Link>
              ) : (
                <span className="bb-mention bb-mention--removed">
                  [removed]
                </span>
              );
            },
          },
        },
      })}
    </div>
  );
}
