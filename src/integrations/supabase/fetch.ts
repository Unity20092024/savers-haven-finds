// Supabase's opaque API keys belong in apikey. Preserve real session bearers.
export function supabaseFetch(key: string): typeof fetch {
  if (!key.startsWith("sb_publishable_") && !key.startsWith("sb_secret_")) return fetch;

  return (input, init) => {
    const headers = new Headers(
      init?.headers ?? (input instanceof Request ? input.headers : undefined),
    );
    if (headers.get("authorization") === "Bearer " + key) headers.delete("authorization");
    return fetch(input, { ...init, headers });
  };
}
