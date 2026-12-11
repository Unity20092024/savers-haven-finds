import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { ManagementPagination } from "./ManagementPagination";
import { SocialMetadataFields } from "./SocialMetadataFields";
import { getSeoContent, listSeoContent, saveSeoContent } from "@/lib/seo-studio.functions";
import { seoKinds, seoPublicPath, seoSlug, type SeoListSearch } from "@/lib/seo-studio";
import { socialMetadataSchema, type SocialMetadata } from "@/lib/social-metadata";

const kindLabel = {
  product: "Products",
  article: "Articles",
  poll: "Polls",
  quiz: "Quizzes",
  discussion: "Discussions",
  challenge: "Challenges",
} as const;
const control = "block min-h-11 w-full min-w-0 rounded border border-ink/40 bg-white px-2";
const panel = "min-w-0 space-y-4 border-2 border-ink bg-paper p-3 sm:p-5";

type StudioSearch = SeoListSearch & { edit?: string | undefined; preview?: boolean | undefined };
type Navigate = (changes: Partial<StudioSearch>) => void;

export function SeoStudio({
  actor,
  search,
  navigate,
}: {
  actor: string;
  search: StudioSearch;
  navigate: Navigate;
}) {
  return search.edit ? (
    <RecordEditor
      key={search.kind + search.edit}
      actor={actor}
      search={{ ...search, edit: search.edit }}
      navigate={navigate}
    />
  ) : (
    <Catalog key={JSON.stringify(search)} actor={actor} search={search} navigate={navigate} />
  );
}

function Catalog({
  actor,
  search,
  navigate,
}: {
  actor: string;
  search: StudioSearch;
  navigate: Navigate;
}) {
  const [query, setQuery] = useState(search.q);
  const [topic, setTopic] = useState(search.category);
  const result = useQuery({
    queryKey: ["seo-catalog", actor, search],
    queryFn: () => listSeoContent({ data: search }),
    retry: false,
  });
  const change: Navigate = (changes) => navigate({ page: 1, ...changes });
  const catalog = result.data?.available ? result.data : null;
  return (
    <section className={panel}>
      <h2 className="font-display text-2xl">SEO content catalog</h2>
      <nav aria-label="SEO content types" className="flex flex-wrap gap-2">
        {seoKinds.map((kind) => (
          <Button
            key={kind}
            type="button"
            aria-pressed={search.kind === kind}
            variant={search.kind === kind ? "brutalYellow" : "outline"}
            onClick={() => change({ kind, category: "", status: "" })}
          >
            {kindLabel[kind]}
          </Button>
        ))}
      </nav>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          change({ q: query, ...(search.kind === "article" ? { category: topic } : {}) });
        }}
      >
        <div className="grid min-w-0 items-end gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
          <label className="min-w-0 text-sm font-semibold">
            Search title, slug, keyword or ID
            <input
              className={control}
              type="search"
              value={query}
              maxLength={120}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <Button type="submit">Search</Button>
        </div>
        <div className="grid gap-2 min-[390px]:grid-cols-2 lg:grid-cols-5">
          <label className="min-w-0 text-sm font-semibold">
            Publication
            <select
              className={control}
              value={search.status}
              onChange={(event) =>
                change({ status: event.target.value as SeoListSearch["status"] })
              }
            >
              <option value="">Any status</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              {search.kind === "article" && <option value="scheduled">Scheduled</option>}
            </select>
          </label>
          <label className="min-w-0 text-sm font-semibold">
            SEO completeness
            <select
              className={control}
              value={search.quality}
              onChange={(event) =>
                change({ quality: event.target.value as SeoListSearch["quality"] })
              }
            >
              <option value="">All levels</option>
              <option value="complete">Complete</option>
              <option value="partial">Partial</option>
              <option value="missing">Missing</option>
            </select>
          </label>
          {search.kind === "product" && (
            <label className="min-w-0 text-sm font-semibold">
              Category
              <select
                className={control}
                value={search.category}
                onChange={(event) => change({ category: event.target.value })}
              >
                <option value="">All categories</option>
                {catalog?.categories.map((item) => (
                  <option value={item.id} key={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {search.kind === "article" && (
            <label className="min-w-0 text-sm font-semibold">
              Topic
              <input
                className={control}
                value={topic}
                placeholder="Any topic"
                maxLength={60}
                onChange={(event) => setTopic(event.target.value)}
              />
            </label>
          )}
          <label className="min-w-0 text-sm font-semibold">
            Sort
            <select
              className={control}
              value={search.sort}
              onChange={(event) => change({ sort: event.target.value as SeoListSearch["sort"] })}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="title">Title A–Z</option>
            </select>
          </label>
          <label className="min-w-0 text-sm font-semibold">
            Records per page
            <select
              className={control}
              value={search.size}
              onChange={(event) =>
                change({ size: Number(event.target.value) as SeoListSearch["size"] })
              }
            >
              {[10, 25, 50].map((size) => (
                <option key={size}>{size}</option>
              ))}
            </select>
          </label>
        </div>
      </form>
      {result.isPending && <p role="status">Loading SEO records…</p>}
      {result.isError && (
        <div role="alert" className="space-y-2">
          <p>{result.error.message}</p>
          <Button type="button" onClick={() => void result.refetch()}>
            Try again
          </Button>
        </div>
      )}
      {result.data?.available === false && (
        <p role="alert">This environment needs the SEO Studio database migration.</p>
      )}
      {catalog && (
        <>
          <div className="grid grid-cols-3 gap-1 text-center text-xs sm:gap-3 sm:text-sm">
            {(
              [
                ["Complete", catalog.complete],
                ["Partial", catalog.partial],
                ["Missing", catalog.missing],
              ] as const
            ).map(([label, count]) => (
              <div key={label} className="border border-ink/40 p-1 sm:p-2">
                <strong className="block text-xl">{count}</strong>
                {label}
              </div>
            ))}
          </div>
          <p className="text-sm">
            Complete means a custom SEO title, meta description and shared social image are set.
          </p>
          {catalog.rows.length === 0 && <p>No records match these filters.</p>}
          <ul className="divide-y divide-ink/25">
            {catalog.rows.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div className="min-w-0 flex-1 basis-28">
                  <p className="wrap-anywhere font-bold">{row.title}</p>
                  <p className="wrap-anywhere text-sm">
                    {row.slug}
                    {row.category ? " · " + row.category : ""}
                  </p>
                  <p className="text-xs capitalize">
                    {row.status} · {row.quality}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    aria-label={`Edit SEO for ${row.title}`}
                    onClick={() => navigate({ edit: row.id, preview: undefined })}
                  >
                    Edit SEO
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    aria-label={`Preview ${row.title}`}
                    onClick={() => navigate({ edit: row.id, preview: true })}
                  >
                    Preview
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          <ManagementPagination
            page={search.page}
            size={search.size}
            total={catalog.total}
            onPage={(page) => navigate({ page })}
          />
        </>
      )}
    </section>
  );
}

function RecordEditor({
  actor,
  search,
  navigate,
}: {
  actor: string;
  search: StudioSearch & { edit: string };
  navigate: Navigate;
}) {
  const queryKey = ["seo-record", actor, search.kind, search.edit];
  const record = useQuery({
    queryKey,
    queryFn: () => getSeoContent({ data: { kind: search.kind, id: search.edit } }),
    retry: false,
    staleTime: 60_000,
  });
  return (
    <section className={panel}>
      <Button
        type="button"
        variant="outline"
        onClick={() => navigate({ edit: undefined, preview: undefined })}
      >
        Back to SEO results
      </Button>
      {record.isPending && <p role="status">Loading selected record…</p>}
      {record.isError && <p role="alert">{record.error.message}</p>}
      {record.data === null && <p role="alert">This record no longer exists.</p>}
      {record.data && (
        <MetadataForm
          actor={actor}
          queryKey={queryKey}
          search={search}
          record={record.data}
          navigate={navigate}
        />
      )}
    </section>
  );
}

function MetadataForm({
  actor,
  queryKey,
  search,
  record,
  navigate,
}: {
  actor: string;
  queryKey: string[];
  search: StudioSearch & { edit: string };
  record: NonNullable<Awaited<ReturnType<typeof getSeoContent>>>;
  navigate: Navigate;
}) {
  const client = useQueryClient();
  const [slug, setSlug] = useState(record.slug);
  const [social, setSocial] = useState<SocialMetadata>(record.social);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const save = useMutation({
    mutationFn: async (data: { slug: string; social: SocialMetadata }) => {
      await saveSeoContent({
        data: { kind: search.kind, id: search.edit, revision: record.revision, ...data },
      });
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["seo-catalog", actor] });
      // The refreshed model updates the optimistic edit token.
      await client.invalidateQueries({ queryKey });
      setNotice("Metadata saved.");
    },
    onError: (failure) => setError(failure.message),
  });
  function validate(event?: FormEvent) {
    event?.preventDefault();
    setNotice("");
    setError("");
    const path = seoSlug.safeParse(slug);
    const fields = socialMetadataSchema.safeParse(JSON.parse(JSON.stringify(social)));
    if (!path.success || (!path.data && ["article", "product"].includes(search.kind))) {
      setError("Enter a URL slug using lowercase letters, numbers and hyphens.");
    } else if (!fields.success) {
      setError(
        fields.error.issues.map((issue) => issue.path.join(".") + " · " + issue.message).join(" "),
      );
    } else if (event) save.mutate({ slug: path.data, social: fields.data });
    else setNotice("Metadata is valid. Review the live preview before saving.");
  }
  return (
    <>
      <header className="space-y-1">
        <h2 className="wrap-anywhere font-display text-2xl">
          {search.preview ? "SEO preview" : "Edit SEO"} · {record.title}
        </h2>
        {record.published && (
          <a
            href={seoPublicPath(search.kind, search.edit, record.slug)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center font-bold underline"
          >
            Open published page
          </a>
        )}
        {search.preview && <p>Approximate appearance using the current editor fields.</p>}
      </header>
      {search.preview ? (
        <>
          <SocialMetadataFields
            value={social}
            onChange={() => {}}
            title={search.kind === "product" ? "Would You Buy This? " + record.title : record.title}
            searchTitle={record.title + " — Savers Haven"}
            description={record.description}
            image={record.image}
            allowArticleUploads
            previewOnly
          />
          <Button type="button" variant="outline" onClick={() => navigate({ preview: undefined })}>
            Edit SEO
          </Button>
        </>
      ) : (
        <form className="space-y-4" onSubmit={validate}>
          <label className="block text-sm font-semibold">
            URL slug
            <input
              className={control}
              readOnly={record.locked}
              value={slug}
              maxLength={140}
              placeholder={record.locked ? search.edit : "Optional for community activities"}
              onChange={(event) => setSlug(event.target.value)}
            />
            {record.locked && <span>Published URLs are permanent.</span>}
          </label>
          <SocialMetadataFields
            value={social}
            onChange={(value) => setSocial(value ?? {})}
            title={search.kind === "product" ? "Would You Buy This? " + record.title : record.title}
            searchTitle={record.title + " — Savers Haven"}
            description={record.description}
            image={record.image}
            allowArticleUploads
            selectMedia
          />
          {error && <p role="alert">{error}</p>}
          {notice && <p role="status">{notice}</p>}
          {save.isPending && <p role="status">Saving metadata…</p>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="brutalYellow" disabled={save.isPending}>
              Save metadata
            </Button>
            <Button type="button" variant="outline" onClick={() => validate()}>
              Validate fields
            </Button>
            <Button type="button" variant="outline" onClick={() => navigate({ preview: true })}>
              Open preview
            </Button>
          </div>
        </form>
      )}
    </>
  );
}
