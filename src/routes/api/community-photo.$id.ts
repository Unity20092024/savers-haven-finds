import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

export const Route = createFileRoute("/api/community-photo/$id")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        if (!z.uuid().safeParse(params.id).success) return new Response(null, { status: 404 });
        const { getSupabaseAdmin } = await import("@/integrations/supabase/client.server");
        const db = getSupabaseAdmin();
        const { data, error } = await db
          .from("photo_submissions")
          .select("object_path")
          .eq("id", params.id)
          .eq("status", "approved")
          .maybeSingle();
        if (error || !data) return new Response(null, { status: 404 });
        const image = await db.storage.from("community-photos").download(data.object_path);
        if (image.error || !image.data || image.data.type !== "image/jpeg")
          return new Response(null, { status: 404 });
        return new Response(image.data, {
          headers: {
            "content-type": "image/jpeg",
            "cache-control": "private, no-store",
            "x-content-type-options": "nosniff",
          },
        });
      },
    },
  },
});
