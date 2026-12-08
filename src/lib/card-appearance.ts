import { z } from "zod";
import { socialMetadataSchema } from "./social-metadata";

export const cardStickers = [
  "",
  "trending",
  "fire",
  "heart",
  "bolt",
  "gift",
  "wow",
  "laugh",
  "clap",
  "heart-eyes",
  "shocked",
  "editors-pick",
] as const;
export const badgeStyles = ["angled", "raised", "ribbon"] as const;
export const cardAppearanceSchema = z.object({
  social: socialMetadataSchema.optional(),
  sticker: z.enum(cardStickers).optional(),
  stickerSide: z.enum(["left", "right"]).optional(),
  stickerSize: z.number().int().min(24).max(96).optional(),
  badgeVisible: z.boolean().optional(),
  badgeText: z.string().trim().min(1).max(60).optional(),
  badgeStyle: z.enum(badgeStyles).optional(),
  badgeSide: z.enum(["left", "right"]).optional(),
  badgeBackground: z
    .string()
    .regex(/^#[0-9a-f]{6}$/i)
    .optional(),
  badgeForeground: z
    .string()
    .regex(/^#[0-9a-f]{6}$/i)
    .optional(),
});
export type CardAppearance = z.infer<typeof cardAppearanceSchema>;

export const stickerOptions = {
  trending: "Red zigzag arrow",
  fire: "Flame",
  heart: "Heart",
  bolt: "Lightning",
  gift: "Gift",
  wow: "Wow",
  laugh: "Laugh",
  clap: "Clapping hands",
  "heart-eyes": "Heart eyes",
  shocked: "Shocked",
  "editors-pick": "Editor’s Pick",
} satisfies Record<Exclude<NonNullable<CardAppearance["sticker"]>, "">, string>;
