import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { addParamsSchema, sharedText } from "@/domain-types/bluebook/add";
import { currentUser } from "@/server/bluebook/auth/gate";
import { bluebookBasePath } from "@/server/bluebook/paths";
import { Notice } from "../notice";
import { PasteFlow } from "./paste-flow";

export const metadata: Metadata = {
  title: "Add · bluebook",
  robots: { index: false },
};

type Props = PageProps<"/bluebook/add">;

export default function AddPage({ searchParams }: Props) {
  return (
    <main className="bb-page bb-page--form">
      <Suspense
        fallback={
          <>
            <h1 className="bb-page-title">Add something</h1>
            <div className="bb-skel" style={{ height: 200 }} />
          </>
        }
      >
        <AddContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function AddContent({
  searchParams,
}: {
  searchParams: Props["searchParams"];
}) {
  const parsed = addParamsSchema.safeParse(await searchParams);
  const shared = parsed.success ? sharedText(parsed.data) : "";
  const basePath = await bluebookBasePath();
  return (
    <>
      <Link href={basePath || "/"} className="bb-back">
        <HugeiconsIcon icon={ArrowLeft01Icon} size={16} strokeWidth={1.8} />
        home
      </Link>
      <h1 className="bb-page-title">Add something</h1>
      {(await currentUser()) ? (
        <PasteFlow key={shared} basePath={basePath} initialText={shared} />
      ) : (
        <Notice title="Sign in to add things.">
          <Link href={`${basePath}/login`} className="bb-link">
            Sign in
          </Link>
        </Notice>
      )}
    </>
  );
}
