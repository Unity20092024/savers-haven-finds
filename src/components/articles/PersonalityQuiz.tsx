import { useId, useRef, useState, useSyncExternalStore } from "react";
import { SharingActions } from "@/components/storefront/SharingActions";
import { personalityResult, type PersonalityQuiz as Quiz } from "@/lib/articles";
import { resolveProductImage } from "@/lib/product-images";

const action = "min-h-11 border-2 border-ink bg-brand-yellow px-4 py-2 font-bold text-ink";
function subscribe(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

export function PersonalityQuiz({ quiz, preview }: { quiz: Quiz; preview: boolean }) {
  const id = useId();
  const panel = useRef<HTMLHeadingElement>(null);
  const [answers, answer] = useState<number[]>([]);
  const [ignoreShared, setIgnoreShared] = useState(false);
  const hash = useSyncExternalStore(
    subscribe,
    () => window.location.hash,
    () => "",
  );
  const marker = `#quiz-${quiz.quizId}-result-`;
  const shared =
    !preview && !ignoreShared && hash.startsWith(marker)
      ? quiz.outcomes.find(({ id }) => id === hash.slice(marker.length))
      : undefined;
  const outcome = shared ?? personalityResult(quiz, answers);
  const question = quiz.questions[answers.length];
  const resultUrl =
    !preview && outcome && typeof window !== "undefined"
      ? new URL(marker + outcome.id, window.location.href).href
      : "";
  const focusTitle = () => requestAnimationFrame(() => panel.current?.focus());

  return (
    <section
      className="min-w-0 space-y-4 border-4 border-ink bg-brand-lime p-4 text-ink brutal-shadow-sm sm:p-6"
      aria-labelledby={id}
      id={shared ? hash.slice(1) : undefined}
    >
      <p className="font-bold uppercase tracking-wide">Personality Quiz</p>
      <p className="text-sm">Just for fun.</p>
      {outcome ? (
        <>
          <h2 id={id} ref={panel} tabIndex={-1} className="wrap-anywhere font-display text-3xl">
            {outcome.title}
          </h2>
          {outcome.image && (
            <img
              src={resolveProductImage(outcome.image)}
              alt={outcome.alt ?? ""}
              width={720}
              height={450}
              loading="lazy"
              className="aspect-[16/10] w-full object-cover"
            />
          )}
          <p className="wrap-anywhere whitespace-pre-wrap">{outcome.description}</p>
          {resultUrl && <SharingActions url={resultUrl} title={outcome.title} />}
          <button
            type="button"
            className={action}
            onClick={() => {
              setIgnoreShared(true);
              answer([]);
              focusTitle();
            }}
          >
            {shared ? "Take the quiz" : "Try again"}
          </button>
        </>
      ) : question ? (
        <>
          <p className="font-bold">
            Question {answers.length + 1} of {quiz.questions.length}
          </p>
          <h2 id={id} ref={panel} tabIndex={-1} className="wrap-anywhere font-display text-2xl">
            {question.prompt || "New question"}
          </h2>
          <div className="grid min-w-0 gap-2 sm:grid-cols-2">
            {question.options.map((option, index) => (
              <button
                type="button"
                key={index}
                className={`${action} wrap-anywhere text-left hover:bg-brand-cyan`}
                onClick={() => {
                  answer([...answers, index]);
                  focusTitle();
                }}
              >
                {option.title || `Answer ${index + 1}`}
              </button>
            ))}
          </div>
          {answers.length > 0 && (
            <button
              className="min-h-11 font-bold underline"
              type="button"
              onClick={() => {
                answer(answers.slice(0, -1));
                focusTitle();
              }}
            >
              Previous question
            </button>
          )}
        </>
      ) : (
        <h2 id={id} className="font-bold">
          Quiz unavailable
        </h2>
      )}
    </section>
  );
}
