import { adminPage, likeContains } from "./admin-pagination";
import { createServerFn } from "@tanstack/react-start";
import { parse } from "csv-parse/sync";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { clickRange, networkInput, programInput, reportRow } from "./affiliate-partners";

export const getAffiliatePartners = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input) =>
    adminPage
      .extend({
        networkPage: z.number().int().min(1).max(1000000).default(1),
        activeOnly: z.boolean().default(false),
        picker: z.boolean().default(false),
        retailerId: z.uuid().or(z.literal("")).optional(),
      })
      .parse(input ?? {}),
  )
  .handler(async ({ context, data }) => {
    const db = context.supabase;
    const { data: allowed } = await db.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!allowed) throw new Error("Administrator access required.");
    let networkQuery = db.from("affiliate_networks").select("*", { count: "exact" });
    let programQuery = db
      .from("affiliate_programs")
      .select("*,affiliate_networks(name),retailers(name)", { count: "exact" });
    if (data.activeOnly) {
      networkQuery = networkQuery.eq("is_active", true);
      programQuery = programQuery.eq("is_active", true);
    }
    if (data.q) {
      networkQuery = networkQuery.ilike("name", likeContains(data.q));
      programQuery = programQuery.ilike("name", likeContains(data.q));
    }
    if (data.retailerId) programQuery = programQuery.eq("retailer_id", data.retailerId);
    const column = data.sort === "oldest" ? "created_at" : "name";
    const start = (data.page - 1) * data.size;
    const networkStart = (data.networkPage - 1) * data.size;
    const [networks, programs, networkOptions] = await Promise.all([
      networkQuery
        .order(column)
        .order("id")
        .range(networkStart, networkStart + data.size - 1),
      data.picker && !data.retailerId
        ? { data: [], error: null, count: 0 }
        : programQuery
            .order(column)
            .order("id")
            .range(start, start + data.size - 1),
      db.from("affiliate_networks").select("*").order("name").limit(100),
    ]);
    if (networks.error?.code === "PGRST205")
      return {
        available: false as const,
        networks: [],
        programs: [],
        networkOptions: [],
        programTotal: 0,
        networkTotal: 0,
      };
    if (networks.error || programs.error || networkOptions.error)
      throw new Error("Could not load affiliate partners.");
    return {
      available: true as const,
      networks: networks.data,
      programs: programs.data ?? [],
      networkOptions: networkOptions.data,
      networkTotal: networks.count ?? 0,
      programTotal: programs.count ?? 0,
    };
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
