import { ManagementFilters } from "@/components/admin/ManagementFilters";
import { ManagementPagination } from "@/components/admin/ManagementPagination";
import { initialAdminPage } from "@/lib/admin-pagination";
import { AdminNavigation } from "@/components/admin/AdminNavigation";
import { AffiliatePartnersPanel } from "@/components/admin/AffiliatePartnersPanel";
import { AffiliateOffersPanel } from "@/components/admin/AffiliateOffersPanel";
import { useMemo, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowUpRight,
  ExternalLink,
  Layers,
  LogOut,
  Package,
  Pencil,
  Plus,
  ShieldAlert,
  ThumbsDown,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ProductFormModal } from "@/components/admin/ProductFormModal";
import { HomepageDesignPanel } from "@/components/admin/HomepageDesignPanel";
import { RetailerPanel } from "@/components/admin/RetailerPanel";
import { MarqueePanel } from "@/components/admin/MarqueePanel";
import { CategoryPanel } from "@/components/admin/CategoryPanel";
import {
  deleteCategoryFn,
  deleteProductFn,
  getAdminDashboardData,
  getAdminCategoriesPage,
  upsertCategoryFn,
  upsertProductFn,
} from "@/lib/deals.functions";
import { type CategoryInput, type ProductInput, type ProductItem } from "@/lib/deals-logic";
import { AdminProductImage } from "@/components/admin/AdminProductImage";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/admin")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { tab?: "affiliate" | "design" | "settings" | "products" } =>
    search["tab"] === "affiliate" ||
    search["tab"] === "design" ||
    search["tab"] === "settings" ||
    search["tab"] === "products"
      ? { tab: search["tab"] }
      : {},

  head: () => ({
    meta: [
      { title: "Admin Dashboard — SAVERS HAVEN" },
      { name: "robots", content: "noindex, nofollow" },
      { name: "description", content: "Upload and manage Savers Haven affiliate products." },
      { property: "og:title", content: "Admin Dashboard — SAVERS HAVEN" },
      { property: "og:description", content: "Manage Savers Haven affiliate catalog." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminDashboard,
});

function AdminDashboard() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const fetchDashboard = useServerFn(getAdminDashboardData);
  const saveProduct = useServerFn(upsertProductFn);
  const removeProduct = useServerFn(deleteProductFn);
  const saveCategory = useServerFn(upsertCategoryFn);
  const removeCategory = useServerFn(deleteCategoryFn);

  const { user } = Route.useRouteContext();
  const [productPage, setProductPage] = useState(initialAdminPage);
  const { data, isLoading, error, isFetching, isPlaceholderData } = useQuery({
    queryKey: ["admin-dashboard", user.id, productPage],
    queryFn: () => fetchDashboard({ data: productPage }),
    placeholderData: keepPreviousData,
  });

  const { tab } = Route.useSearch();
  const [activeTab, setActiveTab] = useState<
    "products" | "categories" | "site-settings" | "homepage" | "retailers"
  >(
    tab === "affiliate"
      ? "retailers"
      : tab === "design"
        ? "homepage"
        : tab === "settings"
          ? "site-settings"
          : "products",
  );
  const [categoryPage, setCategoryPage] = useState(initialAdminPage);
  const categoryResults = useQuery({
    queryKey: ["admin-dashboard", user.id, "categories", categoryPage],
    enabled: data?.isAdmin === true && activeTab === "categories",
    queryFn: () => getAdminCategoriesPage({ data: categoryPage }),
    placeholderData: keepPreviousData,
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const categoryNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of data?.categories ?? []) map.set(c.id, c.name);
    return map;
  }, [data?.categories]);

  async function handleSignOut() {
    await supabase.auth.signOut();
    void navigate({ to: "/" });
  }

  async function handleSaveProduct(input: ProductInput) {
    setIsSaving(true);
    try {
      const saved = await saveProduct({ data: input });
      await queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      await queryClient.invalidateQueries({ queryKey: ["storefront-catalog"] });
      toast.success(input.id ? "Product updated!" : "Product published!");
      if (input.id) {
        setModalOpen(false);
        setEditingProduct(null);
      } else {
        setEditingProduct(saved);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save product.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDeleteProduct(product: ProductItem) {
    if (!window.confirm(`Delete "${product.title}"?`)) return;
    try {
      await removeProduct({ data: { id: product.id } });
      await queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      await queryClient.invalidateQueries({ queryKey: ["storefront-catalog"] });
      toast.success("Product deleted.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete product.");
    }
  }

  async function handleSaveCategory(input: CategoryInput) {
    setIsSaving(true);
    try {
      await saveCategory({ data: input });
      await queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      await queryClient.invalidateQueries({ queryKey: ["storefront-catalog"] });
      toast.success(input.id ? "Category updated!" : "Category added!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save category.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDeleteCategory(id: string) {
    if (!window.confirm("Delete this category and all products inside it?")) return;
    try {
      await removeCategory({ data: { id } });
      await queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      await queryClient.invalidateQueries({ queryKey: ["storefront-catalog"] });
      toast.success("Category deleted.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete category.");
    }
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="bg-brand-yellow px-6 py-4 font-display text-xl uppercase brutal-border-thick brutal-shadow">
          Loading Admin Panel...
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="max-w-md space-y-4 bg-paper p-6 brutal-border-thick brutal-shadow-lg">
          <h1 className="font-display text-2xl uppercase">Could not load admin panel</h1>
          <p className="text-sm font-medium text-muted-foreground">
            {error instanceof Error ? error.message : "Please sign in again."}
          </p>
          <Button type="button" variant="brutalYellow" onClick={handleSignOut}>
            Sign Out
          </Button>
        </div>
      </div>
    );
  }

  if (!data.isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-brand-pink p-6 brutal-dots">
        <div className="max-w-lg space-y-4 bg-paper p-6 brutal-border-thick brutal-shadow-lg">
          <div className="inline-flex items-center gap-2 bg-ink px-3 py-1 font-mono text-xs font-bold uppercase text-brand-yellow">
            <ShieldAlert className="h-4 w-4" />
            Admin Access Required
          </div>
          <h1 className="font-display text-3xl uppercase">Not Authorized</h1>
          <p className="text-sm font-semibold leading-relaxed">
            Signed in as <span className="font-mono underline">{data.email || "unknown"}</span>.
            Only the verified Savers Haven admin account can upload or edit deals.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button asChild variant="brutalYellow">
              <Link to="/">Back to Storefront</Link>
            </Button>
            <Button type="button" variant="outline" onClick={handleSignOut}>
              <LogOut className="h-4 w-4" />
              Sign Out
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b-4 border-ink bg-ink text-paper">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="bg-brand-yellow px-3 py-1 font-display text-[clamp(.95rem,4.5vw,1.25rem)] uppercase text-ink brutal-border">
              SAVERS HAVEN // ADMIN
            </span>
            <span className="hidden font-mono text-xs text-brand-lime sm:inline">{data.email}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="brutalCyan" size="sm">
              <Link to="/">
                View Storefront
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button
              type="button"
              variant="brutalYellow"
              size="sm"
              onClick={() => {
                setEditingProduct(null);
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4 stroke-[3]" />
              Add Product
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={handleSignOut}>
              <LogOut className="h-4 w-4" />
              Sign Out
            </Button>
          </div>
        </div>
      </header>

      <main className="admin-dashboard mx-auto w-full min-w-0 max-w-[1440px] space-y-6 px-3 py-8 sm:px-6">
        <AdminNavigation
          current={
            activeTab === "retailers"
              ? "Affiliate Management"
              : activeTab === "homepage"
                ? "Appearance & Design"
                : activeTab === "site-settings"
                  ? "Site Settings"
                  : tab === "products"
                    ? "Products"
                    : "Dashboard"
          }
        />
        {!tab && activeTab === "products" && (
          <section
            aria-label="Current product page overview"
            className="grid grid-cols-2 gap-3 sm:grid-cols-4"
          >
            {[
              [
                "Published on this page",
                data.products.filter((product) => product.is_published).length,
              ],
              [
                "Views on this page",
                data.products.reduce((sum, product) => sum + product.view_count, 0),
              ],
              [
                "Clicks on this page",
                data.products.reduce((sum, product) => sum + product.click_count, 0),
              ],
              [
                "Votes on this page",
                data.products.reduce(
                  (sum, product) => sum + product.thumbs_up + product.thumbs_down,
                  0,
                ),
              ],
            ].map(([label, count]) => (
              <div key={label} className="border-2 border-ink bg-brand-yellow p-3">
                <strong className="block font-display text-2xl">{count}</strong>
                <span className="text-sm font-bold">{label}</span>
              </div>
            ))}
          </section>
        )}
        {/* Tab Strip + Summary */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <nav
            aria-label="Admin tools"
            className="grid w-full min-w-0 grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:flex sm:w-auto sm:flex-wrap"
          >
            <Button
              type="button"
              className="min-h-11 min-w-0 justify-start whitespace-normal text-left sm:justify-center"
              variant={activeTab === "products" ? "brutalYellow" : "outline"}
              onClick={() => setActiveTab("products")}
            >
              <Package className="h-4 w-4" />
              Products ({data.productTotal})
            </Button>
            <Button
              type="button"
              className="min-h-11 min-w-0 justify-start whitespace-normal text-left sm:justify-center"
              variant={activeTab === "categories" ? "brutalPink" : "outline"}
              onClick={() => setActiveTab("categories")}
            >
              <Layers className="h-4 w-4" />
              Categories ({data.categories.length})
            </Button>
            <Button
              type="button"
              className="min-h-11 min-w-0 justify-start whitespace-normal text-left sm:justify-center"
              variant={activeTab === "site-settings" ? "brutalCyan" : "outline"}
              onClick={() => setActiveTab("site-settings")}
            >
              Site Settings
            </Button>
            <Button
              type="button"
              className="min-h-11 min-w-0 justify-start whitespace-normal text-left sm:justify-center"
              variant={activeTab === "homepage" ? "brutalPink" : "outline"}
              onClick={() => setActiveTab("homepage")}
            >
              Homepage Design
            </Button>
            <Button
              type="button"
              className="min-h-11 min-w-0 justify-start whitespace-normal text-left sm:justify-center"
              variant={activeTab === "retailers" ? "brutalCyan" : "outline"}
              onClick={() => setActiveTab("retailers")}
            >
              Affiliate Management
            </Button>
          </nav>
          <p className="font-mono text-xs font-bold uppercase text-muted-foreground">
            Manage the storefront catalog and design
          </p>
        </div>

        {["products", "homepage", "retailers"].includes(activeTab) && (
          <section className="space-y-2" aria-label="Find catalog products">
            <ManagementFilters
              label="Search product title"
              value={productPage}
              onChange={setProductPage}
            />
            {isFetching && <p role="status">Loading catalog results…</p>}
            {data.productTotal === 0 && !isFetching && <p>No products match this search.</p>}
            {!isPlaceholderData && (
              <ManagementPagination
                page={productPage.page}
                size={productPage.size}
                total={data.productTotal}
                onPage={(page) => setProductPage({ ...productPage, page })}
              />
            )}
          </section>
        )}
        {activeTab === "retailers" ? (
          <>
            <AffiliatePartnersPanel retailers={data.retailers} products={data.products} />
            <RetailerPanel retailers={data.retailers} />
            <AffiliateOffersPanel retailers={data.retailers} products={data.products} />
          </>
        ) : activeTab === "homepage" ? (
          <HomepageDesignPanel
            initial={data.design}
            sections={data.homepageSections}
            products={data.products}
            categories={data.categories}
          />
        ) : activeTab === "site-settings" ? (
          <MarqueePanel initial={data.marquee} />
        ) : activeTab === "categories" ? (
          <section className="space-y-3">
            <ManagementFilters
              label="Search category name"
              value={categoryPage}
              onChange={setCategoryPage}
            />
            {categoryResults.isFetching && <p role="status">Loading categories…</p>}
            {categoryResults.isError && <p role="alert">{categoryResults.error.message}</p>}
            {categoryResults.data && (
              <>
                {!categoryResults.isPlaceholderData && (
                  <ManagementPagination
                    page={categoryPage.page}
                    size={categoryPage.size}
                    total={categoryResults.data.total}
                    onPage={(page) => setCategoryPage({ ...categoryPage, page })}
                  />
                )}
                <CategoryPanel
                  categories={categoryResults.data.categories}
                  sortStart={data.categories.length + 1}
                  isSaving={isSaving}
                  onSave={handleSaveCategory}
                  onDelete={handleDeleteCategory}
                />
              </>
            )}
          </section>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {data.products.map((product) => (
              <div
                key={product.id}
                className="flex flex-col gap-3 bg-paper p-3 min-[375px]:flex-row sm:p-4 brutal-border brutal-shadow-sm"
              >
                <AdminProductImage
                  reference={product.primary_image_url}
                  alt={product.title}
                  className="h-24 w-24 shrink-0 object-cover brutal-border"
                />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="bg-brand-cyan px-2 py-0.5 font-mono text-[10px] font-bold uppercase brutal-border">
                      {categoryNameMap.get(product.category_id) ?? "Category"}
                    </span>
                    <span
                      className={
                        product.is_published
                          ? "bg-brand-lime px-2 py-0.5 font-mono text-[10px] font-bold uppercase border border-ink"
                          : "bg-muted px-2 py-0.5 font-mono text-[10px] font-bold uppercase border border-ink"
                      }
                    >
                      {product.is_published ? "LIVE" : "DRAFT"}
                    </span>
                    <span className="font-mono text-xs font-bold text-ink">
                      {product.price_display}
                    </span>
                  </div>

                  <h3 className="truncate font-display text-base uppercase">{product.title}</h3>
                  <p className="line-clamp-2 text-xs font-medium text-muted-foreground">
                    {product.short_description}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold">
                      <span className="inline-flex items-center gap-1">
                        <ThumbsUp className="h-3.5 w-3.5" />
                        {product.thumbs_up}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <ThumbsDown className="h-3.5 w-3.5" />
                        {product.thumbs_down}
                      </span>
                      <span>{product.view_count} views</span>
                      <span>{product.click_count} clicks</span>
                      <a
                        href={product.affiliate_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 underline hover:text-brand-pink"
                      >
                        Link
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>

                    <div className="flex gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditingProduct(product);
                          setModalOpen(true);
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        onClick={() => void handleDeleteProduct(product)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <ProductFormModal
        open={modalOpen}
        product={editingProduct}
        initialAppearance={
          editingProduct ? data.design.productAppearance?.[editingProduct.id] : undefined
        }
        categories={data.categories}
        retailers={data.retailers}
        isSaving={isSaving}
        onClose={() => {
          setModalOpen(false);
          setEditingProduct(null);
        }}
        onSave={handleSaveProduct}
      />
    </div>
  );
}
