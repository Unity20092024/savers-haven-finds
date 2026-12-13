import { optimizeCatalogImage } from "@/lib/community-photo-image";
import { ProductAppearanceFields } from "./ProductAppearanceFields";
import { SocialMetadataFields } from "./SocialMetadataFields";
import { ProductImageDecorations } from "@/components/storefront/ProductImageDecorations";
import { saveProductAppearanceFn } from "@/lib/deals.functions";
import { resolveProductImage } from "@/lib/product-images";
import type { CardAppearance } from "@/lib/card-appearance";
import { RecordEngagementPanel } from "./RecordEngagementPanel";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { affiliatePartnersQuery } from "@/lib/affiliate-partners-query";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { ImagePlus, Plus, Star, Trash2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import {
  isValidImageRef,
  productInputSchema,
  type CategoryItem,
  type ProductInput,
  type ProductItem,
  type RetailerItem,
} from "@/lib/deals-logic";
import { AdminProductImage } from "@/components/admin/AdminProductImage";

interface ProductFormModalProps {
  open: boolean;
  product: ProductItem | null;
  categories: CategoryItem[];
  retailers: RetailerItem[];
  isSaving: boolean;
  initialAppearance?: CardAppearance | undefined;
  onClose: () => void;
  onSave: (input: ProductInput) => Promise<void>;
}

function dateInput(value: string | null | undefined) {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export function ProductFormModal({
  open,
  product,
  categories,
  retailers,
  isSaving,
  initialAppearance,
  onClose,
  onSave,
}: ProductFormModalProps) {
  const queryClient = useQueryClient();
  const [appearance, setAppearance] = useState<CardAppearance>({});
  const [savingAppearance, setSavingAppearance] = useState(false);
  const [categoryId, setCategoryId] = useState("");
  const [title, setTitle] = useState("");
  const [priceDisplay, setPriceDisplay] = useState("");
  const [originalPriceDisplay, setOriginalPriceDisplay] = useState("");
  const [badgeText, setBadgeText] = useState("");
  const [merchantName, setMerchantName] = useState("");
  const [affiliateUrl, setAffiliateUrl] = useState("");
  const [shortDescription, setShortDescription] = useState("");
  const [fullDescription, setFullDescription] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [isPublished, setIsPublished] = useState(true);
  const [retailerId, setRetailerId] = useState("");
  const [programId, setProgramId] = useState("");
  const [networkFilter, setNetworkFilter] = useState<string | null>(null);
  const partners = useQuery({ ...affiliatePartnersQuery(retailerId), enabled: open }).data;
  const activeNetwork =
    networkFilter ?? partners?.programs.find((item) => item.id === programId)?.network_id ?? "";

  const [flags, setFlags] = useState({
    is_featured: false,
    is_trending: false,
    is_editors_pick: false,
  });
  const [starts, setStarts] = useState("");
  const [ends, setEnds] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [urlInput, setUrlInput] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (open) setAppearance(initialAppearance ?? {});
  }, [open, initialAppearance, product?.id]);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    setUrlInput("");
    setRetailerId(product?.retailer_id ?? "");
    setProgramId(product?.affiliate_program_id ?? "");
    setNetworkFilter(null);
    setFlags({
      is_featured: product?.is_featured ?? false,
      is_trending: product?.is_trending ?? false,
      is_editors_pick: product?.is_editors_pick ?? false,
    });
    setStarts(dateInput(product?.promo_starts_at));
    setEnds(dateInput(product?.promo_ends_at));
    if (product) {
      setCategoryId(product.category_id);
      setTitle(product.title);
      setPriceDisplay(product.price_display);
      setOriginalPriceDisplay(product.original_price_display ?? "");
      setBadgeText(product.badge_text ?? "");
      setMerchantName(product.merchant_name);
      setAffiliateUrl(product.affiliate_url);
      setShortDescription(product.short_description);
      setFullDescription(product.full_description);
      setSortOrder(String(product.sort_order));
      setIsPublished(product.is_published);
      const combined = Array.from(
        new Set([product.primary_image_url, ...(product.gallery_images ?? [])].filter(Boolean)),
      );
      setImages(combined);
    } else {
      setCategoryId(categories[0]?.id ?? "");
      setTitle("");
      setPriceDisplay("");
      setOriginalPriceDisplay("");
      setBadgeText("");
      setMerchantName("");
      setAffiliateUrl("");
      setShortDescription("");
      setFullDescription("");
      setSortOrder("0");
      setIsPublished(true);
      setImages([]);
    }
  }, [open, product, categories]);

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setIsUploading(true);
    setFormError(null);
    try {
      const uploadedRefs: string[] = [];
      for (const file of files) {
        if (
          !["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"].includes(file.type)
        ) {
          toast.error(`${file.name} is not a supported image file.`);
          continue;
        }
        const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
        const path = `products/${crypto.randomUUID()}.${ext || "jpg"}`;
        const { error } = await supabase.storage
          .from("product-images")
          .upload(path, await optimizeCatalogImage(file), {
            contentType: file.type,
            upsert: false,
          });
        if (error) {
          throw new Error(`Upload failed for ${file.name}: ${error.message}`);
        }
        uploadedRefs.push(`storage:${path}`);
      }
      if (uploadedRefs.length > 0) {
        setImages((prev) => Array.from(new Set([...prev, ...uploadedRefs])).slice(0, 8));
        toast.success(`Uploaded ${uploadedRefs.length} image(s)`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Image upload failed";
      setFormError(msg);
      toast.error(msg);
    } finally {
      setIsUploading(false);
      e.target.value = "";
    }
  }

  function handleAddImageUrl() {
    const cleaned = urlInput.trim();
    if (!isValidImageRef(cleaned)) {
      setFormError("Enter a valid https:// image URL.");
      return;
    }
    setImages((prev) => Array.from(new Set([...prev, cleaned])).slice(0, 8));
    setUrlInput("");
    setFormError(null);
  }

  function setPrimaryImage(index: number) {
    setImages((prev) => {
      const target = prev[index];
      if (!target) return prev;
      return [target, ...prev.filter((_, i) => i !== index)];
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const primary = images[0] ?? "";
    const parsedOrder = Number.parseInt(sortOrder, 10);

    const candidate = {
      ...(product ? { id: product.id } : {}),
      retailer_id: retailerId || null,
      ...(partners?.available ? { affiliate_program_id: programId || null } : {}),
      ...flags,
      promo_starts_at: starts ? new Date(starts).toISOString() : null,
      promo_ends_at: ends ? new Date(ends).toISOString() : null,
      category_id: categoryId,
      title,
      short_description: shortDescription,
      full_description: fullDescription,
      price_display: priceDisplay,
      original_price_display: originalPriceDisplay.trim() || null,
      badge_text: badgeText.trim() || null,
      merchant_name: merchantName,
      affiliate_url: affiliateUrl,
      primary_image_url: primary,
      gallery_images: images,
      sort_order: Number.isFinite(parsedOrder) ? parsedOrder : 0,
      is_published: isPublished,
    };

    const parsed = productInputSchema.safeParse(candidate);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message ?? "Please check all fields.";
      setFormError(firstIssue);
      return;
    }

    await onSave(parsed.data);
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-3xl gap-0 overflow-hidden border-4 border-ink bg-paper p-0 brutal-shadow-lg sm:rounded-none [&>button]:hidden">
        <div className="flex items-center justify-between border-b-4 border-ink bg-brand-cyan px-5 py-3.5">
          <DialogTitle className="font-display text-xl uppercase text-ink">
            {product ? "Edit Product Deal" : "Upload New Product Deal"}
          </DialogTitle>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product form"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center bg-paper text-ink brutal-border hover:bg-brand-pink hover:text-paper"
          >
            <X className="h-5 w-5 stroke-[3]" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="max-h-[82vh] space-y-4 overflow-y-auto p-5">
          <details>
            <summary className="cursor-pointer py-2 font-bold">Engagement Settings</summary>
            <RecordEngagementPanel key={product?.id ?? "new"} kind="product" id={product?.id} />
          </details>
          <details className="space-y-3 border-2 border-ink p-3">
            <summary className="cursor-pointer py-2 font-bold">Product Appearance and SEO</summary>
            {product ? (
              <>
                <ProductAppearanceFields value={appearance} onChange={setAppearance} />
                {!!images[0] && (
                  <div className="photo-sticker-anchor max-w-56">
                    <AdminProductImage
                      reference={images[0]}
                      alt="Product appearance preview"
                      className="block aspect-square w-full object-cover"
                    />
                    <ProductImageDecorations
                      appearance={appearance}
                      topic={categories.find((entry) => entry.id === categoryId)?.name}
                    />
                  </div>
                )}
                <SocialMetadataFields
                  value={appearance.social}
                  title={title}
                  description={shortDescription}
                  image={resolveProductImage(images[0] ?? "")}
                  onChange={(social) => setAppearance((old) => ({ ...old, social }))}
                />
                <Button
                  type="button"
                  variant="brutalYellow"
                  disabled={savingAppearance}
                  onClick={async () => {
                    setSavingAppearance(true);
                    try {
                      await saveProductAppearanceFn({ data: { id: product.id, appearance } });
                      await queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
                      await queryClient.invalidateQueries({ queryKey: ["public-site-settings"] });
                      toast.success("Product appearance saved.");
                    } catch (error) {
                      toast.error(
                        error instanceof Error ? error.message : "Could not save appearance.",
                      );
                    } finally {
                      setSavingAppearance(false);
                    }
                  }}
                >
                  Save product appearance
                </Button>
              </>
            ) : (
              <p className="text-sm">
                Save the product to enable appearance and metadata controls.
              </p>
            )}
          </details>
          {formError ? (
            <div className="bg-brand-pink p-3 font-mono text-xs font-bold text-paper brutal-border">
              {formError}
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              Retailer
              <select
                className="block w-full bg-paper p-2 brutal-border"
                value={retailerId}
                onChange={(e) => {
                  setRetailerId(e.target.value);
                  setProgramId("");
                  const selected = retailers.find((retailer) => retailer.id === e.target.value);
                  if (selected) setMerchantName(selected.name);
                }}
              >
                <option value="">No retailer association</option>
                {retailers
                  .filter((retailer) => retailer.is_active || retailer.id === retailerId)
                  .map((retailer) => (
                    <option value={retailer.id} key={retailer.id}>
                      {retailer.name}
                    </option>
                  ))}
              </select>
            </label>
            {partners?.available && (
              <>
                <label>
                  Affiliate Network
                  <select
                    className="block w-full bg-paper p-2 brutal-border"
                    value={activeNetwork}
                    onChange={(event) => {
                      setNetworkFilter(event.target.value);
                      setProgramId("");
                    }}
                  >
                    <option value="">Direct or unassigned</option>
                    {partners.networkOptions
                      .filter((item) => item.is_active || item.id === activeNetwork)
                      .map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  Advertiser program
                  <select
                    className="block w-full bg-paper p-2 brutal-border"
                    value={programId}
                    disabled={!retailerId}
                    onChange={(event) => setProgramId(event.target.value)}
                  >
                    <option value="">No program association</option>
                    {partners.programs
                      .filter(
                        (item) =>
                          item.retailer_id === retailerId &&
                          (item.network_id || "") === activeNetwork &&
                          (item.is_active || item.id === programId),
                      )
                      .map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name} ({item.approval})
                        </option>
                      ))}
                  </select>
                </label>
                <p className="text-sm sm:col-span-2">
                  Choose a program to attribute clicks to its network.
                </p>
              </>
            )}
            <a
              href="/admin?tab=affiliate"
              target="_blank"
              rel="noopener"
              className="text-sm font-bold underline sm:col-span-2"
            >
              Add a retailer or affiliate partner in a new tab
            </a>
            <div className="flex flex-wrap gap-3 sm:col-span-2">
              {(
                [
                  ["is_featured", "Featured"],
                  ["is_trending", "Trending"],
                  ["is_editors_pick", "Editor's pick"],
                ] as const
              ).map(([key, label]) => (
                <label key={key}>
                  <input
                    type="checkbox"
                    checked={flags[key]}
                    onChange={(e) => setFlags({ ...flags, [key]: e.target.checked })}
                  />{" "}
                  {label}
                </label>
              ))}
            </div>
            <label>
              Promotion starts
              <input
                type="datetime-local"
                className="block w-full bg-paper p-2 brutal-border"
                value={starts}
                onChange={(e) => setStarts(e.target.value)}
              />
            </label>
            <label>
              Promotion ends
              <input
                type="datetime-local"
                className="block w-full bg-paper p-2 brutal-border"
                value={ends}
                onChange={(e) => setEnds(e.target.value)}
              />
            </label>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="prod-title" className="font-mono text-xs font-bold uppercase">
                Product Title *
              </Label>
              <Input
                id="prod-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. KeyPulse 65% Mechanical Board"
                className="brutal-border bg-paper"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-cat" className="font-mono text-xs font-bold uppercase">
                Category *
              </Label>
              <select
                id="prod-cat"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="flex h-10 w-full bg-paper px-3 text-sm font-bold text-ink brutal-border"
                required
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-merchant" className="font-mono text-xs font-bold uppercase">
                Retailer display name *
              </Label>
              <Input
                id="prod-merchant"
                value={merchantName}
                onChange={(e) => setMerchantName(e.target.value)}
                placeholder="Retailer name"
                className="brutal-border bg-paper"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-price" className="font-mono text-xs font-bold uppercase">
                Sale Price *
              </Label>
              <Input
                id="prod-price"
                value={priceDisplay}
                onChange={(e) => setPriceDisplay(e.target.value)}
                placeholder="$49"
                className="brutal-border bg-paper font-mono"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-orig" className="font-mono text-xs font-bold uppercase">
                Original Price (Optional)
              </Label>
              <Input
                id="prod-orig"
                value={originalPriceDisplay}
                onChange={(e) => setOriginalPriceDisplay(e.target.value)}
                placeholder="$99"
                className="brutal-border bg-paper font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-badge" className="font-mono text-xs font-bold uppercase">
                Deal Badge (Optional)
              </Label>
              <Input
                id="prod-badge"
                value={badgeText}
                onChange={(e) => setBadgeText(e.target.value)}
                placeholder="50% OFF"
                className="brutal-border bg-paper font-mono uppercase"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-order" className="font-mono text-xs font-bold uppercase">
                Display Order
              </Label>
              <Input
                id="prod-order"
                type="number"
                min={0}
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="brutal-border bg-paper font-mono"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="prod-url" className="font-mono text-xs font-bold uppercase">
                Affiliate Link *
              </Label>
              <Input
                id="prod-url"
                type="url"
                value={affiliateUrl}
                onChange={(e) => setAffiliateUrl(e.target.value)}
                placeholder="https://www.amazon.com/dp/..."
                className="brutal-border bg-paper font-mono text-xs"
                required
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="prod-short" className="font-mono text-xs font-bold uppercase">
                Card Description (Short) *
              </Label>
              <Textarea
                id="prod-short"
                rows={2}
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                placeholder="One punchy sentence shown on the 4-column card..."
                className="brutal-border bg-paper"
                required
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="prod-full" className="font-mono text-xs font-bold uppercase">
                Popout Details (Full Description) *
              </Label>
              <Textarea
                id="prod-full"
                rows={4}
                value={fullDescription}
                onChange={(e) => setFullDescription(e.target.value)}
                placeholder="Specs, why this deal stands out, and what is in the box..."
                className="brutal-border bg-paper"
                required
              />
            </div>
          </div>

          {/* Image Upload + URL Gallery */}
          <div className="space-y-3 bg-muted p-4 brutal-border">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold uppercase">
                <ImagePlus className="h-4 w-4" />
                Product Images (1st image is main card photo, up to 8)
              </span>
              <label className="inline-flex cursor-pointer items-center gap-1.5 bg-brand-yellow px-3 py-1.5 font-mono text-xs font-bold uppercase text-ink brutal-border brutal-shadow-sm hover:bg-brand-lime">
                <Upload className="h-3.5 w-3.5" />
                {isUploading ? "Uploading..." : "Upload Photos"}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={isUploading}
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex gap-2">
              <Input
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="Or paste an https:// image URL..."
                className="brutal-border bg-paper font-mono text-xs"
              />
              <Button type="button" variant="outline" onClick={handleAddImageUrl}>
                <Plus className="h-4 w-4" />
                Add URL
              </Button>
            </div>

            {images.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {images.map((ref, idx) => (
                  <div key={`${ref}-${idx}`} className="bg-paper p-1.5 brutal-border">
                    <div className="relative aspect-square overflow-hidden border-2 border-ink">
                      <AdminProductImage
                        reference={ref}
                        alt={`Product upload ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                      {idx === 0 ? (
                        <span className="absolute left-1 top-1 bg-brand-lime px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-ink border border-ink">
                          MAIN
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-1.5 flex items-center justify-between gap-1">
                      {idx > 0 ? (
                        <button
                          type="button"
                          onClick={() => setPrimaryImage(idx)}
                          className="inline-flex cursor-pointer items-center gap-1 font-mono text-[10px] font-bold uppercase hover:underline"
                        >
                          <Star className="h-3 w-3" />
                          Main
                        </button>
                      ) : (
                        <span className="font-mono text-[10px] font-bold uppercase text-muted-foreground">
                          Cover
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label="Remove image"
                        className="cursor-pointer p-1 text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="font-mono text-xs text-muted-foreground">
                No images added yet. Upload files or paste a direct image URL.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t-[3px] border-ink pt-4">
            <label className="inline-flex cursor-pointer items-center gap-2 font-mono text-xs font-bold uppercase">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="h-4 w-4 accent-ink"
              />
              Published live on storefront
            </label>

            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" variant="brutalYellow" disabled={isSaving || isUploading}>
                {isSaving ? "Saving..." : product ? "Save Changes" : "Publish Deal"}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
