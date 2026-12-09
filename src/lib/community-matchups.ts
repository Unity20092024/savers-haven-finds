import { z } from "zod";

export const matchupFormats = ["versus", "love-hate"] as const;
export const activityKinds = [
  "poll",
  "quiz",
  "trivia",
  "challenge",
  "discussion",
  ...matchupFormats,
] as const;
export const activityLabels: Record<string, string> = {
  poll: "Poll",
  quiz: "Single-question Quiz",
  trivia: "Trivia Quiz",
  challenge: "Challenge",
  discussion: "Discussion",
  versus: "This VS That",
  "love-hate": "Love It or Hate It",
};
export const voteReactions = ["Love it", "Hate it"] as const;

export const matchupImage = z
  .string()
  .trim()
  .max(1200)
  .refine((value) => {
    if (value === "") return true;
    const url = URL.parse(value);
    return url?.protocol === "https:" && !url.username && !url.password && !/\s/.test(value);
  }, "Use a valid HTTPS image URL.");

export const activityStatusLabels: Record<string, string> = {
  recorded: "Vote recorded",
  correct: "Correct answer · 5 points",
  incorrect: "Answer recorded · 0 points",
  pending: "Waiting for moderation",
  approved: "Approved",
  rejected: "Not approved",
};
