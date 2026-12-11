import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Heart } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { readRows, saveCommunityChange, useMemberId } from "@/lib/community";
import type { ProductItem } from "@/lib/deals-logic";

const buttonClass = "grid size-9 place-items-center rounded-full hover:bg-brand-pink";

export function FavoriteButton({ product }: { product: ProductItem }) {
  const memberId = useMemberId();
  const [saving, setSaving] = useState(false);
  const saved = useQuery({
    queryKey: ["card-favorite", memberId, product.id],
    enabled: !!memberId,
    queryFn: async () => {
      if (!memberId) return null;
      const items = readRows(
        await supabase
          .from("member_saved_products")
          .select("id")
          .eq("member_id", memberId)
          .eq("product_id", product.id)
          .is("collection_id", null)
          .limit(1),
      );
      return items[0]?.id ?? null;
    },
  });
  if (!memberId)
    return (
      <Link to="/auth" className={buttonClass} aria-label={`Sign in to save ${product.title}`}>
        <Heart size={16} aria-hidden />
      </Link>
    );
  return (
    <button
      type="button"
      disabled={saving || saved.isPending}
      className={buttonClass}
      aria-pressed={!!saved.data}
      aria-label={`Favorite ${product.title}`}
      onClick={async () => {
        if (saving) return;
        setSaving(true);
        try {
          if (saved.isError) {
            await saved.refetch();
            return;
          }
          const rows = supabase.from("member_saved_products");
          await saveCommunityChange(
            saved.data
              ? rows.delete().eq("id", saved.data)
              : rows.insert({ product_id: product.id, collection_id: null }),
            () => saved.refetch(),
            saved.data ? "Removed from favorites." : "Saved to favorites.",
          );
        } finally {
          setSaving(false);
        }
      }}
    >
      <Heart size={16} fill={saved.data ? "currentColor" : "none"} aria-hidden />
    </button>
  );
}
