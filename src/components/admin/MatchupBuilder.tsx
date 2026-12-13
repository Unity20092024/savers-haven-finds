import { useState } from "react";
import { AdminProductImage } from "./AdminProductImage";
import { StudioImageUpload } from "./StudioImageUpload";
import { MatchupBoard, matchupCaption, matchupTile } from "@/components/community/MatchupBoard";
import { type MatchupFormat, matchupImage, voteReactions } from "@/lib/community-matchups";

export function MatchupBuilder({
  format,
  labels,
  images,
  canSave,
}: {
  format: MatchupFormat;
  labels?: string[] | undefined;
  images?: string[] | undefined;
  canSave: boolean;
}) {
  const [choices, setChoices] = useState([labels?.[0] ?? "", labels?.[1] ?? ""]);
  const [pictures, setPictures] = useState([images?.[0] ?? "", images?.[1] ?? ""]);
  const label = (i: number) =>
    format === "love-hate" ? voteReactions[i] : choices[i] || `Choice ${i + 1}`;
  const replace = (values: string[], index: number, value: string) =>
    values.map((old, i) => (i === index ? value : old));
  const card = (index: number) => {
    const picture = pictures[index];
    return (
      <div className={matchupTile}>
        {picture && matchupImage.safeParse(picture).success ? (
          <AdminProductImage
            reference={picture}
            alt=""
            className="aspect-square w-full min-w-0 rounded-md object-contain"
          />
        ) : (
          <div
            aria-hidden
            className="grid aspect-square place-items-center rounded bg-white/10 text-2xl text-white/60"
          >
            {index + 1}
          </div>
        )}
        <p className={matchupCaption}>{label(index)}</p>
      </div>
    );
  };
  return (
    <div className="min-w-0 space-y-4">
      <section aria-label="Live matchup preview" className="max-w-2xl space-y-2">
        <h3 className="font-display">Live matchup preview</h3>
        <MatchupBoard separator={format === "versus" ? "VS" : "OR"}>
          {card(0)}
          {card(1)}
        </MatchupBoard>
      </section>
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        {[0, 1].map((index) => (
          <fieldset className="min-w-0 space-y-2 border border-ink p-3" key={index}>
            <legend className="px-1 font-bold">
              {format === "love-hate" ? voteReactions[index] : `Choice ${index + 1}`}
            </legend>
            {format !== "love-hate" && (
              <label className="block">
                Choice label
                <input
                  name={`choice-${index}`}
                  value={choices[index] ?? ""}
                  maxLength={120}
                  required
                  className="mt-1 block min-h-11 w-full min-w-0 rounded border border-ink bg-paper p-2"
                  onChange={(event) => setChoices(replace(choices, index, event.target.value))}
                />
              </label>
            )}
            <label className="block">
              Image link or media reference
              <input
                name={`image-${index}`}
                value={pictures[index] ?? ""}
                maxLength={1200}
                className="mt-1 block min-h-11 w-full min-w-0 rounded border border-ink bg-paper p-2"
                onChange={(event) => setPictures(replace(pictures, index, event.target.value))}
              />
            </label>
            {canSave && (
              <StudioImageUpload
                label={`Upload choice ${index + 1} image`}
                onUpload={(reference) =>
                  setPictures((current) => replace(current, index, reference))
                }
              />
            )}
          </fieldset>
        ))}
      </div>
    </div>
  );
}
