import { createServerFn } from "@tanstack/react-start";
import { parse } from "csv-parse/sync";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { clickRange, networkInput, programInput, reportRow } from "./affiliate-partners";

export const getAffiliatePartners = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: allowed } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!allowed) throw new Error("Administrator access required.");
    const [networks, programs] = await Promise.all([
      context.supabase.from("affiliate_networks").select("*").order("name").range(0, 999),
      context.supabase.from("affiliate_programs").select("*").order("name").range(0, 999),
    ]);
    if (networks.error?.code === "PGRST205")
      return { available: false as const, networks: [], programs: [] };
    if (networks.error || programs.error) throw new Error("Could not load affiliate partners.");
    return { available: true as const, networks: networks.data, programs: programs.data };
  });

export const saveAffiliateNetwork = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => networkInput.parse(input))
  .handler(async ({ context, data }) => {
    const { id, website_url, ...fields } = data;
    const row = {
      ...fields,
      dashboard_url: data.dashboard_url || null,
      ...(website_url !== undefined ? { website_url: website_url || null } : {}),
    };
    const table = context.supabase.from("affiliate_networks");
    const result = await (id ? table.update(row).eq("id", id) : table.insert(row))
      .select("id")
      .single();
    if (result.error)
      throw new Error(
        "Could not save the network. Check for a duplicate name or missing permissions.",
      );
    return result.data.id;
  });

export const saveAffiliateProgram = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => programInput.parse(input))
  .handler(async ({ context, data }) => {
    const { id, ...fields } = data;
    const row = { ...fields, dashboard_url: data.dashboard_url || null };
    const table = context.supabase.from("affiliate_programs");
    const result = await (id ? table.update(row).eq("id", id) : table.insert(row))
      .select("id")
      .single();
    if (result.error)
      throw new Error("Could not save the program. Check the retailer, network, and program name.");
    return result.data.id;
  });

export const getAffiliateClickTotals = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input) => clickRange.parse(input))
  .handler(async ({ context, data }) => {
    const { data: allowed } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!allowed) throw new Error("Administrator access required.");
    const reply = await context.supabase.rpc("get_affiliate_click_totals", {
      p_since: data.since,
      p_until: data.until,
      p_group: data.group,
    });
    if (reply.error) throw new Error("Could not load click totals.");
    return reply.data;
  });

export const getAffiliateConversions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input) => z.uuid().parse(input))
  .handler(async ({ context, data }) => {
    const reply = await context.supabase
      .from("affiliate_conversion_reports")
      .select("id,external_id,occurred_on,currency,commission,status,source_reference")
      .eq("program_id", data)
      .order("occurred_on", { ascending: false })
      .limit(50);
    if (reply.error) throw new Error("Could not load conversion reports.");
    return reply.data;
  });

export const importAffiliateConversions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) =>
    z
      .object({
        program: z.uuid(),
        source: z.string().trim().min(1).max(300),
        csv: z.string().min(1).max(256_000),
        verified: z.literal(true),
      })
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    const { data: allowed } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!allowed) throw new Error("Administrator access required.");
    let rows: unknown;
    try {
      rows = parse(data.csv, {
        bom: true,
        skip_empty_lines: true,
        trim: true,
        columns: (header: string[]) => {
          const expected = ["external_id", "occurred_on", "currency", "commission", "status"];
          if (header.length !== expected.length || expected.some((key) => !header.includes(key)))
            throw new Error("Unexpected columns");
          return header;
        },
      });
    } catch {
      throw new Error("Use the five listed CSV column names and standard CSV quoting.");
    }
    const validated = z.array(reportRow).min(1).max(500).safeParse(rows);
    if (!validated.success)
      throw new Error("Check the date, currency, commission and status values throughout the CSV.");
    if (
      new Set(validated.data.map(({ external_id }) => external_id)).size !== validated.data.length
    )
      throw new Error("This CSV contains duplicate external IDs.");
    const { getSupabaseAdmin } = await import("@/integrations/supabase/client.server");
    const reply = await getSupabaseAdmin().rpc("import_affiliate_conversions", {
      p_admin: context.userId,
      p_program: data.program,
      p_source: data.source,
      p_rows: validated.data,
    });
    if (reply.error) throw new Error("The report could not be imported.");
    return { imported: reply.data, skipped: validated.data.length - reply.data };
  });
