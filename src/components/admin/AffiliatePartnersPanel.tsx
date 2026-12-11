import { ManagementPagination } from "./ManagementPagination";
import { ManagementFilters } from "./ManagementFilters";
import { initialAdminPage } from "@/lib/admin-pagination";
import { getAffiliatePartners } from "@/lib/affiliate-partners.functions";
import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { Tables } from "@/integrations/supabase/types";
import {
  partnerApprovals,
  clickGroups,
  type networkInput,
  type programInput,
} from "@/lib/affiliate-partners";
import {
  saveAffiliateNetwork,
  saveAffiliateProgram,
  getAffiliateClickTotals,
  getAffiliateConversions,
  importAffiliateConversions,
} from "@/lib/affiliate-partners.functions";
import type { ProductItem, RetailerItem } from "@/lib/deals-logic";
import type { z } from "zod";

const field = "mt-1 block w-full min-w-0 rounded border border-ink/30 bg-paper px-2 py-2";
const group = "grid gap-3 sm:grid-cols-2";
const section = "space-y-4 rounded-xl border border-ink/25 bg-paper p-4";
type Network = Tables<"affiliate_networks">;
type Program = Tables<"affiliate_programs">;

export function AffiliatePartnersPanel({
  products,
  retailers,
}: {
  products: ProductItem[];
  retailers: RetailerItem[];
}) {
  const [page, setPage] = useState(initialAdminPage);
  const [networkPage, setNetworkPage] = useState(1);
  const [activeOnly, setActiveOnly] = useState(false);
  const partners = useQuery({
    queryKey: ["affiliate-partners", "management", page, networkPage, activeOnly],
    queryFn: () =>
      getAffiliatePartners({ data: { ...page, networkPage, activeOnly, picker: false } }),
    placeholderData: (previous) => previous,
  });
  const [network, setNetwork] = useState<Network | "new">();
  const [program, setProgram] = useState<Program | "new">();
  const data = partners.data;
  async function refresh() {
    await partners.refetch();
  }

  return (
    <section className={section}>
      <h2 className="font-display text-2xl">Affiliate Management</h2>
      {partners.isPending && <p role="status">Loading affiliate partners…</p>}
      {partners.isError && <p role="alert">Could not load affiliate partners.</p>}
      {data?.available === false && <p>Affiliate partners await the hosted database migration.</p>}
      {data?.available && (
        <>
          <ManagementFilters
            label="Search affiliate partner name"
            value={page}
            onChange={(next) => {
              setPage(next);
              setNetworkPage(1);
            }}
          />
          <div className={group}>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={activeOnly}
                onChange={(event) => {
                  setActiveOnly(event.target.checked);
                  setNetworkPage(1);
                  setPage({ ...page, page: 1 });
                }}
              />
              Active partners only
            </label>
          </div>
          <section className="space-y-2">
            <h3 className="font-display text-lg">Affiliate Networks</h3>
            <Button type="button" variant="outline" onClick={() => setNetwork("new")}>
              Add affiliate network
            </Button>
            {network && (
              <NetworkForm
                key={network === "new" ? "new" : network.id}
                original={network === "new" ? undefined : network}
                done={async () => {
                  setNetwork(undefined);
                  await refresh();
                }}
                close={() => setNetwork(undefined)}
              />
            )}
            <ul className="divide-y divide-ink/20">
              {data.networks.map((item) => (
                <li
                  key={item.id}
                  className="flex min-w-0 flex-wrap items-center justify-between gap-2 py-2"
                >
                  <span className="min-w-0 wrap-anywhere">
                    <strong>{item.name}</strong> · {item.approval} ·{" "}
                    {item.is_active ? "Active" : "Inactive"}
                    {item.approval_source && (
                      <small className="block">{item.approval_source}</small>
                    )}
                    {item.website_url && (
                      <a
                        href={item.website_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block text-sm underline"
                      >
                        Official website
                      </a>
                    )}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-auto min-h-10 max-w-full whitespace-normal text-left wrap-anywhere"
                    onClick={() => setNetwork(item)}
                  >
                    Edit {item.name}
                  </Button>
                </li>
              ))}
            </ul>
            {!partners.isPlaceholderData && (
              <ManagementPagination
                page={networkPage}
                size={page.size}
                total={data.networkTotal}
                onPage={setNetworkPage}
              />
            )}
          </section>
          <section className="space-y-2">
            <h3 className="font-display text-lg">Advertiser and direct programs</h3>
            <Button type="button" variant="outline" onClick={() => setProgram("new")}>
              Add advertiser program
            </Button>
            {program && (
              <ProgramForm
                key={program === "new" ? "new" : program.id}
                original={program === "new" ? undefined : program}
                retailers={retailers}
                networks={data.networkOptions}
                done={async () => {
                  setProgram(undefined);
                  await refresh();
                }}
                close={() => setProgram(undefined)}
              />
            )}
            <ul className="divide-y divide-ink/20">
              {data.programs.map((item) => (
                <li
                  key={item.id}
                  className="flex min-w-0 flex-wrap items-center justify-between gap-2 py-2"
                >
                  <span className="min-w-0 wrap-anywhere">
                    <strong>{item.name}</strong> · {item.retailers?.name ?? "Retailer"} ·{" "}
                    {item.affiliate_networks?.name ?? "Direct program"} · {item.approval} ·{" "}
                    {item.is_active ? "Active" : "Inactive"}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-auto min-h-10 max-w-full whitespace-normal text-left wrap-anywhere"
                    onClick={() => setProgram(item)}
                  >
                    Edit {item.name}
                  </Button>
                </li>
              ))}
            </ul>
            {!partners.isPlaceholderData && (
              <ManagementPagination
                page={page.page}
                size={page.size}
                total={data.programTotal}
                onPage={(next) => setPage({ ...page, page: next })}
              />
            )}
          </section>
          <AffiliateAnalytics
            products={products}
            retailers={retailers}
            networks={data.networkOptions}
            programs={data.programs}
          />
        </>
      )}
    </section>
  );
}

type Common = z.infer<typeof networkInput>;
type ProgramFields = z.infer<typeof programInput>;
const defaults: Common = {
  name: "",
  approval: "unknown",
  dashboard_url: "",
  notes: "",
  is_active: true,
};
function PartnerFields<T extends Common>({
  value,
  update,
}: {
  value: T;
  update: (next: T) => void;
}) {
  return (
    <>
      <label>
        Partner name
        <input
          className={field}
          value={value.name}
          required
          maxLength={100}
          onChange={(e) => update({ ...value, name: e.target.value })}
        />
      </label>
      <label>
        Approval status
        <select
          className={field}
          value={value.approval}
          onChange={(e) => update({ ...value, approval: e.target.value as Common["approval"] })}
        >
          {partnerApprovals.map((approval) => (
            <option key={approval}>{approval}</option>
          ))}
        </select>
      </label>
      <label>
        Affiliate dashboard URL
        <input
          className={field}
          type="url"
          value={value.dashboard_url}
          onChange={(e) => update({ ...value, dashboard_url: e.target.value })}
        />
      </label>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={value.is_active}
          onChange={(e) => update({ ...value, is_active: e.target.checked })}
        />
        Active partner
      </label>
      <label className="sm:col-span-2">
        Private partnership notes
        <textarea
          className={field}
          maxLength={4000}
          value={value.notes}
          onChange={(e) => update({ ...value, notes: e.target.value })}
        />
      </label>
    </>
  );
}
function PartnerForm({
  label,
  save,
  close,
  children,
}: {
  label: string;
  save: () => Promise<void>;
  close: () => void;
  children: React.ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await save();
      toast.success("Affiliate partner saved.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save this partner.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      className={`${group} rounded border border-ink/20 p-3`}
      onSubmit={submit}
      aria-label={label}
    >
      {children}
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <Button type="submit" disabled={busy}>
          Save partner
        </Button>
        <Button type="button" variant="outline" onClick={close}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function NetworkForm({
  original,
  done,
  close,
}: {
  original: Network | undefined;
  done: () => Promise<void>;
  close: () => void;
}) {
  const [value, setValue] = useState<Common>(
    original
      ? {
          ...original,
          dashboard_url: original.dashboard_url ?? "",
          website_url: original.website_url ?? "",
          approval: partnerApprovals.find((value) => value === original.approval) ?? "unknown",
        }
      : defaults,
  );
  return (
    <PartnerForm
      label="Affiliate network"
      close={close}
      save={async () => {
        await saveAffiliateNetwork({ data: value });
        await done();
      }}
    >
      <PartnerFields value={value} update={setValue} />
      <label>
        Official website
        <input
          className={field}
          type="url"
          maxLength={2000}
          value={value.website_url ?? ""}
          onChange={(event) => setValue({ ...value, website_url: event.target.value })}
        />
      </label>
    </PartnerForm>
  );
}

function ProgramForm({
  original,
  retailers,
  networks,
  done,
  close,
}: {
  original: Program | undefined;
  retailers: RetailerItem[];
  networks: Network[];
  done: () => Promise<void>;
  close: () => void;
}) {
  const [value, setValue] = useState<ProgramFields>(
    original
      ? {
          ...original,
          dashboard_url: original.dashboard_url ?? "",
          approval: partnerApprovals.find((value) => value === original.approval) ?? "unknown",
        }
      : {
          ...defaults,
          retailer_id: "",
          network_id: null,
          commission_terms: "",
          cookie_duration_hours: null,
        },
  );
  return (
    <PartnerForm
      label="Advertiser program"
      close={close}
      save={async () => {
        await saveAffiliateProgram({ data: value });
        await done();
      }}
    >
      <PartnerFields value={value} update={setValue} />
      <label>
        Retailer
        <select
          required
          className={field}
          value={value.retailer_id}
          onChange={(e) => setValue({ ...value, retailer_id: e.target.value })}
        >
          <option value="">Select retailer</option>
          {retailers.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Affiliate Network
        <select
          className={field}
          value={value.network_id ?? ""}
          onChange={(e) => setValue({ ...value, network_id: e.target.value || null })}
        >
          <option value="">Direct program</option>
          {networks.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
              {item.is_active ? "" : " (inactive)"}
            </option>
          ))}
        </select>
      </label>
      <label>
        Verified commission terms
        <input
          className={field}
          maxLength={200}
          value={value.commission_terms}
          onChange={(e) => setValue({ ...value, commission_terms: e.target.value })}
        />
      </label>
      <label>
        Verified cookie duration (hours)
        <input
          className={field}
          type="number"
          min={0}
          max={87600}
          value={value.cookie_duration_hours ?? ""}
          onChange={(e) =>
            setValue({
              ...value,
              cookie_duration_hours: e.target.value ? Number(e.target.value) : null,
            })
          }
        />
      </label>
    </PartnerForm>
  );
}

function AffiliateAnalytics({
  products,
  retailers,
  networks,
  programs,
}: {
  products: ProductItem[];
  retailers: RetailerItem[];
  networks: Network[];
  programs: Program[];
}) {
  const now = new Date();
  const [range, setRange] = useState({
    since: new Date(now.getTime() - 29 * 86400_000).toISOString().slice(0, 10),
    until: now.toISOString().slice(0, 10),
    group: "retailer" as (typeof clickGroups)[number],
  });
  const [selected, setSelected] = useState("");
  const [source, setSource] = useState("");
  const [file, setFile] = useState<File>();
  const [verified, setVerified] = useState(false);
  const [busy, setBusy] = useState(false);
  const clicks = useQuery({
    queryKey: ["affiliate-click-totals", range],
    enabled: !!range.since && !!range.until && range.since <= range.until,
    queryFn: () => getAffiliateClickTotals({ data: range }),
  });
  const conversions = useQuery({
    queryKey: ["affiliate-conversions", selected],
    enabled: !!selected,
    queryFn: () => getAffiliateConversions({ data: selected }),
  });
  const names =
    range.group === "product"
      ? products.map((item) => ({ id: item.id, name: item.title }))
      : range.group === "retailer"
        ? retailers
        : networks;
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!file || !verified || file.size > 256_000) {
      toast.error("Choose a verified CSV under 256 KB.");
      return;
    }
    setBusy(true);
    try {
      const result = await importAffiliateConversions({
        data: { program: selected, source, csv: await file.text(), verified: true },
      });
      await conversions.refetch();
      toast.success(`${result.imported} imported, ${result.skipped} already recorded.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not import the CSV.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-4 border-t border-ink/20 pt-4">
      <h3 className="font-display text-lg">Outgoing clicks</h3>
      <div className="grid gap-3 sm:grid-cols-3">
        <label>
          Start date (UTC)
          <input
            className={field}
            type="date"
            value={range.since}
            onChange={(e) => setRange({ ...range, since: e.target.value })}
          />
        </label>
        <label>
          End date (UTC)
          <input
            className={field}
            type="date"
            value={range.until}
            onChange={(e) => setRange({ ...range, until: e.target.value })}
          />
        </label>
        <label>
          Group clicks by
          <select
            className={field}
            value={range.group}
            onChange={(e) => setRange({ ...range, group: e.target.value as typeof range.group })}
          >
            {clickGroups.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
      </div>
      {!!clicks.data?.length && (
        <ul className="divide-y divide-ink/15">
          {clicks.data.map((row) => (
            <li key={row.group_id ?? "unattributed"} className="flex justify-between gap-3 py-2">
              <span>
                {row.group_id
                  ? (names.find(({ id }) => id === row.group_id)?.name ?? "Archived partner")
                  : "Unattributed"}
              </span>
              <strong>{row.clicks}</strong>
            </li>
          ))}
        </ul>
      )}
      {clicks.data?.length === 0 && <p>No recorded clicks in this date range.</p>}
      {clicks.isError && (
        <p role="alert">
          Could not load click totals. Choose a valid date range of up to one year.
        </p>
      )}
      <h3 className="font-display text-lg">Verified conversion and commission reports</h3>
      <form className={group} onSubmit={submit}>
        <label>
          Advertiser program
          <select
            required
            className={field}
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          >
            <option value="">Choose program</option>
            {programs.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Report source reference
          <input
            required
            className={field}
            maxLength={300}
            value={source}
            onChange={(e) => setSource(e.target.value)}
          />
        </label>
        <p className="text-sm break-words sm:col-span-2">
          CSV columns: external_id, occurred_on (YYYY-MM-DD), currency, commission, status (pending,
          confirmed, paid, reversed).
        </p>
        <label>
          Verified CSV
          <input
            required
            className={field}
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => setFile(e.target.files?.[0])}
          />
        </label>
        <label className="flex items-center gap-2">
          <input
            required
            type="checkbox"
            checked={verified}
            onChange={(e) => setVerified(e.target.checked)}
          />
          I verified this report against the affiliate platform
        </label>
        <div>
          <Button type="submit" disabled={busy}>
            Import verified report
          </Button>
        </div>
      </form>
      {!!conversions.data?.length && (
        <ul className="divide-y divide-ink/15" aria-label="Latest imported conversions">
          {conversions.data.map((row) => (
            <li key={row.id} className="space-y-1 py-2">
              <p className="break-words">
                {row.external_id} · {row.occurred_on} · {row.currency} {row.commission} ·{" "}
                {row.status}
              </p>
              <small className="break-words">{row.source_reference}</small>
            </li>
          ))}
        </ul>
      )}
      {conversions.data?.length === 0 && <p>No verified report rows for this program.</p>}
    </section>
  );
}
