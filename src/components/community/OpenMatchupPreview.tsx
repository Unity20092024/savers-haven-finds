import { useState } from "react";
import type { CardAppearance } from "@/lib/card-appearance";
import { MatchupBoard, matchupCaption, matchupTile } from "./MatchupBoard";
import { MatchupPhoto } from "./MatchupPhoto";

type Choice = {
  label: string;
  image?: string | undefined;
  appearance?: CardAppearance;
  href?: string;
};

export function OpenMatchupPreview({
  choices,
  separator,
}: {
  choices: [Choice, Choice];
  separator: "VS" | "OR";
}) {
  const [selected, select] = useState<number>();
  const choice = selected === undefined ? undefined : choices[selected];
  const renderChoice = (index: 0 | 1) => (
    <button
      type="button"
      aria-pressed={selected === index}
      className={matchupTile}
      onClick={() => select(index)}
    >
      <MatchupPhoto image={choices[index].image} appearance={choices[index].appearance} />
      <span className={matchupCaption}>{choices[index].label}</span>
    </button>
  );
  return (
    <>
      <MatchupBoard separator={separator} open>
        {renderChoice(0)}
        {renderChoice(1)}
      </MatchupBoard>
      {choice?.href && (
        <a className="preview-action" href={choice.href}>
          Explore {choice.label}
        </a>
      )}
    </>
  );
}
