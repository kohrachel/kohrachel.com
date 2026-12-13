import { describe, expect, test } from "bun:test";
import { addParamsSchema, PASTE_MAX_LENGTH, saveInputSchema } from "./add";

const LINK = "https://example.com/watch?v=abc";

function shared(params: unknown) {
  const parsed = addParamsSchema.safeParse(params);
  return parsed.success ? parsed.data.text : null;
}

describe("the link the add page is opened with", () => {
  test("is empty when the address has none", () => {
    expect(shared({})).toBe("");
    expect(shared({ text: "  " })).toBe("");
  });

  test("takes a bare link", () => {
    expect(shared({ text: LINK })).toBe(LINK);
  });

  test("keeps the share text around a link", () => {
    const text = `A good video ${LINK} via the app`;
    expect(shared({ text: `  ${text}\n` })).toBe(text);
  });

  test("ignores other things in the address", () => {
    expect(shared({ text: LINK, ref: "home" })).toBe(LINK);
    expect(shared({ url: LINK })).toBe("");
  });

  test("rejects a repeated or oversized value", () => {
    expect(shared({ text: [LINK, LINK] })).toBeNull();
    expect(shared({ text: "a".repeat(PASTE_MAX_LENGTH + 1) })).toBeNull();
  });
});

describe("saving without a link", () => {
  const input = {
    title: "Piranesi",
    creator: null,
    publishedAt: null,
    consumedOn: "2026-12-13",
  };

  test("leaves both links unset", () => {
    const parsed = saveInputSchema.parse(input);
    expect(parsed.url).toBeNull();
    expect(parsed.resolvedUrl).toBeNull();
  });

  test("rejects one link without the other", () => {
    expect(saveInputSchema.safeParse({ ...input, url: LINK }).success).toBe(
      false,
    );
    expect(
      saveInputSchema.safeParse({ ...input, resolvedUrl: LINK }).success,
    ).toBe(false);
  });
});
