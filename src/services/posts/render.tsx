import type { JSONContent } from "@tiptap/core";
import { renderToReactElement } from "@tiptap/static-renderer/pm/react";
import Link from "next/link";
import { contentExtensions } from "@/components/post/content-extensions";
import { withTrailingBreaks } from "@/lib/with-trailing-breaks";
import { storage } from "@/services/storage";

function warnUnhandled(kind: "node" | "mark", type: string) {
  if (process.env.NODE_ENV !== "production") {
    console.warn(`renderPostContent: no renderer for ${kind} "${type}"`);
  }
}

export function renderPostContent(content: JSONContent) {
  return renderToReactElement({
    content: withTrailingBreaks(content),
    extensions: contentExtensions,
    options: {
      markMapping: {
        link: ({ mark, children }) => {
          const { href, target, rel, class: className } = mark.attrs;
          if (typeof href === "string" && /^\/(?!\/)/.test(href)) {
            return <Link href={href}>{children}</Link>;
          }
          return (
            <a
              href={href ?? undefined}
              target={target ?? undefined}
              rel={rel ?? undefined}
              className={className ?? undefined}
            >
              {children}
            </a>
          );
        },
      },
      nodeMapping: {
        horizontalRule: () => <hr />,
        image: ({ node }) => {
          const { src, bucket, key, alt, title, width, height } = node.attrs;
          return (
            <img
              src={bucket && key ? storage.getPublicUrl(bucket, key) : src}
              alt={alt ?? ""}
              title={title ?? undefined}
              width={width ?? undefined}
              height={height ?? undefined}
            />
          );
        },
      },
      unhandledNode: ({ node, children }) => {
        warnUnhandled("node", node.type.name);
        return <>{children}</>;
      },
      unhandledMark: ({ mark, children }) => {
        warnUnhandled("mark", mark.type.name);
        return <>{children}</>;
      },
    },
  });
}
