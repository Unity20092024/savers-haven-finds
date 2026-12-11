import { useId, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import {
  loadCommunityTriviaResult,
  submitCommunityTrivia,
} from "@/lib/community-activities.functions";
import type { TriviaQuestion } from "@/lib/community-trivia";

export function TriviaPlayer({
  activityId,
  memberId,
  questions,
  attempted,
  closed,
  onDone,
}: {
  activityId: string;
  memberId: string;
  questions: TriviaQuestion[];
  attempted: boolean;
  closed: boolean;
  onDone: () => Promise<unknown>;
}) {
  const legend = useRef<HTMLLegendElement>(null);
  const controls = useId();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const completed = attempted || submitted;
  const result = useQuery({
    queryKey: ["community-trivia-result", activityId, memberId],
    queryFn: () => loadCommunityTriviaResult({ data: activityId }),
    enabled: completed,
  });
  if (completed) {
    if (result.isPending) return <p role="status">Loading your result…</p>;
    if (!result.data || result.isError)
      return (
        <div className="space-y-2">
          <p role="alert">Your result could not be loaded.</p>
          <Button type="button" variant="outline" onClick={() => void result.refetch()}>
            Try again
          </Button>
        </div>
      );
    const { key, points, answers: recorded } = result.data;
    const correct = key.filter((answer, i) => answer.correct === recorded[i]).length;
    return (
      <section
        aria-label="Trivia results"
        className="space-y-3 border-2 border-ink bg-brand-cyan/15 p-3"
      >
        <p role="status" className="font-display text-xl">
          You scored {correct} of {questions.length}
        </p>
        <p className="font-bold">
          {points} community {points === 1 ? "point" : "points"} earned
        </p>
        <ol className="list-decimal space-y-3 pl-5">
          {questions.map((question, i) => {
            const answer = key[i];
            if (!answer) return null;
            return (
              <li key={i} className="wrap-anywhere">
                <p className="font-bold">{question.prompt}</p>
                {answer.correct !== recorded[i] && (
                  <p>Your answer: {question.options[(recorded[i] ?? 0) - 1]}</p>
                )}
                <p>Correct answer: {question.options[answer.correct - 1]}</p>
                {answer.explanation && <p>{answer.explanation}</p>}
              </li>
            );
          })}
        </ol>
      </section>
    );
  }
  if (closed) return null;
  const question = questions[index];
  if (!question) return null;
  const last = index === questions.length - 1;
  function goTo(next: number) {
    setIndex(next);
    requestAnimationFrame(() => legend.current?.focus());
  }
  return (
    <form
      className="space-y-3"
      onSubmit={async (event) => {
        event.preventDefault();
        if (busy || !answers[index]) return;
        if (!last) {
          goTo(index + 1);
          return;
        }
        setBusy(true);
        setError("");
        try {
          await submitCommunityTrivia({ data: { activityId, answers } });
          setSubmitted(true);
          void onDone();
        } catch (error) {
          setError(error instanceof Error ? error.message : "Could not submit trivia.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <p className="font-bold">
        Question {index + 1} of {questions.length}
      </p>
      <p className="text-sm">
        One submission per member. A perfect score earns 5 community points.
      </p>
      <fieldset className="min-w-0 space-y-2" key={index}>
        <legend ref={legend} tabIndex={-1} className="wrap-anywhere font-display">
          {question.prompt}
        </legend>
        {question.options.map((option, i) => (
          <label
            key={i}
            className="flex min-h-11 items-center gap-2 border border-ink bg-paper px-3 py-2 has-checked:bg-brand-yellow"
          >
            <input
              className="shrink-0"
              type="radio"
              name={controls}
              checked={answers[index] === i + 1}
              onChange={() =>
                setAnswers((previous) => {
                  const next = [...previous];
                  next[index] = i + 1;
                  return next;
                })
              }
              required
            />
            <span className="wrap-anywhere">{option}</span>
          </label>
        ))}
      </fieldset>
      <div className="flex flex-wrap gap-2">
        {index > 0 && (
          <Button type="button" variant="outline" disabled={busy} onClick={() => goTo(index - 1)}>
            Previous question
          </Button>
        )}
        <Button type="submit" variant="brutalBlack" disabled={busy || !answers[index]}>
          {last ? "Submit answers" : "Next question"}
        </Button>
      </div>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
