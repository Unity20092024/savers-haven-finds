import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { importCatalogCsvFn, upsertRetailerFn } from "@/lib/deals.functions";
import { retailerInputSchema, slugifyCategory, type RetailerItem } from "@/lib/deals-logic";

const field = "mt-1 w-full bg-paper p-2 brutal-border";

export function RetailerPanel({ retailers }: { retailers: RetailerItem[] }) {
  const [search, setSearch] = useState("");
  const [activeOnly, setActiveOnly] = useState(false);
  const [selected, setSelected] = useState<RetailerItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const saveRetailer = useServerFn(upsertRetailerFn);
  const importCatalog = useServerFn(importCatalogCsvFn);
  const client = useQueryClient();

  async function refresh() {
    await Promise.all([
      client.invalidateQueries({ queryKey: ["storefront-catalog"] }),
      client.invalidateQueries({ queryKey: ["admin-dashboard"] }),
    ]);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const input = retailerInputSchema.safeParse({
      id: selected?.id,
      name: data.get("name"),
      slug: selected?.slug ?? slugifyCategory(String(data.get("name") ?? "")),
      website_url: data.get("website"),
      affiliate_program: data.get("affiliate"),
      notes: data.get("notes"),
      is_active: data.has("active"),
    });
    if (!input.success) {
      toast.error(input.error.issues[0]?.message ?? "Check the retailer details.");
      return;
    }
    setBusy(true);
    try {
      const saved = await saveRetailer({ data: input.data });
      setSelected(saved);
      await refresh();
      toast.success("Retailer saved.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save retailer.");
    } finally {
      setBusy(false);
    }
  }

  async function submitImport(event: FormEvent) {
    event.preventDefault();
    if (!file || file.size > 500_000) {
      toast.error("Choose a CSV up to 500 KB.");
      return;
    }
    setBusy(true);
    try {
      const count = await importCatalog({ data: { csv: await file.text() } });
      setFile(null);
      setFileKey((key) => key + 1);
      await refresh();
      toast.success(`Imported ${count} products.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Import failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="min-w-0 space-y-3 bg-paper p-4 brutal-border">
        <h2 className="font-display text-xl uppercase">Retailers</h2>
        <label className="block">
          Search retailers
          <input
            className={field}
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={activeOnly}
            onChange={(event) => setActiveOnly(event.target.checked)}
          />{" "}
          Active retailers only
        </label>
        <label>
          Choose retailer
          <select
            className={field}
            value={selected?.id ?? ""}
            onChange={(e) =>
              setSelected(retailers.find((retailer) => retailer.id === e.target.value) ?? null)
            }
          >
            <option value="">New retailer</option>
            {retailers
              .filter(
                (retailer) =>
                  retailer.id === selected?.id ||
                  ((!activeOnly || retailer.is_active) &&
                    `${retailer.name} ${retailer.slug}`
                      .toLowerCase()
                      .includes(search.trim().toLowerCase())),
              )
              .map((retailer) => (
                <option key={retailer.id} value={retailer.id}>
                  {retailer.name} ({retailer.slug})
                </option>
              ))}
          </select>
        </label>
        <form key={selected?.id ?? "new"} onSubmit={save}>
          <fieldset disabled={busy} className="grid gap-3">
            <label>
              Name
              <input
                className={field}
                name="name"
                defaultValue={selected?.name}
                required
                maxLength={80}
              />
            </label>
            <label>
              Website
              <input
                className={field}
                name="website"
                type="url"
                defaultValue={selected?.website_url ?? ""}
              />
            </label>
            <label>
              Existing program label
              <input
                className={field}
                name="affiliate"
                defaultValue={selected?.affiliate_program}
                maxLength={120}
              />
            </label>
            <label>
              Internal notes
              <textarea
                className={field}
                name="notes"
                defaultValue={selected?.notes}
                maxLength={500}
              />
            </label>
            <label>
              <input name="active" type="checkbox" defaultChecked={selected?.is_active ?? true} />{" "}
              Active in storefront filters
            </label>
            <Button type="submit" className="justify-self-start" variant="brutalBlack">
              Save retailer
            </Button>
          </fieldset>
        </form>
      </section>
      <section className="min-w-0 space-y-3 bg-paper p-4 brutal-border">
        <h2 className="font-display text-xl uppercase">Import products from CSV</h2>
        <p className="text-sm">
          Import up to 250 new products. Use existing category and retailer slugs. Products are
          imported as drafts unless <code>is_published</code> is set to <code>true</code>.
        </p>
        <a className="font-bold underline" href="/product-import-template.csv" download>
          Download CSV template
        </a>
        <form onSubmit={submitImport} className="space-y-3">
          <label className="block">
            Product CSV
            <input
              key={fileKey}
              className={field}
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
          <Button type="submit" variant="brutalCyan" disabled={busy || !file}>
            Import products
          </Button>
        </form>
      </section>
    </div>
  );
}
