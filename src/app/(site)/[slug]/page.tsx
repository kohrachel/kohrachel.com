import { Suspense } from "react";
import { notFound } from "next/navigation";
import { listPosts } from "@/server/posts/list";
import { renderPostContent } from "@/services/posts/render";
import { getPostBannerUrl } from "@/services/posts/banner";
import { humanDate } from "@/lib/utils";
import { PostHeader } from "@/components/post/post-header";
import { PostBody } from "@/components/post/post-body";

// Prerender every published post at build time, so a post link prefetches the
// full post and opens without the "Loading…" fallback. Posts published after
// the build are rendered on first visit and cached; `revalidatePostTags` still
// refreshes edited posts.
//
// With Cache Components an empty list is an error, which breaks every
// top-level path on a database with no posts (a fresh local one). A
// placeholder slug keeps the list non-empty; no post has it, so it's a 404.
export async function generateStaticParams() {
  const posts = await listPosts({});
  const params = posts.flatMap((post) =>
    post.slug ? [{ slug: post.slug }] : [],
  );
  return params.length > 0 ? params : [{ slug: "__placeholder__" }];
}

export default function SinglePost({ params }: PageProps<"/[slug]">) {
  return (
    <Suspense fallback={<p>Loading…</p>}>
      <PostContent params={params} />
    </Suspense>
  );
}

async function PostContent({
  params,
}: {
  params: PageProps<"/[slug]">["params"];
}) {
  const { slug } = await params;
  const [post] = await listPosts({ slug });
  if (!post || !post.content.content) notFound();

  const { title, description, publishedAt, createdAt } = post;

  return (
    <>
      <PostHeader
        bannerUrl={getPostBannerUrl()}
        title={title}
        description={description || null}
        date={humanDate(publishedAt ?? createdAt)}
      />
      <PostBody>{renderPostContent(post.content)}</PostBody>
    </>
  );
}
