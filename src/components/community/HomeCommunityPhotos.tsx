import { useQuery } from "@tanstack/react-query";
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
  if (!data?.photos.length) return null;
  return (
    <section
      aria-label="Show Yo Stuff"
      className={`space-y-4 rounded-xl p-4 sm:p-6 ${{ yellow: "bg-brand-yellow", pink: "bg-brand-pink", cyan: "bg-brand-cyan" }[color]}`}
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-display text-3xl uppercase sm:text-5xl">Show Yo Stuff</h2>
        <Link
          to="/show-yo-stuff"
          search={{ photo: undefined, post: true }}
          className="rounded-md bg-paper px-3 py-2 font-bold underline"
        >
          Post your find
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {data.photos.map((photo) => (
          <CommunityPhotoCard key={photo.id} photo={photo} />
        ))}
      </div>
      <Link
        to="/show-yo-stuff"
        search={{ photo: undefined, post: undefined }}
        className="inline-block font-bold underline"
      >
        Browse community photos
      </Link>
    </section>
  );
}
