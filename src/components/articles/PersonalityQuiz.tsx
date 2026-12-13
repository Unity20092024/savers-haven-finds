import { AdminProductImage } from "@/components/admin/AdminProductImage";
import { useId, useRef, useState, useSyncExternalStore } from "react";
import { ArrowRight, Sparkles } from "lucide-react";
import { ImageSticker } from "@/components/storefront/ImageSticker";
import { SharingActions } from "@/components/storefront/SharingActions";
import { personalityResult, type PersonalityQuiz as Quiz } from "@/lib/articles";
import { resolveProductImage } from "@/lib/product-images";
import "./PersonalityQuiz.css";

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
  const cover = outcome ? outcome.image : answers.length === 0 ? quiz.coverImage : undefined;
  const photo = (reference: string, alt: string, width: number, height: number) =>
    preview && reference.startsWith("storage:") ? (
      <AdminProductImage reference={reference} alt={alt} />
    ) : (
      <img
        src={resolveProductImage(reference)}
        alt={alt}
        width={width}
        height={height}
        loading="lazy"
        referrerPolicy="no-referrer"
      />
    );

  return (
    <section
      className="personality-quiz"
      aria-labelledby={id}
      id={shared ? hash.slice(1) : undefined}
    >
      <div className="quiz-kicker">
        <Sparkles size={15} aria-hidden /> {outcome ? "Your result" : "Personality quiz"}
        {!cover && <ImageSticker kind={quiz.sticker} side="right" />}
      </div>
      <h2 id={id} ref={panel} tabIndex={-1}>
        {outcome?.title ||
          (answers.length === 0 && quiz.title) ||
          question?.prompt ||
          "Quiz unavailable"}
      </h2>
      {!outcome && answers.length === 0 && quiz.intro && <p className="quiz-intro">{quiz.intro}</p>}
      {cover ? (
        <div className="quiz-cover photo-sticker-anchor">
          {photo(cover, (outcome ? outcome.alt : quiz.coverAlt) ?? "", 720, 450)}
          <ImageSticker kind={quiz.sticker} side="right" />
        </div>
      ) : null}
      {outcome ? (
        <>
          <p className="quiz-result">{outcome.description}</p>
          {resultUrl && <SharingActions url={resultUrl} title={outcome.title} />}
          <button
            type="button"
            className="quiz-restart"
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
          <div className="quiz-progress">
            <label htmlFor={id + "-progress"}>
              Question {answers.length + 1} of {quiz.questions.length}
            </label>
            <progress
              id={id + "-progress"}
              value={answers.length + 1}
              max={quiz.questions.length}
            />
          </div>
          {answers.length === 0 && quiz.title && <h3>{question.prompt}</h3>}
          <div className="quiz-answers">
            {question.options.map((option, index) => (
              <button
                type="button"
                key={index}
                className="quiz-answer"
                onClick={() => {
                  answer([...answers, index]);
                  focusTitle();
                }}
              >
                {option.image && photo(option.image, option.alt ?? "", 320, 208)}
                <span>
                  {option.emoji && <span aria-hidden>{option.emoji} </span>}
                  {option.title || `Answer ${index + 1}`}
                  <ArrowRight size={16} aria-hidden />
                </span>
              </button>
            ))}
          </div>
          {answers.length > 0 && (
            <button
              className="quiz-back"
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
      ) : null}
    </section>
  );
}
