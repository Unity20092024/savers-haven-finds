import { z } from "zod";

export const adminPage = z.object({
  q: z.string().trim().max(120).default(""),
  page: z.number().int().min(1).max(1000000).default(1),
  size: z.union([z.literal(10), z.literal(25), z.literal(50)]).default(25),
  sort: z.enum(["default", "title", "oldest"]).default("default"),
});
export type AdminPage = z.infer<typeof adminPage>;
export const initialAdminPage = adminPage.parse({});

export function likeContains(value: string) {
  return "%" + value.replace(/[\\%_]/g, "\\$&") + "%";
}
