import { z } from "zod";

export const triviaMinQuestions = 2;
export const triviaMaxQuestions = 10;
export const triviaMaxChoices = 6;
const triviaChoice = z.number().int().min(1).max(triviaMaxChoices);
const question = z.object({
  prompt: z.string().trim().min(1).max(240),
  options: z.array(z.string().trim().min(1).max(120)).min(2).max(triviaMaxChoices),
});
const key = z.object({ correct: triviaChoice, explanation: z.string().trim().max(500) });
export const triviaQuestions = z.array(question).min(triviaMinQuestions).max(triviaMaxQuestions);
export const triviaKeys = z.array(key).min(triviaMinQuestions).max(triviaMaxQuestions);
export const triviaAnswers = z.array(triviaChoice).min(triviaMinQuestions).max(triviaMaxQuestions);
export const triviaDraft = z
  .array(
    question.extend(key.shape).superRefine(({ options, correct }, ctx) => {
      if (correct > options.length)
        ctx.addIssue({ code: "custom", path: ["correct"], message: "Select a listed answer." });
      if (new Set(options.map((option) => option.toLowerCase())).size !== options.length)
        ctx.addIssue({
          code: "custom",
          path: ["options"],
          message: "Enter distinct answer choices.",
        });
    }),
  )
  .min(triviaMinQuestions)
  .max(triviaMaxQuestions);
export const triviaResult = z.object({
  points: z.number().int().nonnegative(),
  answers: triviaAnswers,
  key: triviaKeys,
});
export type TriviaQuestion = z.infer<typeof question>;
export type TriviaDraftQuestion = z.infer<typeof triviaDraft>[number];

export const blankTriviaQuestion = (): TriviaDraftQuestion => ({
  prompt: "",
  options: ["", ""],
  correct: 1,
  explanation: "",
});
