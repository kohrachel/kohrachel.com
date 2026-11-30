import Link from "next/link";
import { Suspense } from "react";
import { COMMON_PLATFORM_NAMES } from "@/domain-types/bluebook/links";
import { itemPath } from "@/lib/bluebook/item-path";
import {
  OTHER_PLATFORMS,
  SEARCH_MAX_WORDS,
  searchParamsSchema,
  type SearchParams,
} from "@/domain-types/bluebook/search";
import { currentUser } from "@/server/bluebook/auth/gate";
import { bluebookBasePath } from "@/server/bluebook/paths";
import { searchFilters, searchItems } from "@/server/bluebook/search";
import { searchWords } from "@/services/bluebook/search/snippet";
import { estimateCardHeight, ItemCard } from "./item-card";
import { MasonryGrid } from "./masonry-grid";
import { SearchForm } from "./search-form";

type Props = PageProps<"/bluebook">;

const LOADING_RATIOS = [
  16 / 11,
  3 / 4,
  16 / 9,
  2 / 3,
  4 / 3,
  1,
  16 / 12,
  3 / 4,
];

export default function BluebookHome({ searchParams }: Props) {
  return (
    <main className="bb-page">
      <Suspense fallback={<HomeLoading />}>
        <Home searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

function HomeLoading() {
  return (
    <>
      <header className="bb-masthead">
        <span className="bb-wordmark">bluebook</span>
      </header>
      <MasonryGrid
        label="Loading"
        cells={LOADING_RATIOS.map((ratio, index) => ({
          key: index,
          height: 1 / ratio,
          render: () => (
            <div className="bb-skel" style={{ aspectRatio: ratio }} />
          ),
        }))}
      />
    </>
  );
}

async function Home({ searchParams }: { searchParams: Props["searchParams"] }) {
  const parsed = searchParamsSchema.safeParse(await searchParams);
  const user = await currentUser();
  const asked: SearchParams = parsed.success ? parsed.data : { platform: [] };
  // Favorites are per person, so visitors can't filter by them.
  const params: SearchParams = user ? asked : { ...asked, fav: undefined };
  const filtered = !!(
    params.q ||
    params.platform.length ||
    params.year ||
    params.fav
  );
  const basePath = await bluebookBasePath();
  const filters = await searchFilters();
  const results = await searchItems({
    query: params.q,
    platforms: [...params.platform].sort(),
    year: params.year,
    favoritesOnly: params.fav === "1",
    viewerId: user?.id ?? null,
  });
  const words = params.q ? searchWords(params.q, SEARCH_MAX_WORDS) : [];
  const platformOptions = [
    ...filters.platforms.map((platform) => ({
      value: platform,
      label: COMMON_PLATFORM_NAMES[platform],
    })),
    ...(filters.hasOtherPlatforms
      ? [{ value: OTHER_PLATFORMS, label: "Other sites" }]
      : []),
  ];
  const chipsOn = !!(params.platform.length || params.year || params.fav);

  return (
    <>
      <SearchForm
        key={params.q ?? ""}
        basePath={basePath}
        params={params}
        platformOptions={platformOptions}
        years={filters.years}
        viewer={user && { id: user.id, displayName: user.displayName }}
      />

      {filtered && results.length > 0 && (
        <div className="bb-results__head">
          <p className="bb-meta">{countLine(results.length, params)}</p>
        </div>
      )}

      {results.length === 0 ? (
        <div className="bb-empty">
          <span aria-hidden="true" className="bb-tape bb-tape--top" />
          <p className="bb-section-title">
            {filtered ? "Nothing but tumbleweeds..." : "Nothing saved yet."}
          </p>
          {filtered && (
            <Link
              href={chipsOn ? searchOnly(basePath, params.q) : basePath || "/"}
              className="bb-btn bb-btn--outline"
            >
              {chipsOn ? "Clear filters" : "Clear search"}
            </Link>
          )}
        </div>
      ) : (
        <MasonryGrid
          label={filtered ? "Results" : "Everything saved"}
          cells={results.map((item) => ({
            key: item.id,
            height: estimateCardHeight(item),
            tapeSeed: item.id,
            render: (tape) => (
              <ItemCard
                item={item}
                href={itemPath(basePath, item)}
                words={words}
                tape={tape}
              />
            ),
          }))}
        />
      )}
    </>
  );
}

/** "4 things match “grain” in 2026". */
function countLine(count: number, params: SearchParams) {
  const items = count === 1 ? "item" : "items";
  return [
    `Scavenged ${count} ${items} from the hoard`,
    params.q && `matching “${params.q}”`,
    params.year && `in ${params.year}`,
  ]
    .filter(Boolean)
    .join(" ");
}

/** The homepage with the same search text and no filters. */
function searchOnly(basePath: string, query: string | undefined) {
  const home = basePath || "/";
  const text = query?.trim();
  return text ? `${home}?${new URLSearchParams({ q: text })}` : home;
}
