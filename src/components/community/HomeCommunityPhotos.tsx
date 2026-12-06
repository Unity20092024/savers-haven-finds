import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Camera, Sparkles } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { CommunityPhotoCard } from "./CommunityPhotoCard";
import { getCommunityPhotos } from "@/lib/community-photos.functions";

export function HomeCommunityPhotos({
  limit,
  color,
}: {
  limit: number;
  color: "yellow" | "pink" | "cyan";
}) {
  const { data } = useQuery({
    queryKey: ["community-photo-home", limit],
    queryFn: () => getCommunityPhotos({ data: { limit } }),
  });
  return (
    <section
      aria-label="Show Yo Stuff"
      className={`community-cover space-y-6 border-[3px] border-ink p-4 sm:p-6 ${{ yellow: "bg-brand-yellow", pink: "bg-brand-pink", cyan: "bg-brand-cyan" }[color]}`}
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:gap-6">
        <div className="min-w-0">
          <h2 className="font-display text-[clamp(1.65rem,7vw,5.7rem)] leading-[.9] tracking-[-.065em] uppercase">
            Show Yo Stuff
          </h2>
        </div>
        <div className="community-cover-art" aria-hidden="true">
          <div className="community-cover-frame">
            <span>
              <Sparkles />
            </span>
          </div>
          <div className="community-cover-frame">
            <span>
              <Camera />
            </span>
          </div>
        </div>
        <div className="col-span-full flex flex-wrap items-center gap-x-4 gap-y-2">
          <Link
            to="/show-yo-stuff"
            search={{ photo: undefined, post: true }}
            className="inline-flex min-h-11 items-center gap-2 bg-brand-yellow px-3 py-2 font-display uppercase brutal-border brutal-shadow-sm"
          >
            Post your find <ArrowUpRight size={18} aria-hidden />
          </Link>
          <Link
            to="/show-yo-stuff"
            search={{ photo: undefined, post: undefined }}
            className="inline-flex min-h-11 items-center gap-1.5 font-bold underline underline-offset-4"
          >
            Browse community photos <ArrowUpRight size={16} aria-hidden />
          </Link>
        </div>
      </div>
      {!!data?.photos.length && (
        <div className="grid grid-cols-2 gap-3 border-t-2 border-ink pt-4 md:grid-cols-4">
          {data.photos.map((photo) => (
            <CommunityPhotoCard key={photo.id} photo={photo} />
          ))}
        </div>
      )}
    </section>
  );
}
