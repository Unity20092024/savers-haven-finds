import { SharingActions } from "@/components/storefront/SharingActions";
import { searchCopy, socialCopy, socialHead } from "@/lib/social-metadata";
import { resolveProductImage } from "@/lib/product-images";
import { useEffect, useState } from "react";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowUpRight } from "lucide-react";
import { toast } from "sonner";
import { ProductCommunity } from "@/components/community/ProductCommunity";
import { DiscoveryCard, StorefrontPage } from "@/components/storefront/Discovery";
import { PriceHistory } from "@/components/storefront/PriceHistory";
import { ProductImageDecorations } from "@/components/storefront/ProductImageDecorations";
import { ProductGallery } from "@/components/storefront/ProductGallery";
import { VoteStrip } from "@/components/storefront/VoteStrip";
import {
  castVoteFn,
  getProductBySlugFn,
  getVoterVotesFn,
  recordProductViewFn,
} from "@/lib/deals.functions";
import { getOutboundAffiliateHref } from "@/lib/deals-logic";
import { productBuyLabel } from "@/lib/editorial";
import { getProductGallery } from "@/lib/product-images";
import { getOrCreateVoterKey } from "@/lib/voter-key";

export const Route = createFileRoute("/deals/$slug")({
  loader: async ({ params }) => {
    if (!/^[a-z0-9-]{1,160}$/.test(params.slug)) throw notFound();
    const deal = await getProductBySlugFn({ data: { slug: params.slug } });
    if (!deal) throw notFound();
    return deal;
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const { product, origin, design } = loaderData;
    const overrides = design.productAppearance?.[product.id]?.social;
    const image = resolveProductImage(product.primary_image_url);
    const social = socialCopy(
      `Would You Buy This? ${product.title}`,
      product.short_description,
      image,
      overrides,
    );
    const head = socialHead({
      origin,
      path: `/deals/${product.slug}`,
      type: "product",
      ...social,
      imageAlt: product.title,
      settings: overrides,
      size:
        !overrides?.image && product.primary_image_url.startsWith("asset:")
          ? { width: 816, height: 816 }
          : undefined,
    });
    const search = searchCopy(
      `${product.title} — Savers Haven`,
      product.short_description,
      overrides,
    );
    return {
      ...head,
      meta: [
        { title: search.title },
        { name: "description", content: search.description },
        ...head.meta,
      ],
    };
  },
  component: Deal,
});

function Deal() {
  const { product } = Route.useLoaderData();
  return <DealContent key={product.id} />;
}

function DealContent() {
  const { product, category, relatedProducts, priceHistory, design, origin, offers } =
    Route.useLoaderData();
  const [vote, setVote] = useState({
    preference: null as "up" | "down" | null,
    up: product.thumbs_up,
    down: product.thumbs_down,
  });
  const [pending, setPending] = useState(false);
  const castVote = useServerFn(castVoteFn);
  const fetchVotes = useServerFn(getVoterVotesFn);
  const recordView = useServerFn(recordProductViewFn);

  useEffect(() => {
    const voterKey = getOrCreateVoterKey();
    if (!voterKey) return;
    let active = true;
    void fetchVotes({ data: { voterKey } })
      .then((votes) => {
        if (active) setVote((current) => ({ ...current, preference: votes[product.id] ?? null }));
      })
      .catch(() => {});
    void recordView({
      data: {
        productId: product.id,
        voterKey,
        sourceTag: "product-page",
        referrer: document.referrer.slice(0, 500),
      },
    }).catch(() => {});
    return () => {
      active = false;
    };
  }, [fetchVotes, product.id, recordView]);

  async function submitVote(voteType: "up" | "down") {
    const voterKey = getOrCreateVoterKey();
    if (!voterKey || pending) {
      if (!voterKey) toast.error("Enable browser storage to save a vote.");
      return;
    }
    setPending(true);
    try {
      const result = await castVote({ data: { productId: product.id, voterKey, voteType } });
      setVote({ preference: result.userVote, up: result.thumbsUp, down: result.thumbsDown });
    } catch {
      toast.error("Could not save your vote. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <StorefrontPage title={product.title} productTitle>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="relative self-start">
          <ProductGallery
            title={product.title}
            images={getProductGallery(product.primary_image_url, product.gallery_images)}
            decorations={
              <ProductImageDecorations
                topic={category?.name}
                appearance={{
                  ...design.categoryAppearance?.[product.category_id],
                  ...design.productAppearance?.[product.id],
                }}
              />
            }
          />
        </div>
        <div className="space-y-4 bg-paper p-4 sm:p-6">
          {category && (
            <Link
              to="/categories/$slug"
              params={{ slug: category.slug }}
              className="inline-flex bg-brand-cyan px-2 py-1 font-bold underline brutal-border"
            >
              {category.name}
            </Link>
          )}
          <p className="inline-flex bg-brand-lime px-3 py-1 font-display text-2xl brutal-border">
            {product.price_display}
          </p>
          <p className="font-bold">{product.short_description}</p>
          <p className="whitespace-pre-line">{product.full_description}</p>
          <p className="text-sm">We may earn a commission if you buy through these links.</p>
          <a
            href={getOutboundAffiliateHref(product.slug, "product-page")}
            target="_blank"
            rel="noopener noreferrer sponsored"
            className="inline-flex min-h-12 items-center gap-2 bg-brand-yellow px-5 py-2 font-display uppercase brutal-border brutal-shadow-sm"
          >
            {productBuyLabel(design, product.id)}
            <ArrowUpRight aria-hidden size={18} />
          </a>
          {!!offers.length && (
            <section
              aria-label="Other retailer offers"
              className="space-y-1 rounded border border-ink/25 p-3"
            >
              <h2 className="font-bold">Other retailers</h2>
              {offers.map((offer) => (
                <a
                  key={offer.id}
                  className="flex min-h-11 items-center justify-between gap-2 text-sm font-bold underline"
                  href={`${getOutboundAffiliateHref(product.slug, "product-offers")}&offer=${offer.id}`}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                >
                  <span>{offer.retailer}</span>
                  {offer.price && <span>{offer.price}</span>}
                </a>
              ))}
            </section>
          )}
          <div className="max-w-52">
            <VoteStrip
              thumbsUp={vote.up}
              thumbsDown={vote.down}
              userVote={vote.preference}
              isPending={pending}
              onVote={(type) => void submitVote(type)}
              compact
            />
          </div>
          <SharingActions
            url={new URL(`/deals/${product.slug}`, origin).href}
            title={product.title}
          />
        </div>
      </div>
      <PriceHistory entries={priceHistory} />
      <div id="discussion" className="scroll-mt-32">
        <ProductCommunity productId={product.id} returnTo={`/deals/${product.slug}#discussion`} />
      </div>
      {relatedProducts.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-2xl uppercase">Related Finds</h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {relatedProducts.map((item) => (
              <DiscoveryCard
                key={item.id}
                product={item}
                headingLevel={3}
                topic={category?.name}
                buyLabel={productBuyLabel(design, item.id)}
                appearance={{
                  ...design.categoryAppearance?.[item.category_id],
                  ...design.productAppearance?.[item.id],
                }}
              />
            ))}
          </div>
        </section>
      )}
    </StorefrontPage>
  );
}
