import { describe, expect, it } from "vitest";
import { defaultRanking, scoreEngagement } from "@/lib/engagement";

const basic = { upvotes: 6, downvotes: 1, comments: 3, saves: 2, views: 10 };

describe("recent product engagement rankings", () => {
  it("cannot rank single votes, downvotes or view-only activity", () => {
    expect(
      scoreEngagement({ ...basic, upvotes: 1, views: 1_000_000 }, defaultRanking, "trending"),
    ).toBe(0);
    expect(scoreEngagement({ ...basic, upvotes: 0, downvotes: 50 }, defaultRanking, "hot")).toBe(0);
  });

  it("penalizes downvotes and applies the HOT positive vote ratio", () => {
    const popular = scoreEngagement(basic, defaultRanking, "trending");
    const mixed = scoreEngagement({ ...basic, downvotes: 6 }, defaultRanking, "trending");
    expect(popular).toBeGreaterThan(mixed);
    expect(scoreEngagement({ ...basic, downvotes: 6 }, defaultRanking, "hot")).toBe(0);
    expect(scoreEngagement(basic, defaultRanking, "hot")).toBeGreaterThan(0);
  });

  it("caps secondary engagement so unusually high views cannot overshadow votes", () => {
    const inflated = scoreEngagement(
      { ...basic, upvotes: 2, downvotes: 0, views: 1_000_000 },
      defaultRanking,
      "trending",
    );
    const voted = scoreEngagement(
      { ...basic, comments: 0, saves: 0, views: 0 },
      defaultRanking,
      "trending",
    );
    expect(voted).toBeGreaterThan(inflated);
  });
});
