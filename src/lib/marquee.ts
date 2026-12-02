import { z } from "zod";

export const marqueeColors = ["ink", "paper", "yellow", "pink", "cyan", "lime", "orange"] as const;
export const announcementKinds = [
  "Promotion",
  "Featured category",
  "New article",
  "Trending product",
  "Seasonal deal",
  "Community update",
] as const;

export function isAnnouncementDestination(value: string) {
  if (!value) return true;
  if (value.startsWith("/")) {
    return (
      !value.startsWith("//") &&
      !value.includes("\\") &&
      !Array.from(value).some((character) => character.charCodeAt(0) <= 32)
    );
  }
  try {
    const url = new URL(value);
    return url.protocol === "https:" && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

const announcement = z
  .object({
    id: z.string().min(1).max(64),
    text: z.string().trim().min(1).max(160),
    href: z
      .string()
      .trim()
      .max(1000)
      .refine(isAnnouncementDestination, "Use a site path or HTTPS URL."),
    kind: z.enum(announcementKinds),
    enabled: z.boolean(),
    startsAt: z.iso.datetime().nullable(),
    endsAt: z.iso.datetime().nullable(),
  })
  .refine(
    (row) => !row.startsAt || !row.endsAt || Date.parse(row.startsAt) < Date.parse(row.endsAt),
    {
      message: "The expiration must follow the start date.",
      path: ["endsAt"],
    },
  );

export const marqueeSchema = z
  .object({
    enabled: z.boolean(),
    background: z.enum(marqueeColors),
    foreground: z.enum(marqueeColors),
    speed: z.number().int().min(20).max(150),
    direction: z.enum(["left", "right"]),
    announcements: z.array(announcement).max(30),
  })
  .refine(
    (value) =>
      value.background !== value.foreground &&
      (value.background === "ink" || value.foreground === "ink"),
    {
      message: "Use ink for either the background or text to keep announcements readable.",
      path: ["foreground"],
    },
  )
  .refine(
    (value) =>
      new Set(value.announcements.map((item) => item.id)).size === value.announcements.length,
    {
      message: "Announcements must have unique IDs.",
    },
  );

export type MarqueeSettings = z.infer<typeof marqueeSchema>;

export const defaultMarquee: MarqueeSettings = {
  enabled: true,
  background: "ink",
  foreground: "yellow",
  speed: 60,
  direction: "left",
  announcements: [
    {
      id: "daily",
      text: "Savers Haven — Daily Steals & Affiliate Drops",
      kind: "Promotion",
      href: "",
      enabled: true,
      startsAt: null,
      endsAt: null,
    },
    {
      id: "vote",
      text: "Vote now",
      kind: "Community update",
      href: "/#deals-wall",
      enabled: true,
      startsAt: null,
      endsAt: null,
    },
    {
      id: "photos",
      text: "Click any card for extra photos",
      kind: "Community update",
      href: "",
      enabled: true,
      startsAt: null,
      endsAt: null,
    },
  ],
};

export function readMarquee(value: unknown): MarqueeSettings {
  const parsed = marqueeSchema.safeParse(value);
  return parsed.success ? parsed.data : defaultMarquee;
}

export function activeAnnouncements(settings: MarqueeSettings, now: number) {
  if (!settings.enabled) return [];
  return settings.announcements.filter(
    (item) =>
      item.enabled &&
      (!item.startsAt || Date.parse(item.startsAt) <= now) &&
      (!item.endsAt || Date.parse(item.endsAt) > now),
  );
}
