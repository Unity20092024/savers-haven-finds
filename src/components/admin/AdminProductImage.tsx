import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { resolveProductImage } from "@/lib/product-images";

export function AdminProductImage({
  reference,
  alt,
  className,
}: {
  reference: string;
  alt: string;
  className?: string;
}) {
  const privatePath = reference.startsWith("storage:") ? reference.slice("storage:".length) : "";
  const { data: signedUrl } = useQuery({
    queryKey: ["admin-product-image", privatePath],
    enabled: Boolean(privatePath),
    staleTime: 4 * 60_000,
    gcTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.storage
        .from("product-images")
        .createSignedUrl(privatePath, 300);
      if (error) throw error;
      return data.signedUrl;
    },
  });

  const src = privatePath ? signedUrl : resolveProductImage(reference);
  return <img src={src} alt={alt} className={className} loading="lazy" />;
}
