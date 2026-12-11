import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { publicSettings } from "@/lib/storefront-settings";
import { readDesign } from "@/lib/editorial";
import { isAnnouncementDestination } from "@/lib/marquee";
import { resolveProductImage } from "@/lib/product-images";
import { adFormats, isActiveAd, type AdPlacement as Placement } from "@/lib/homepage-editorial";

export function AdPlacement({ ad }: { ad: Placement }) {
  const target = useRef<HTMLElement>(null);
  const [available, setAvailable] = useState(0);
  const sizes = adFormats[ad.format]
    .filter((size) => ad.sizes.includes(size))
    .map((size) => size.split("x").map(Number) as [number, number]);
  useEffect(() => {
    if (!target.current) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setAvailable(entry.contentRect.width);
    });
    observer.observe(target.current);
    return () => observer.disconnect();
  }, []);
  if (
    !sizes.length ||
    !ad.image ||
    !ad.destination ||
    !ad.label ||
    !isAnnouncementDestination(ad.destination.trim())
  )
    return null;
  const [width, height] = sizes.filter(([width]) => width <= available).at(-1) ?? sizes[0]!;
  return (
    <aside
      ref={target}
      aria-label="Advertisement"
      className="grid justify-items-center gap-2 px-2 py-5"
    >
      <p className="flex w-full max-w-3xl items-center gap-3 text-xs font-semibold tracking-wide before:h-px before:flex-1 before:bg-current/25 after:h-px after:flex-1 after:bg-current/25">
        Advertisement
      </p>
      <a
        href={ad.destination}
        rel={ad.type === "internal" ? undefined : "sponsored noopener noreferrer"}
        className="relative w-full overflow-hidden bg-black/5"
        style={{ maxWidth: width, aspectRatio: `${width} / ${height}` }}
      >
        <img
          src={resolveProductImage(ad.image)}
          alt={ad.label}
          loading="lazy"
          className="absolute inset-0 size-full object-contain"
        />
      </a>
    </aside>
  );
}

export function PageAdvertising({ location }: { location: Placement["location"] }) {
  const { data } = useQuery(publicSettings);
  if (!data) return null;
  const now = new Date(data.fetchedAt).toISOString();
  const ad = readDesign(data.settings["homepage_design"])
    .ads?.filter((placement) => placement.location === location && isActiveAd(placement, now))
    .sort((first, second) => first.order - second.order)[0];
  return ad ? <AdPlacement ad={ad} /> : null;
}
