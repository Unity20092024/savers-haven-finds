import { z } from "zod";

export const offerId = z.uuid();

export const offerInput = z.object({
  product_id: z.uuid(),
  retailer_id: z.uuid(),
  affiliate_program_id: z.uuid().nullable().optional(),
  affiliate_url: z
    .string()
    .trim()
    .max(2000)
    .refine((value) => {
      const url = URL.parse(value);
      return url?.protocol === "https:" && Boolean(url.hostname) && !url.username && !url.password;
    }, "Use an HTTPS retailer link."),
  price_display: z.string().trim().max(80),
  is_active: z.boolean(),
});
