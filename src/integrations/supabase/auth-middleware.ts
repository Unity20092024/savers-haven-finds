import { createMiddleware } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

export const requireSupabaseAuth = createMiddleware({ type: "function" }).server(
  async ({ next }) => {
    const token = /^Bearer ([^\s,]+)$/.exec(getRequest().headers.get("authorization") ?? "")?.[1];
    if (!token) throw new Error("Unauthorized");

    const { createPublicServerSupabase } = await import("./client.server");
    const supabase = createPublicServerSupabase(token);
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data.user) throw new Error("Unauthorized");

    return next({ context: { supabase, userId: data.user.id, email: data.user.email ?? "" } });
  },
);
