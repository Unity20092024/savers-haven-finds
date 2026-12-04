import { z } from "zod";

export const partnerApprovals = [
  "unknown",
  "pending",
  "approved",
  "declined",
  "suspended",
] as const;
const secureDashboard = z
  .string()
  .trim()
  .max(2000)
  .refine((value) => {
    if (!value) return true;
    const url = URL.parse(value);
    return url?.protocol === "https:" && !url.username && !url.password;
  }, "Enter an HTTPS dashboard URL.");
const common = {
  id: z.uuid().optional(),
  name: z.string().trim().min(1).max(100),
  approval: z.enum(partnerApprovals),
  dashboard_url: secureDashboard,
  notes: z.string().trim().max(4000),
  is_active: z.boolean(),
};
export const networkInput = z.object({ ...common, website_url: secureDashboard.optional() });
export const programInput = z.object({
  ...common,
  retailer_id: z.uuid(),
  network_id: z.uuid().nullable(),
  commission_terms: z.string().trim().max(200),
  cookie_duration_hours: z.number().int().min(0).max(87600).nullable(),
});
export const clickGroups = ["product", "retailer", "network"] as const;
export const clickRange = z
  .object({
    since: z.iso.date(),
    until: z.iso.date(),
    group: z.enum(clickGroups),
  })
  .refine(({ since, until }) => {
    const elapsed = Date.parse(until) - Date.parse(since);
    return elapsed >= 0 && elapsed <= 366 * 86400_000;
  }, "Choose a date range of up to 367 days.");
export const reportRow = z.object({
  external_id: z.string().trim().min(1).max(180),
  occurred_on: z.iso.date(),
  currency: z.string().regex(/^[A-Z]{3}$/),
  commission: z.string().regex(/^-?[0-9]{1,12}(\.[0-9]{1,4})?$/),
  status: z.enum(["pending", "confirmed", "paid", "reversed"]),
});
