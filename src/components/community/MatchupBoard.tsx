import type { ReactNode } from "react";
import "./MatchupBoard.css";

export function MatchupBoard({
  separator,
  children,
}: {
  separator: "VS" | "OR";
  children: [ReactNode, ReactNode];
}) {
  return (
    <div className="matchup-board">
      {children}
      <span aria-hidden className="matchup-emblem" data-separator={separator}>
        <span className="matchup-emblem-gloss" />
        <span className="matchup-emblem-label">{separator}</span>
      </span>
    </div>
  );
}

export const matchupTile = "matchup-tile";
export const matchupCaption = "matchup-caption";
