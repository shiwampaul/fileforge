import { describe, expect, test } from "bun:test";
import { analyzeContentInputSchema } from "../src/lib/content.schema.ts";

describe("content guide input", () => {
  test("requires at least 80 characters of source material", () => {
    expect(
      analyzeContentInputSchema.safeParse({ content: "a".repeat(79), focus: "" }).success,
    ).toBe(false);
    expect(
      analyzeContentInputSchema.safeParse({ content: "a".repeat(80), focus: "" }).success,
    ).toBe(true);
  });

  test("accepts 180,000 characters and rejects longer source material", () => {
    expect(
      analyzeContentInputSchema.safeParse({ content: "a".repeat(180_000), focus: "" }).success,
    ).toBe(true);
    expect(
      analyzeContentInputSchema.safeParse({ content: "a".repeat(180_001), focus: "" }).success,
    ).toBe(false);
  });
});
