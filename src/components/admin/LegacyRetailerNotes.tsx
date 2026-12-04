import { useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { saveRetailerNotesFn } from "@/lib/deals.functions";
import type { RetailerItem } from "@/lib/deals-logic";

export function LegacyRetailerNotes({
  retailers,
  refresh,
}: {
  retailers: RetailerItem[];
  refresh: () => Promise<void>;
}) {
  const [selected, setSelected] = useState("");
  const retailer = retailers.find(({ id }) => id === selected);

  return (
    <section className="max-w-2xl space-y-4 bg-paper p-4 brutal-border">
      <h2 className="font-display text-xl">Retailer Notes</h2>
      <label className="block font-bold">
        Retailer
        <select
          className="mt-1 block w-full bg-white p-2 brutal-border"
          value={selected}
          onChange={(event) => setSelected(event.target.value)}
        >
          <option value="">Choose a retailer</option>
          {retailers.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      {retailer && <NotesForm key={retailer.id} retailer={retailer} refresh={refresh} />}
    </section>
  );
}

function NotesForm({
  retailer,
  refresh,
}: {
  retailer: RetailerItem;
  refresh: () => Promise<void>;
}) {
  const save = useServerFn(saveRetailerNotesFn);
  const [note, setNote] = useState(retailer.notes);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage("");
    setFailed(false);
    try {
      await save({ data: { id: retailer.id, notes: note } });
      await refresh();
      setMessage("Retailer notes saved.");
    } catch {
      setFailed(true);
      setMessage("Could not save retailer notes.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="space-y-3" onSubmit={submit}>
      <label className="block font-bold">
        Notes
        <textarea
          className="mt-1 block w-full bg-white p-2 brutal-border"
          rows={5}
          maxLength={2000}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </label>
      <Button type="submit" disabled={busy}>
        Save notes
      </Button>
      {message && <p role={failed ? "alert" : "status"}>{message}</p>}
    </form>
  );
}
