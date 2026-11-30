import { describe, expect, test } from "bun:test";
import { addParamsSchema, PASTE_MAX_LENGTH, sharedText } from "./add";

const LINK = "https://example.com/watch?v=abc";

function shared(params: unknown) {
  const parsed = addParamsSchema.safeParse(params);
  return parsed.success ? sharedText(parsed.data) : null;
}

describe("the link the add page is opened with", () => {
  test("is empty when the address has none", () => {
    expect(shared({})).toBe("");
    expect(shared({ text: "  " })).toBe("");
  });

  test("takes a bare link", () => {
    expect(shared({ text: LINK })).toBe(LINK);
    expect(shared({ url: LINK })).toBe(LINK);
  });

  test("keeps the share text around a link", () => {
    const text = `A good video ${LINK} via the app`;
    expect(shared({ text })).toBe(text);
  });

  test("adds the link to text that doesn't have it", () => {
    expect(shared({ text: "A good video", url: LINK })).toBe(
      `A good video ${LINK}`,
    );
  });

  test("doesn't repeat a link the text already has", () => {
    const text = `A good video ${LINK}`;
    expect(shared({ text, url: LINK })).toBe(text);
  });

  test("ignores other things in the address", () => {
    expect(shared({ text: LINK, ref: "home" })).toBe(LINK);
  });

  test("stays within what the box holds", () => {
    const text = "a".repeat(PASTE_MAX_LENGTH - 10);
    expect(shared({ text, url: LINK })).toHaveLength(PASTE_MAX_LENGTH);
  });

  test("rejects a repeated or oversized value", () => {
    expect(shared({ text: [LINK, LINK] })).toBeNull();
    expect(shared({ text: "a".repeat(PASTE_MAX_LENGTH + 1) })).toBeNull();
  });
});
