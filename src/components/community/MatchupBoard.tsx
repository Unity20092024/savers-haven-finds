import type { ReactNode } from "react";

export function MatchupBoard({
  separator,
  children,
}: {
  separator: "VS" | "OR";
  children: [ReactNode, ReactNode];
}) {
  return (
    <div className="relative isolate grid min-w-0 grid-cols-2 gap-3 py-2 sm:gap-6">
      {children}
      <span
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-[38%] grid size-11 -translate-x-1/2 -translate-y-1/2 -rotate-8 place-items-center rounded-full border-[3px] border-[#12dce3] bg-[#ec008c] font-display text-sm text-[#090710] shadow-[2px_4px_0_#15131c] sm:size-16 sm:text-xl"
      >
        {separator}
      </span>
    </div>
  );
}

export const matchupTile =
  "min-w-0 rounded-[1rem] border-[3px] border-[#ec008c] bg-gradient-to-b from-[#292633] to-[#15131c] p-2 text-white sm:p-3";
export const matchupCaption =
  "mt-2 flex min-h-11 items-center gap-1 rounded-sm bg-[#ec008c] px-1.5 py-1.5 font-display leading-tight text-[#090710] text-sm wrap-anywhere sm:px-2 sm:text-base";
