import { Button } from "@/components/ui/button";
import {
  blankTriviaQuestion,
  triviaMaxChoices,
  triviaMaxQuestions,
  triviaMinQuestions,
  type TriviaDraftQuestion,
} from "@/lib/community-trivia";

const field = "mt-1 block w-full min-w-0 rounded border border-ink bg-paper p-2";

export function TriviaQuestionsEditor({
  questions,
  onChange,
}: {
  questions: TriviaDraftQuestion[];
  onChange: (questions: TriviaDraftQuestion[]) => void;
}) {
  return (
    <div className="space-y-3">
      <p className="text-sm">
        Enter 2 to 10 questions. Members see the answer key and explanations after submitting.
      </p>
      {questions.map((question, index) => {
        const update = (next: TriviaDraftQuestion) =>
          onChange(questions.map((item, i) => (i === index ? next : item)));
        return (
          <fieldset className="min-w-0 space-y-3 rounded border-2 border-ink p-3" key={index}>
            <legend className="px-1 font-bold">Question {index + 1}</legend>
            <label className="block">
              Question text
              <input
                className={field}
                value={question.prompt}
                maxLength={240}
                required
                onChange={(event) => update({ ...question, prompt: event.target.value })}
              />
            </label>
            {question.options.map((option, optionIndex) => (
              <label className="block" key={optionIndex}>
                Choice {optionIndex + 1}
                <input
                  className={field}
                  value={option}
                  maxLength={120}
                  required
                  onChange={(event) =>
                    update({
                      ...question,
                      options: question.options.map((value, i) =>
                        i === optionIndex ? event.target.value : value,
                      ),
                    })
                  }
                />
              </label>
            ))}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={question.options.length >= triviaMaxChoices}
                onClick={() => update({ ...question, options: [...question.options, ""] })}
              >
                Add choice
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={question.options.length <= 2}
                onClick={() =>
                  update({
                    ...question,
                    options: question.options.slice(0, -1),
                    correct: Math.min(question.correct, question.options.length - 1),
                  })
                }
              >
                Remove last choice
              </Button>
            </div>
            <label className="block">
              Correct choice
              <select
                className={field}
                value={question.correct}
                onChange={(event) => update({ ...question, correct: Number(event.target.value) })}
              >
                {question.options.map((_, i) => (
                  <option key={i} value={i + 1}>
                    Choice {i + 1}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              Explanation (optional)
              <textarea
                className={field}
                value={question.explanation}
                maxLength={500}
                rows={2}
                onChange={(event) => update({ ...question, explanation: event.target.value })}
              />
            </label>
            <Button
              type="button"
              variant="outline"
              disabled={questions.length <= triviaMinQuestions}
              onClick={() => onChange(questions.filter((_, i) => index !== i))}
            >
              Remove question {index + 1}
            </Button>
          </fieldset>
        );
      })}
      <Button
        type="button"
        variant="outline"
        disabled={questions.length >= triviaMaxQuestions}
        onClick={() => onChange([...questions, blankTriviaQuestion()])}
      >
        Add question
      </Button>
    </div>
  );
}
