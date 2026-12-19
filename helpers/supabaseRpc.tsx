// Minimal Supabase REST client (the Supabase SDK cannot be installed in Floot).
// The URL and publishable key are public by design: all data access is
// protected by Row Level Security policies in the database, not by hiding them.
// Never put the service_role key in this file or anywhere in the browser.
const SUPABASE_URL = "https://hplgamusqjohbcvqbdof.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_OOWGIlFUjd5SGGE_Fa-xSg_PLMat5ZI";

export async function supabaseRpc<T>(
  fn: string,
  args: Record<string, unknown> = {},
): Promise<T> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
  });
  if (!res.ok) {
    throw new Error(`Supabase request "${fn}" failed (${res.status})`);
  }
  return (await res.json()) as T;
}

