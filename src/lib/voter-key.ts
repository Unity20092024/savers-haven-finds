const VOTER_STORAGE_KEY = "savers_haven_voter_key_v1";

export function getOrCreateVoterKey(): string {
  if (typeof window === "undefined") return "";
  try {
    const existing = window.localStorage.getItem(VOTER_STORAGE_KEY);
    if (existing && existing.length >= 8) return existing;
    const generated =
      typeof window.crypto?.randomUUID === "function"
        ? `sh_${window.crypto.randomUUID()}`
        : `sh_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
    window.localStorage.setItem(VOTER_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `sh_fallback_${Date.now()}`;
  }
}
