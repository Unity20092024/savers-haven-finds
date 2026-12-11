import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { AdminPage } from "@/lib/admin-pagination";

export function ManagementFilters({
  label,
  value,
  onChange,
}: {
  label: string;
  value: AdminPage;
  onChange: (page: AdminPage) => void;
}) {
  const [search, setSearch] = useState(value.q);
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        onChange({ ...value, q: search, page: 1 });
      }}
    >
      <label className="min-w-0 flex-1 basis-44 text-sm font-semibold">
        {label}
        <input
          type="search"
          maxLength={120}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="block min-h-11 w-full rounded border border-ink/40 bg-white px-2"
        />
      </label>
      <Button type="submit" variant="outline" className="min-h-11">
        Search
      </Button>
      <label className="text-sm font-semibold">
        Sort
        <select
          className="block min-h-11 rounded border border-ink/40 bg-white px-2"
          value={value.sort}
          onChange={(event) =>
            onChange({ ...value, sort: event.target.value as AdminPage["sort"], page: 1 })
          }
        >
          <option value="default">Default order</option>
          <option value="title">Title A–Z</option>
          <option value="oldest">Oldest first</option>
        </select>
      </label>
      <label className="text-sm font-semibold">
        Per page
        <select
          className="block min-h-11 rounded border border-ink/40 bg-white px-2"
          value={value.size}
          onChange={(event) =>
            onChange({ ...value, size: Number(event.target.value) as AdminPage["size"], page: 1 })
          }
        >
          {[10, 25, 50].map((size) => (
            <option key={size}>{size}</option>
          ))}
        </select>
      </label>
    </form>
  );
}
