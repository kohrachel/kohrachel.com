import { describe, expect, test } from "bun:test";
import {
  isCurrentSegment,
  itemPath,
  itemSegment,
  publicIdFrom,
} from "./item-path";

const dune = { slug: "dune", publicId: "k3x9q2" };
const chinese = { slug: "凡人修仙传-第1话", publicId: "a1b2c3" };
const emoji = { slug: "", publicId: "zz9900" };

describe("item addresses", () => {
  test("put the code after the slug, or alone without one", () => {
    expect(itemSegment(dune)).toBe("dune-k3x9q2");
    expect(itemSegment(emoji)).toBe("zz9900");
    expect(itemPath("/bluebook", dune)).toBe("/bluebook/item/dune-k3x9q2");
    expect(itemPath("", chinese)).toBe("/item/凡人修仙传-第1话-a1b2c3");
  });

  test.each([
    ["dune-k3x9q2", "k3x9q2"],
    ["k3x9q2", "k3x9q2"],
    ["an-old-title-k3x9q2", "k3x9q2"],
    ["DUNE-K3X9Q2", "k3x9q2"],
    ["凡人修仙传-第1话-a1b2c3", "a1b2c3"],
    ["%E5%87%A1%E4%BA%BA-a1b2c3", "a1b2c3"],
  ])("find the code in %p", (segment, code) => {
    expect(publicIdFrom(segment)).toBe(code);
  });

  test.each([["123"], ["dune"], ["dune-k3x9q"], ["dunek3x9q2"], [""]])(
    "find no code in %p",
    (segment) => {
      expect(publicIdFrom(segment)).toBeNull();
    },
  );

  test("know an out-of-date or percent-encoded segment", () => {
    expect(isCurrentSegment("dune-k3x9q2", dune)).toBe(true);
    expect(isCurrentSegment("k3x9q2", dune)).toBe(false);
    expect(isCurrentSegment("old-title-k3x9q2", dune)).toBe(false);
    expect(
      isCurrentSegment(encodeURIComponent(itemSegment(chinese)), chinese),
    ).toBe(true);
    expect(isCurrentSegment("%E0%A4%A", dune)).toBe(false);
  });
});
