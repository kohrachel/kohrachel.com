import { beforeEach, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";

// Runs only against a local test database: TEST_DATABASE_URL, with the
// bluebook migrations applied. See src/test/setup.ts.
const hasDatabase = !!process.env.TEST_DATABASE_URL;

const { db } = hasDatabase ? await import("@/db") : { db: null! };
const { resetBluebook } = await import("@/test/bluebook-users");

type Row = Record<string, unknown>;
const rows = async (query: ReturnType<typeof sql>) =>
  (await db.execute<Row>(query)).rows;

let added = 0;
async function addItem(title: string, publicId?: string) {
  added += 1;
  const url = `https://example.com/${added}`;
  const [row] = await rows(
    publicId
      ? sql`insert into bluebook.items (url, normalized_url, title, public_id)
            values (${url}, ${url}, ${title}, ${publicId}) returning id, public_id, slug`
      : sql`insert into bluebook.items (url, normalized_url, title)
            values (${url}, ${url}, ${title}) returning id, public_id, slug`,
  );
  return row as { id: string; public_id: string; slug: string };
}

describe.skipIf(!hasDatabase)("item public ids", () => {
  beforeEach(() => resetBluebook(db));

  test("are required, as is the slug", async () => {
    expect(
      await rows(sql`
        select column_name, is_nullable from information_schema.columns
        where table_schema = 'bluebook' and table_name = 'items'
          and column_name in ('public_id', 'slug')
        order by column_name`),
    ).toEqual([
      { column_name: "public_id", is_nullable: "NO" },
      { column_name: "slug", is_nullable: "NO" },
    ]);
  });

  test("gives each new item its own six-character code", async () => {
    const codes = await Promise.all(
      Array.from({ length: 50 }, () => addItem("Same title")),
    );
    for (const { public_id } of codes) {
      expect(public_id).toMatch(/^[a-z0-9]{6}$/);
    }
    expect(new Set(codes.map((row) => row.public_id)).size).toBe(50);
  });

  test("rejects a code in the wrong format", async () => {
    await expect(addItem("Title", "ABC123")).rejects.toThrow();
    await expect(addItem("Title", "abc12")).rejects.toThrow();
  });

  test("rejects a code another item already has", async () => {
    const { public_id } = await addItem("First");
    await expect(addItem("Second", public_id)).rejects.toThrow();
  });
});

describe.skipIf(!hasDatabase)("item slugs", () => {
  beforeEach(() => resetBluebook(db));

  test.each([
    [
      "Hasan Minhaj: The King's Jester | Netflix",
      "hasan-minhaj-the-kings-jester-netflix",
    ],
    ["Amélie (2001) — Ça va?", "amelie-2001-ca-va"],
    ["Tiếng Việt có dấu", "tieng-viet-co-dau"],
    ["ＦＵＬＬ　ＷＩＤＴＨ　１２３", "full-width-123"],
    ["   --Leading & trailing!!  ", "leading-trailing"],
    [
      "凡人修仙传 第1话 凡人风起天南1重制版",
      "凡人修仙传-第1话-凡人风起天南1重制版",
    ],
    ["【我的世界建筑教程】", "我的世界建筑教程"],
    ["千と千尋の神隠し", "千と千尋の神隠し"],
    ["기생충 (Parasite)", "기생충-parasite"],
    ["Война и мир", "война-и-мир"],
    ["नमस्ते दुनिया", "नमस्ते-दुनिया"],
    ["สวัสดีครับ", "สวัสดีครับ"],
    ["مَرْحَبًا بالعالم", "مَرْحَبًا-بالعالم"],
    ["שָׁלוֹם", "שָׁלוֹם"],
    ["🔥🔥🔥", ""],
  ])("%p becomes %p", async (title, slug) => {
    expect((await addItem(title)).slug).toBe(slug);
  });

  test("cuts long titles at a word, within 60 characters", async () => {
    expect(
      (
        await addItem(
          "How a Tiny Village in the Mountains Became the Center of the World's Strangest Festival Every Summer",
        )
      ).slug,
    ).toBe("how-a-tiny-village-in-the-mountains-became-the-center-of-the");
    expect(
      (
        await addItem(
          "Supercalifragilisticexpialidocious and another very long word here",
        )
      ).slug,
    ).toBe("supercalifragilisticexpialidocious-and-another-very-long");
  });

  test("cuts long titles with no spaces at 60 characters", async () => {
    const { slug } = await addItem("什么才是真正的爱自己".repeat(8));
    expect(slug).toBe("什么才是真正的爱自己".repeat(6));
  });

  test("follows the title when it's edited, keeping the code", async () => {
    const before = await addItem("Old title");
    await db.execute(
      sql`update bluebook.items set title = 'A New Title' where id = ${before.id}`,
    );
    expect(
      await rows(
        sql`select public_id, slug from bluebook.items where id = ${before.id}`,
      ),
    ).toEqual([{ public_id: before.public_id, slug: "a-new-title" }]);
  });
});
