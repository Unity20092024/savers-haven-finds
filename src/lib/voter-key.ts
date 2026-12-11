const VOTER_STORAGE_KEY = "savers_haven_voter_key_v1";

export function getOrCreateVoterKey(): string {
  if (typeof window === "undefined") return "";
  try {
    const existing = window.localStorage.getItem(VOTER_STORAGE_KEY);
    if (existing && existing.length >= 8 && !existing.toLowerCase().startsWith("member:"))
      return existing;
    const key = `sh_${window.crypto.randomUUID()}`;
    window.localStorage.setItem(VOTER_STORAGE_KEY, key);
    return key;
  } catch {
    // A transient identifier changes after reload and can turn repeated presses into extra votes.
    return "";
  }
}
