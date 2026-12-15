import type { ComponentPropsWithoutRef } from "react";
import { resolveProductImage } from "@/lib/product-images";

const catalogPhotos = import.meta.glob<string>("../../assets/editorial-products/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

export function EditorialProductPhoto({
  reference,
  sizes,
  ...props
}: Omit<ComponentPropsWithoutRef<"img">, "src" | "srcSet"> & { reference: string }) {
  const name = reference.startsWith("asset:") ? reference.slice(6) : "";
  const small = catalogPhotos[`../../assets/editorial-products/${name}-320.webp`];
  const large = catalogPhotos[`../../assets/editorial-products/${name}-640.webp`];
  return (
    <img
      {...props}
      src={resolveProductImage(reference)}
      srcSet={small && large ? `${small} 320w, ${large} 640w` : undefined}
      sizes={small && large ? sizes : undefined}
    />
  );
}
