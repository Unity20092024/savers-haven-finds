import { ProductCommunity } from "./ProductCommunity";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { resolveProductImage } from "@/lib/product-images";
import type { ProductItem } from "@/lib/deals-logic";

export function ProductCommentDialog({
  product,
  onClose,
  onCountChange,
}: {
  product: ProductItem;
  onClose: () => void;
  onCountChange: (total: number) => void;
}) {
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-[85dvh] max-w-[calc(100%-2rem)] gap-3 overflow-y-auto bg-paper sm:max-w-xl">
        <div className="flex min-w-0 items-center gap-3 pr-5">
          <img
            src={resolveProductImage(product.primary_image_url)}
            width={64}
            height={64}
            alt=""
            className="size-14 shrink-0 rounded-lg object-cover"
          />
          <div className="min-w-0">
            <DialogTitle className="font-display">Product discussion</DialogTitle>
            <DialogDescription className="wrap-anywhere">{product.title}</DialogDescription>
          </div>
        </div>
        <ProductCommunity
          productId={product.id}
          discussionOnly
          onCountChange={onCountChange}
          returnTo={`/deals/${product.slug}#discussion`}
        />
      </DialogContent>
    </Dialog>
  );
}
