import { ManagementFilters } from "./ManagementFilters";
import { ManagementPagination } from "./ManagementPagination";
import { initialAdminPage } from "@/lib/admin-pagination";
import { affiliatePartnersQuery } from "@/lib/affiliate-partners-query";
import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getAffiliateOffersAdmin, saveAffiliateOffer } from "@/lib/affiliate-offers.functions";
import type { ProductItem, RetailerItem } from "@/lib/deals-logic";

const field = "mt-1 block w-full rounded border border-ink/40 bg-paper px-2 py-2";
const empty = {
  product_id: "",
  retailer_id: "",
  affiliate_program_id: null as string | null,
  affiliate_url: "",
  price_display: "",
  is_active: true,
};

export function AffiliateOffersPanel({
  products,
  retailers,
}: {
  products: ProductItem[];
  retailers: RetailerItem[];
}) {
  const [page, setPage] = useState(initialAdminPage);
  const query = useQuery({
    queryKey: ["admin-affiliate-offers", page],
    placeholderData: (previous) => previous,
    queryFn: () => getAffiliateOffersAdmin({ data: page }),
  });
  const [form, setForm] = useState(empty);
  const partners = useQuery(affiliatePartnersQuery(form.retailer_id)).data;
  const [busy, setBusy] = useState(false);
  const name = (id: string) =>
    retailers.find((retailer) => retailer.id === id)?.name ?? "Unassigned retailer";
  const selectedProduct = products.find((product) => product.id === form.product_id);
  const selectedOffer = query.data?.offers.find((item) => item.product_id === form.product_id);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const { affiliate_program_id, ...fields } = form;
      await saveAffiliateOffer({
        data: { ...fields, ...(partners?.available ? { affiliate_program_id } : {}) },
      });
      await query.refetch();
      toast.success("Retailer offer saved.");
    } catch {
      toast.error("Could not save this retailer offer. Check the link and selection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-5 rounded-xl border border-ink/25 bg-paper p-4 sm:p-6">
      <h2 className="font-display text-2xl">Affiliate offers and tracking</h2>
      {query.isPending && <p role="status">Loading affiliate offers…</p>}
      {query.isError && <p role="alert">Affiliate management is unavailable.</p>}
      {query.data?.available === false && (
        <p>Alternate offers are awaiting the database migration.</p>
      )}
      {query.data?.available && (
        <>
          <p>
            Each product retains its primary BUY HERE link. Alternate offers appear below it on the
            product page.
          </p>
          <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
            <label>
              Product
              <select
                required
                className={field}
                value={form.product_id}
                onChange={(event) => setForm({ ...form, product_id: event.target.value })}
              >
                <option value="">Choose a product</option>
                {form.product_id && !selectedProduct && (
                  <option value={form.product_id}>
                    {selectedOffer?.products?.title ?? "Selected product"}
                  </option>
                )}
                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Retailer
              <select
                required
                className={field}
                value={form.retailer_id}
                onChange={(event) =>
                  setForm({ ...form, retailer_id: event.target.value, affiliate_program_id: null })
                }
              >
                <option value="">Choose a retailer</option>
                {retailers.map((retailer) => (
                  <option key={retailer.id} value={retailer.id}>
                    {retailer.name}
                  </option>
                ))}
              </select>
            </label>
            {partners?.available && (
              <label>
                Advertiser program
                <select
                  className={field}
                  value={form.affiliate_program_id ?? ""}
                  onChange={(event) =>
                    setForm({ ...form, affiliate_program_id: event.target.value || null })
                  }
                >
                  <option value="">No program association</option>
                  {partners.programs
                    .filter(
                      (item) =>
                        item.retailer_id === form.retailer_id &&
                        (item.is_active || item.id === form.affiliate_program_id),
                    )
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                </select>
              </label>
            )}
            <label>
              Affiliate Link
              <input
                required
                type="url"
                className={field}
                value={form.affiliate_url}
                maxLength={2000}
                onChange={(event) => setForm({ ...form, affiliate_url: event.target.value })}
              />
            </label>
            <label>
              Verified current price (optional)
              <input
                className={field}
                value={form.price_display}
                maxLength={80}
                onChange={(event) => setForm({ ...form, price_display: event.target.value })}
              />
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(event) => setForm({ ...form, is_active: event.target.checked })}
              />{" "}
              Active offer
            </label>
            <div className="flex gap-2">
              <Button type="submit" disabled={busy}>
                Save retailer offer
              </Button>
              <Button type="button" variant="outline" onClick={() => setForm(empty)}>
                Clear
              </Button>
            </div>
          </form>
          <ManagementFilters
            label="Search offer by product title"
            value={page}
            onChange={setPage}
          />
          {!query.isPlaceholderData && (
            <ManagementPagination
              page={page.page}
              size={page.size}
              total={query.data.total}
              onPage={(next) => setPage({ ...page, page: next })}
            />
          )}
          {!query.data.offers.length && !query.isFetching && <p>No offers match this search.</p>}
          {!!query.data.offers.length && (
            <ul className="divide-y divide-ink/20">
              {query.data.offers.map((offer) => (
                <li
                  key={offer.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2"
                >
                  <span>
                    {offer.products?.title ?? "Product"} · {name(offer.retailer_id)} ·{" "}
                    {offer.is_active ? "Active" : "Inactive"}
                  </span>
                  <Button type="button" variant="outline" onClick={() => setForm(offer)}>
                    Edit offer
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <section className="space-y-2" aria-label="Affiliate click summary">
            <h3 className="font-display text-lg">Affiliate clicks · last 30 days</h3>
            {query.data.summary.length ? (
              <table className="w-full text-left text-sm">
                <thead>
                  <tr>
                    <th scope="col">Retailer</th>
                    <th scope="col">All clicks</th>
                    <th scope="col">Alternate offers</th>
                  </tr>
                </thead>
                <tbody>
                  {query.data.summary.map((row) => (
                    <tr key={row.retailer_id} className="border-t border-ink/20">
                      <td className="py-2">{name(row.retailer_id)}</td>
                      <td>{row.clicks}</td>
                      <td>{row.alternate_clicks}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p>No recorded clicks in this window.</p>
            )}
          </section>
        </>
      )}
    </section>
  );
}
