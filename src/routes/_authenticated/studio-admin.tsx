import { SeoStudio } from "@/components/admin/SeoStudio";
import { seoListSearch } from "@/lib/seo-studio";
import { StudioImageUpload } from "@/components/admin/StudioImageUpload";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowUpRight,
  BookOpen,
  CircleHelp,
  Files,
  GalleryHorizontal,
  Gift,
  Heart,
  Layers,
  ListOrdered,
  MessageSquare,
  Vote,
} from "lucide-react";
import { z } from "zod";
import { AdminNavigation } from "@/components/admin/AdminNavigation";
import { StorefrontPage } from "@/components/storefront/Discovery";
import { articleFormatLabels, type articleFormats } from "@/lib/articles";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/studio-admin")({
  validateSearch: seoListSearch.extend({
    edit: z.uuid().optional().catch(undefined),
    preview: z.boolean().optional().catch(undefined),
    area: z.enum(["viral", "seo", "media"]).catch("viral").default("viral"),
  }),
  head: () => ({
    meta: [
      { title: "Savers Haven Admin Studio" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: StudioAdmin,
});
const editorial = [
  ["article", "Publish a native editorial story.", BookOpen],
  ["listicle", "Build a numbered or unnumbered list.", ListOrdered],
  ["flip-cards", "Create tap-to-reveal cards.", Layers],
  ["before-after", "Compare two images with a slider.", GalleryHorizontal],
  ["convo", "Tell a story in conversational messages.", MessageSquare],
  ["gift-guide", "Curate a shoppable gift collection.", Gift],
  ["product-roundup", "Round up real catalog finds.", Files],
  ["personality-quiz", "Create a quiz with weighted, shareable outcomes.", CircleHelp],
] as const satisfies ReadonlyArray<
  readonly [(typeof articleFormats)[number], string, typeof Files]
>;

function StudioAdmin() {
  const { user } = Route.useRouteContext();
  const search = Route.useSearch();
  const { area } = search;
  const navigate = Route.useNavigate();
  const role = useQuery({
    queryKey: ["studio-role", user.id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("has_role", { _user_id: user.id, _role: "admin" });
      if (error) throw error;
      return data === true;
    },
  });
  const title = { viral: "Viral Content Studio", seo: "SEO & Social", media: "Media Library" }[
    area
  ];
  return (
    <StorefrontPage title={title}>
      {role.isPending && <p role="status">Checking administrator access…</p>}
      {role.isError && <p role="alert">Access verification failed.</p>}
      {role.data === false && <p role="alert">Administrator access required.</p>}
      {role.data && (
        <>
          <AdminNavigation current={title} />
          {area === "viral" ? (
            <ViralLauncher />
          ) : area === "seo" ? (
            <SeoStudio
              actor={user.id}
              search={search}
              navigate={(changes) => void navigate({ search: { ...search, ...changes } })}
            />
          ) : (
            <MediaLibrary actor={user.id} />
          )}
        </>
      )}
    </StorefrontPage>
  );
}
function ViralLauncher() {
  const tools = [
    ...editorial.map(([format, description, Icon]) => ({
      title: articleFormatLabels[format],
      description,
      Icon,
      href: `/articles-admin?format=${format}`,
    })),
    {
      title: "Poll",
      description: "Start a poll using the existing voting engine.",
      Icon: Vote,
      href: "/community-admin?kind=poll",
    },
    {
      title: "This VS That",
      description: "Create an image or text matchup with a real community vote.",
      Icon: Layers,
      href: "/community-admin?kind=versus",
    },
    {
      title: "This OR That",
      description: "Offer two image choices with an OR layout.",
      Icon: Layers,
      href: "/community-admin?kind=either-or",
    },
    {
      title: "Love It or Hate It",
      description: "Ask members to cast one of two reactions.",
      Icon: Heart,
      href: "/community-admin?kind=love-hate",
    },
    {
      title: "Trivia Quiz",
      description: "Build a scored quiz with multiple questions and explanations.",
      Icon: CircleHelp,
      href: "/community-admin?kind=trivia",
    },
  ];
  const colors = [
    "bg-brand-yellow",
    "bg-brand-cyan",
    "bg-brand-pink",
    "bg-brand-lime",
    "bg-brand-orange",
  ];
  return (
    <ul className="grid gap-3 min-[390px]:grid-cols-2 lg:grid-cols-3">
      {tools.map(({ title, description, Icon, href }, index) => (
        <li
          key={title}
          className={`min-w-0 space-y-3 p-4 brutal-border brutal-shadow-sm ${colors[index % colors.length]}`}
        >
          <Icon aria-hidden size={30} />
          <h2 className="wrap-anywhere font-display text-lg">{title}</h2>
          <p className="text-sm">{description}</p>
          <a
            href={href}
            className="inline-flex min-h-11 items-center gap-1 bg-ink px-3 text-sm font-bold text-paper"
            aria-label={`Create ${title}`}
          >
            Create {title} <ArrowUpRight size={15} aria-hidden />
          </a>
        </li>
      ))}
    </ul>
  );
}
function MediaLibrary({ actor }: { actor: string }) {
  const [folder, setFolder] = useState("products");
  const [filter, setFilter] = useState("");
  const [notice, setNotice] = useState("");
  const media = useQuery({
    queryKey: ["studio-media", actor, folder],
    queryFn: async () => {
      const bucket = supabase.storage.from("product-images");
      const { data, error } = await bucket.list(folder, {
        limit: 100,
        sortBy: { column: "name", order: "asc" },
      });
      if (error) throw error;
      const files = data.filter(
        (entry) => entry.id !== null && /\.(jpg|jpeg|png|webp|gif|avif)$/i.test(entry.name),
      );
      const signed = files.length
        ? await bucket.createSignedUrls(
            files.map((entry) => `${folder}/${entry.name}`),
            600,
          )
        : null;
      if (signed?.error) throw signed.error;
      return files.map((file, index) => ({
        name: file.name,
        path: `${folder}/${file.name}`,
        preview: signed?.data?.[index]?.signedUrl,
      }));
    },
  });
  return (
    <section className="space-y-3 border-2 border-ink bg-paper p-4">
      <div className="flex flex-wrap gap-3">
        <label>
          Image folder{" "}
          <select
            className="min-h-11 border-2 border-ink"
            value={folder}
            onChange={(e) => setFolder(e.target.value)}
          >
            <option value="products">Products</option>
            <option value="products/editorial">Homepage artwork</option>
            <option value="products/article-media">Article media</option>
          </select>
        </label>
        <label>
          Filter by file name{" "}
          <input
            className="min-h-11 max-w-full border-2 border-ink px-2"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </label>
      </div>
      <p className="text-sm">
        Copy a reference for an existing product image field. Previews expire and stay private to
        your administrator session.
      </p>
      <StudioImageUpload
        label="Upload reusable article image"
        onUpload={() => {
          if (folder === "products/article-media") void media.refetch();
          else setFolder("products/article-media");
        }}
      />
      {notice && <p role="status">{notice}</p>}
      {media.isPending && <p role="status">Loading images…</p>}
      {media.isError && <p role="alert">Image storage could not be loaded.</p>}
      {media.data?.length === 0 && <p>No images in this folder.</p>}
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {media.data
          ?.filter((entry) => entry.name.toLowerCase().includes(filter.toLowerCase()))
          .map((entry) => (
            <li className="min-w-0 space-y-2 border border-ink p-2" key={entry.path}>
              {entry.preview && (
                <img
                  src={entry.preview}
                  alt=""
                  loading="lazy"
                  className="aspect-square w-full object-cover"
                />
              )}
              <p className="wrap-anywhere text-sm">{entry.name}</p>
              <button
                type="button"
                className="min-h-11 text-sm font-bold underline"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(`storage:${entry.path}`);
                    setNotice("Image reference copied.");
                  } catch {
                    setNotice("Clipboard unavailable.");
                  }
                }}
              >
                Copy reference
              </button>
            </li>
          ))}
      </ul>
    </section>
  );
}
