import { useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function ProductGallery({
  title,
  images,
  decorations,
}: {
  title: string;
  images: string[];
  decorations?: ReactNode;
}) {
  const [index, setIndex] = useState(0);
  if (!images.length) return null;
  function move(delta: number) {
    setIndex((current) => (current + delta + images.length) % images.length);
  }
  return (
    <div>
      <div className="photo-sticker-anchor aspect-square bg-paper brutal-border brutal-shadow-sm">
        <img
          src={images[index]}
          alt={`${title} view ${index + 1}`}
          width={816}
          height={816}
          className="h-full w-full object-contain"
        />
        {decorations}
        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => move(-1)}
              aria-label="Previous image"
              className="absolute left-2 top-1/2 grid size-10 -translate-y-1/2 place-items-center bg-brand-yellow brutal-border hover:bg-brand-cyan"
            >
              <ChevronLeft aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => move(1)}
              aria-label="Next image"
              className="absolute right-2 top-1/2 grid size-10 -translate-y-1/2 place-items-center bg-brand-yellow brutal-border hover:bg-brand-cyan"
            >
              <ChevronRight aria-hidden />
            </button>
          </>
        )}
      </div>
      {images.length > 1 && (
        <div className="mt-3 grid grid-cols-4 gap-2">
          {images.map((src, position) => (
            <button
              key={`${src}-${position}`}
              type="button"
              onClick={() => setIndex(position)}
              aria-label={`Show photo ${position + 1}`}
              aria-pressed={index === position}
              className={cn(
                "aspect-square overflow-hidden brutal-border",
                index === position && "ring-3 ring-brand-pink ring-offset-2",
              )}
            >
              <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
