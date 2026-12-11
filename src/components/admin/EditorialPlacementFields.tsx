import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { HomeArticleSection } from "@/components/articles/HomeArticleSection";
import { AdPlacement } from "@/components/storefront/AdPlacement";
import { getPublishedArticlesFn } from "@/lib/articles.functions";
import { articleAppearance } from "@/lib/articles";
import {
  adFormats,
  adLocations,
  adTypes,
  articleLayouts,
  articleSources,
  newAdPlacement,
  newArticleSection,
  type AdPlacement as Ad,
  type HomeArticleSection as Section,
} from "@/lib/homepage-editorial";

const field = "mt-1 block w-full min-w-0 rounded border border-ink/40 bg-paper px-2 py-2";
const container = "grid gap-3 sm:grid-cols-3";

export function EditorialPlacementFields({
  sections,
  ads,
  setSections,
  setAds,
  upload,
  uploadedPreviews,
}: {
  sections?: Section[] | undefined;
  ads?: Ad[] | undefined;
  setSections: (value: Section[]) => void;
  setAds: (value: Ad[]) => void;
  upload: (file: File, onSuccess: (reference: string) => void) => Promise<void>;
  uploadedPreviews: Record<string, string>;
}) {
  const editorial = sections ?? [newArticleSection("whats-the-tea")];
  const placements = ads ?? [];
  const articles =
    useQuery({
      queryKey: ["editorial-section-preview"],
      queryFn: () => getPublishedArticlesFn({ data: { limit: 24 } }),
    }).data?.articles ?? [];
  const patchSection = (id: string, update: Partial<Section>) =>
    setSections(
      editorial.map((section) => (section.id === id ? { ...section, ...update } : section)),
    );
  const patchAd = (id: string, update: Partial<Ad>) =>
    setAds(placements.map((ad) => (ad.id === id ? { ...ad, ...update } : ad)));
  return (
    <>
      <fieldset className="min-w-0 space-y-3 border-t border-ink/30 pt-4">
        <legend className="font-display">Editorial sections</legend>
        {editorial.map((section) => {
          const preview = articles.filter(
            (article) =>
              (!section.topic || section.topic === article.topic) &&
              (section.source !== "manual" || section.featured.includes(article.id)),
          );
          if (section.source === "manual")
            preview.sort((a, b) => section.featured.indexOf(a.id) - section.featured.indexOf(b.id));
          if (section.source === "popular" || section.source === "trending")
            preview.sort((a, b) => b.view_count - a.view_count);
          return (
            <details
              className="min-w-0 space-y-4 rounded border border-ink/25 p-3"
              key={section.id}
            >
              <summary className="cursor-pointer font-bold">{section.heading}</summary>
              <div className={container}>
                <label>
                  Section heading
                  <input
                    className={field}
                    value={section.heading}
                    maxLength={80}
                    onChange={(event) => patchSection(section.id, { heading: event.target.value })}
                  />
                </label>
                <label>
                  Article layout
                  <select
                    className={field}
                    value={section.layout}
                    onChange={(event) =>
                      patchSection(section.id, { layout: event.target.value as Section["layout"] })
                    }
                  >
                    {articleLayouts.map((layout) => (
                      <option key={layout}>{layout}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Article source
                  <select
                    className={field}
                    value={section.source}
                    onChange={(event) =>
                      patchSection(section.id, { source: event.target.value as Section["source"] })
                    }
                  >
                    {articleSources.map((source) => (
                      <option key={source}>{source}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Topic filter
                  <input
                    className={field}
                    value={section.topic}
                    maxLength={60}
                    onChange={(event) => patchSection(section.id, { topic: event.target.value })}
                  />
                </label>
                <label>
                  Item limit
                  <input
                    className={field}
                    type="number"
                    min={1}
                    max={12}
                    value={section.limit}
                    onChange={(event) =>
                      patchSection(section.id, { limit: Number(event.target.value) })
                    }
                  />
                </label>
                <label>
                  Homepage order
                  <input
                    className={field}
                    type="number"
                    min={0}
                    max={100}
                    value={section.order}
                    onChange={(event) =>
                      patchSection(section.id, { order: Number(event.target.value) })
                    }
                  />
                </label>
                <label>
                  View All destination
                  <input
                    className={field}
                    value={section.seeAll}
                    maxLength={900}
                    onChange={(event) => patchSection(section.id, { seeAll: event.target.value })}
                  />
                </label>
                {(["headingColor", "background", "foreground"] as const).map((key) => (
                  <label key={key}>
                    {
                      {
                        headingColor: "Heading color",
                        background: "Background",
                        foreground: "Text color",
                      }[key]
                    }
                    <input
                      className={field}
                      type="color"
                      value={section[key]}
                      onChange={(event) => patchSection(section.id, { [key]: event.target.value })}
                    />
                  </label>
                ))}
                {(["visible", "badges", "stickers"] as const).map((key) => (
                  <label key={key} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={section[key]}
                      onChange={(event) =>
                        patchSection(section.id, { [key]: event.target.checked })
                      }
                    />
                    {
                      {
                        visible: "Visible on homepage",
                        badges: "Show topic badges",
                        stickers: "Show article stickers",
                      }[key]
                    }
                  </label>
                ))}
              </div>
              {section.source === "manual" && (
                <label className="block">
                  Featured articles
                  <select
                    multiple
                    className={field}
                    value={section.featured}
                    onChange={(event) =>
                      patchSection(section.id, {
                        featured: Array.from(event.target.selectedOptions, ({ value }) => value),
                      })
                    }
                  >
                    {articles.map((article) => (
                      <option key={article.id} value={article.id}>
                        {article.title}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {preview.length ? (
                <HomeArticleSection
                  section={section}
                  articles={preview.slice(0, section.limit).map((article) => ({
                    ...article,
                    appearance: articleAppearance.safeParse(article.appearance).data ?? {},
                  }))}
                />
              ) : (
                <p className="text-sm">
                  Publish or select matching articles to preview this section.
                </p>
              )}
              <Button
                type="button"
                variant="outline"
                onClick={() => setSections(editorial.filter(({ id }) => id !== section.id))}
              >
                Remove editorial section
              </Button>
            </details>
          );
        })}
        <Button
          type="button"
          disabled={editorial.length >= 12}
          variant="outline"
          onClick={() => setSections([...editorial, newArticleSection(crypto.randomUUID())])}
        >
          Add editorial section
        </Button>
      </fieldset>

      <fieldset className="min-w-0 space-y-3 border-t border-ink/30 pt-4">
        <legend className="font-display">Advertising placements</legend>
        {placements.map((ad) => (
          <details className="min-w-0 space-y-4 rounded border border-ink/25 p-3" key={ad.id}>
            <summary className="cursor-pointer font-bold">{ad.label || "New placement"}</summary>
            <div className={container}>
              <label>
                Banner description
                <input
                  className={field}
                  value={ad.label}
                  maxLength={100}
                  onChange={(event) => patchAd(ad.id, { label: event.target.value })}
                />
              </label>
              <label>
                Provider
                <select
                  className={field}
                  value={ad.type}
                  onChange={(event) => patchAd(ad.id, { type: event.target.value as Ad["type"] })}
                >
                  {adTypes.map((type) => (
                    <option key={type}>{type}</option>
                  ))}
                </select>
              </label>
              <label>
                Location
                <select
                  className={field}
                  value={ad.location}
                  onChange={(event) =>
                    patchAd(ad.id, { location: event.target.value as Ad["location"] })
                  }
                >
                  {adLocations.map((location) => (
                    <option key={location}>{location}</option>
                  ))}
                </select>
              </label>
              <label>
                Format
                <select
                  className={field}
                  value={ad.format}
                  onChange={(event) => {
                    const format = event.target.value as Ad["format"];
                    patchAd(ad.id, { format, sizes: [...adFormats[format]] });
                  }}
                >
                  <option value="banner">Horizontal banner</option>
                  <option value="rectangle">Square or rectangle</option>
                </select>
              </label>
              <label>
                Responsive sizes
                <select
                  className={field}
                  multiple
                  value={ad.sizes}
                  onChange={(event) =>
                    patchAd(ad.id, {
                      sizes: Array.from(
                        event.target.selectedOptions,
                        ({ value }) => value as Ad["sizes"][number],
                      ),
                    })
                  }
                >
                  {adFormats[ad.format].map((size) => (
                    <option key={size}>{size}</option>
                  ))}
                </select>
              </label>
              <label>
                Homepage order
                <input
                  className={field}
                  type="number"
                  min={0}
                  max={100}
                  value={ad.order}
                  onChange={(event) => patchAd(ad.id, { order: Number(event.target.value) })}
                />
              </label>
              <label>
                Banner image
                <input
                  className={field}
                  value={ad.image}
                  onChange={(event) => patchAd(ad.id, { image: event.target.value })}
                />
              </label>
              <label>
                Upload promotional banner
                <input
                  className={field}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void upload(file, (image) => patchAd(ad.id, { image }));
                  }}
                />
              </label>
              <label>
                Destination
                <input
                  className={field}
                  value={ad.destination}
                  onChange={(event) => patchAd(ad.id, { destination: event.target.value })}
                />
              </label>
              {(["startsAt", "endsAt"] as const).map((key) => (
                <label key={key}>
                  {key === "startsAt" ? "Start (UTC)" : "End (UTC)"}
                  <input
                    className={field}
                    type="datetime-local"
                    value={ad[key].slice(0, 16)}
                    onChange={(event) =>
                      patchAd(ad.id, {
                        [key]: event.target.value
                          ? new Date(event.target.value + "Z").toISOString()
                          : "",
                      })
                    }
                  />
                </label>
              ))}
              {ad.type === "adsense" && (
                <>
                  <label>
                    AdSense publisher ID
                    <input
                      className={field}
                      value={ad.publisher}
                      onChange={(event) => patchAd(ad.id, { publisher: event.target.value })}
                    />
                  </label>
                  <label>
                    Ad unit ID
                    <input
                      className={field}
                      value={ad.adUnit}
                      onChange={(event) => patchAd(ad.id, { adUnit: event.target.value })}
                    />
                  </label>
                </>
              )}
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={ad.enabled}
                  onChange={(event) => patchAd(ad.id, { enabled: event.target.checked })}
                />{" "}
                Enable placement
              </label>
            </div>
            {ad.type !== "adsense" && (
              <AdPlacement ad={{ ...ad, image: uploadedPreviews[ad.image] ?? ad.image }} />
            )}
            <Button
              type="button"
              variant="outline"
              onClick={() => setAds(placements.filter(({ id }) => id !== ad.id))}
            >
              Remove placement
            </Button>
          </details>
        ))}
        <Button
          type="button"
          disabled={placements.length >= 20}
          variant="outline"
          onClick={() => setAds([...placements, newAdPlacement(crypto.randomUUID())])}
        >
          Add advertising placement
        </Button>
      </fieldset>
    </>
  );
}
