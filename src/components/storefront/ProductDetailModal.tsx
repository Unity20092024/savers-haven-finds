import { useEffect, useState } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { VoteStrip } from "@/components/storefront/VoteStrip";
import { type ProductItem } from "@/lib/deals-logic";
import { getProductGallery } from "@/lib/product-images";
import { cn } from "@/lib/utils";

interface ProductDetailModalProps {
  product: ProductItem | null;
  categoryName: string;
  userVote: "up" | "down" | null;
  isVoting: boolean;
  onClose: () => void;
  onVote: (productId: string, voteType: "up" | "down") => void;
}

export function ProductDetailModal({
  product,
  categoryName,
  userVote,
  isVoting,
  onClose,
  onVote,
}: ProductDetailModalProps) {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setActiveIndex(0);
  }, [product?.id]);

  if (!product) return null;

  const gallery = getProductGallery(product.primary_image_url, product.gallery_images);
  const activeSrc = gallery[activeIndex] ?? gallery[0] ?? "";

  const prevImage = () =>
    setActiveIndex((idx) => (idx - 1 + gallery.length) % Math.max(1, gallery.length));
  const nextImage = () => setActiveIndex((idx) => (idx + 1) % Math.max(1, gallery.length));

  return (
    <Dialog open={Boolean(product)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl gap-0 overflow-hidden border-4 border-ink bg-paper p-0 brutal-shadow-lg sm:rounded-none [&>button]:hidden">
        {/* Loud Modal Top Bar */}
        <div className="flex items-center justify-between border-b-4 border-ink bg-brand-yellow px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="bg-ink px-2.5 py-1 font-mono text-xs font-bold uppercase text-brand-yellow">
              {categoryName}
            </span>
            <span className="font-mono text-xs font-bold uppercase text-ink">
              {product.merchant_name}
            </span>
            {product.badge_text ? (
              <span className="bg-brand-pink px-2 py-0.5 font-mono text-xs font-bold uppercase text-paper brutal-border">
                {product.badge_text}
              </span>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product details"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center bg-paper text-ink brutal-border brutal-shadow-sm hover:bg-brand-pink hover:text-paper"
          >
            <X className="h-5 w-5 stroke-[3]" />
          </button>
        </div>

        <div className="grid max-h-[82vh] grid-cols-1 overflow-y-auto md:grid-cols-12">
          {/* Left Gallery Column */}
          <div className="border-b-4 border-ink bg-muted p-4 md:col-span-6 md:border-b-0 md:border-r-4">
            <div className="relative aspect-square overflow-hidden bg-paper brutal-border brutal-shadow-sm">
              <img
                src={activeSrc}
                alt={`${product.title} view ${activeIndex + 1}`}
                className="h-full w-full object-cover"
              />
              {gallery.length > 1 ? (
                <>
                  <button
                    type="button"
                    onClick={prevImage}
                    aria-label="Previous image"
                    className="absolute left-2 top-1/2 -translate-y-1/2 cursor-pointer bg-brand-yellow p-1.5 text-ink brutal-border brutal-shadow-sm hover:bg-brand-cyan"
                  >
                    <ChevronLeft className="h-5 w-5 stroke-[3]" />
                  </button>
                  <button
                    type="button"
                    onClick={nextImage}
                    aria-label="Next image"
                    className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer bg-brand-yellow p-1.5 text-ink brutal-border brutal-shadow-sm hover:bg-brand-cyan"
                  >
                    <ChevronRight className="h-5 w-5 stroke-[3]" />
                  </button>
                </>
              ) : null}
            </div>

            {gallery.length > 1 ? (
              <div className="mt-3 grid grid-cols-4 gap-2">
                {gallery.map((src, idx) => (
                  <button
                    key={`${src}-${idx}`}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    aria-label={`Show photo ${idx + 1}`}
                    className={cn(
                      "aspect-square cursor-pointer overflow-hidden brutal-border transition-transform",
                      idx === activeIndex
                        ? "ring-3 ring-brand-pink ring-offset-2 -translate-y-0.5"
                        : "opacity-75 hover:opacity-100",
                    )}
                  >
                    <img src={src} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {/* Right Details Column */}
          <div className="flex flex-col justify-between p-5 md:col-span-6">
            <div>
              <DialogTitle className="font-display text-2xl leading-tight uppercase text-ink sm:text-3xl">
                {product.title}
              </DialogTitle>

              <div className="mt-3 inline-flex items-baseline gap-3 bg-brand-lime px-3.5 py-2 brutal-border brutal-shadow-sm">
                <span className="font-mono text-3xl font-bold leading-none text-ink">
                  {product.price_display}
                </span>
                {product.original_price_display ? (
                  <span className="font-mono text-base font-bold text-ink/70 line-through">
                    {product.original_price_display}
                  </span>
                ) : null}
              </div>

              <DialogDescription className="mt-4 text-base font-semibold leading-snug text-ink">
                {product.short_description}
              </DialogDescription>

              <div className="mt-4 border-t-[3px] border-ink pt-4">
                <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Full Breakdown
                </h4>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-foreground">
                  {product.full_description}
                </p>
              </div>
            </div>

            <div className="mt-6 space-y-3 border-t-[3px] border-ink pt-4">
              <p className="font-mono text-xs font-bold uppercase tracking-wider text-ink">
                Community Rating — Vote Now
              </p>
              <VoteStrip
                thumbsUp={product.thumbs_up}
                thumbsDown={product.thumbs_down}
                userVote={userVote}
                isPending={isVoting}
                onVote={(voteType) => onVote(product.id, voteType)}
              />
              <Button asChild variant="brutalPink" size="lg" className="w-full text-base">
                <a
                  href={"/go/" + encodeURIComponent(product.slug)}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                >
                  BUY HERE ON {product.merchant_name}
                  <ArrowUpRight className="h-5 w-5 stroke-[3]" />
                </a>
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
