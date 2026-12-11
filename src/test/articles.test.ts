import { describe, expect, it } from "vitest";
import {
  applyAppearance,
  articlePalettes,
  headings,
  readableColor,
  readingTime,
  readArticleGlobals,
} from "@/lib/articles";

describe("article appearance", () => {
  it("counts genuine words and creates stable block headings", () => {
    expect(readingTime([{ kind: "paragraph", text: "word ".repeat(226) }])).toBe(2);
    expect(
      headings([
        { kind: "paragraph", text: "Intro" },
        { kind: "heading", text: "First section" },
      ]),
    ).toEqual([{ text: "First section", id: "section-2" }]);
  });
  it("provides contrast on white and dark backgrounds", () => {
    expect(readableColor("#19181e", "#202024")).toBe("#ffffff");
    expect(readableColor("#ffffff", "#dddddd")).toBe("#000000");
  });
  it("preserves local overrides and uses deterministic global color rotation", () => {
    const global = readArticleGlobals({
      defaults: { showFlame: false },
      rotation: [articlePalettes.Stone, articlePalettes.Blue],
    });
    const input = {
      slug: "desk-finds",
      appearance: { contentsBackground: articlePalettes.Purple },
    };
    const appearance = applyAppearance(input, global);
    expect(appearance.contentsBackground).toBe(articlePalettes.Purple);
    expect(appearance.showFlame).toBe(false);
    expect(applyAppearance(input, global).stripBackground).toBe(appearance.stripBackground);
  });
});
