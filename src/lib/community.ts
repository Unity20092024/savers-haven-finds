import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export function useMemberId() {
  const [memberId, setMemberId] = useState<string | null>(null);
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setMemberId(session?.user.id ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);
  return memberId;
}

export function readRows<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  if (result.data == null) throw new Error("No data returned");
  return result.data;
}

export function communityError(error: { code?: string; message: string }) {
  if (error.code === "23505") return "That entry already exists.";
  if (error.code === "42501") return "Your account cannot make this change.";
  if (error.message.includes("Too many") || error.code === "P0001")
    return "Please wait a little before trying again.";
  return "Could not save that change. Try again.";
}

export async function saveCommunityChange(
  request: PromiseLike<{ error: { code?: string; message: string } | null }>,
  refresh: () => unknown,
  message?: string,
) {
  const { error } = await request;
  if (error) {
    toast.error(communityError(error));
    return false;
  }
  await refresh();
  if (message) toast.success(message);
  return true;
}

export function avatarUrl(path: string) {
  return supabase.storage.from("member-avatars").getPublicUrl(path).data.publicUrl;
}
