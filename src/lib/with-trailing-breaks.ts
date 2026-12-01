import type { JSONContent } from "@tiptap/core";

/** Like the editor, keeps an empty line or a trailing line break one line tall. */
export function withTrailingBreaks(node: JSONContent): JSONContent {
  const content = node.content?.map(withTrailingBreaks);
  if (node.type !== "paragraph" && node.type !== "heading") {
    return content ? { ...node, content } : node;
  }
  const last = content?.at(-1);
  if (last && last.type !== "hardBreak") return { ...node, content };
  return { ...node, content: [...(content ?? []), { type: "hardBreak" }] };
}
