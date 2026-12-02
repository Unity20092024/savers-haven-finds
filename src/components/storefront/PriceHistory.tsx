import { type PriceHistoryEntry } from "@/lib/deals-logic";

const date = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

export function PriceHistory({ entries }: { entries: PriceHistoryEntry[] }) {
  const actual = entries.flatMap((entry) => {
    const time = Date.parse(entry.recorded_at);
    return entry.price_cents != null && Number.isFinite(time)
      ? [{ ...entry, cents: entry.price_cents, time }]
      : [];
  });
  const first = actual[0]?.time;
  const last = actual.at(-1)?.time;
  if (actual.length < 2 || first === undefined || last === undefined || last <= first) return null;
  const maximum = Math.max(...actual.map(({ cents }) => cents));
  const minimum = Math.min(...actual.map(({ cents }) => cents));
  const points = actual
    .map(
      ({ cents, time }) =>
        `${8 + ((time - first) / (last - first)) * 304},${maximum === minimum ? 50 : 92 - ((cents - minimum) / (maximum - minimum)) * 84}`,
    )
    .join(" ");
  return (
    <section className="space-y-3 bg-paper p-4 brutal-border sm:p-6">
      <h2 className="font-display text-2xl uppercase">Recorded Price History</h2>
      <svg aria-hidden="true" viewBox="0 0 320 100" className="h-40 w-full bg-brand-cyan/20">
        <polyline
          points={points}
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinejoin="round"
        />
      </svg>
      <details>
        <summary className="cursor-pointer font-bold underline">View recorded prices</summary>
        <table className="mt-2 w-full text-left text-sm">
          <thead>
            <tr>
              <th scope="col">Recorded date (UTC)</th>
              <th scope="col">Listed price</th>
            </tr>
          </thead>
          <tbody>
            {actual.map((entry) => (
              <tr key={entry.id} className="border-b border-ink">
                <td className="py-1">{date.format(entry.time)}</td>
                <td>{entry.price_display}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
