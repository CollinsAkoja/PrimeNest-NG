// Read rows through Supabase's REST API. Row Level Security decides what is visible:
// the public (anon) role only ever sees verified, available properties.
const SUPABASE_URL = "https://hplgamusqjohbcvqbdof.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_OOWGIlFUjd5SGGE_Fa-xSg_PLMat5ZI";

export async function supabaseSelect<T>(
  table: string,
  params: Record<string, string>,
): Promise<T[]> {
  const query = new URLSearchParams(params).toString();
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${query}`, {
    headers: { apikey: SUPABASE_PUBLISHABLE_KEY },
  });
  if (!res.ok) {
    throw new Error(`Could not load ${table} (${res.status})`);
  }
  return (await res.json()) as T[];
}

