import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Bookmark } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { readRows, saveCommunityChange, useMemberId } from "@/lib/community";

export function SaveArticleButton({ articleId, slug }: { articleId: string; slug: string }) {
  const member = useMemberId();
  const cache = useQueryClient();
  const [saving, setSaving] = useState(false);
  const query = useQuery({
    queryKey: ["article-saved", member, articleId],
    enabled: !!member,
    queryFn: async () => {
      if (!member) return false;
      const rows = readRows(
        await supabase
          .from("member_saved_articles")
          .select("article_id")
          .eq("member_id", member)
          .eq("article_id", articleId)
          .limit(1),
      );
      return rows.length > 0;
    },
  });
  const classes =
    "inline-flex min-h-10 items-center gap-2 rounded bg-brand-yellow px-3 py-2 font-bold text-ink";
  if (!member)
    return (
      <Link to="/auth" search={{ next: `/articles/${slug}` }} className={classes}>
        <Bookmark size={16} aria-hidden />
        Sign in to save
      </Link>
    );
  return (
    <button
      type="button"
      className={classes}
      aria-pressed={!!query.data}
      disabled={saving || query.isPending}
      onClick={async () => {
        if (saving) return;
        setSaving(true);
        try {
          if (query.isError) {
            await query.refetch();
            return;
          }
          const rows = supabase.from("member_saved_articles");
          await saveCommunityChange(
            query.data
              ? rows.delete().eq("member_id", member).eq("article_id", articleId)
              : rows.insert({ article_id: articleId }),
            async () => {
              await Promise.all([
                query.refetch(),
                cache.invalidateQueries({ queryKey: ["member-account", member] }),
              ]);
            },
            query.data ? "Article removed." : "Article saved.",
          );
        } finally {
          setSaving(false);
        }
      }}
    >
      <Bookmark size={16} aria-hidden fill={query.data ? "currentColor" : "none"} />
      {query.data ? "Saved article" : query.isError ? "Retry saved articles" : "Save article"}
    </button>
  );
}
