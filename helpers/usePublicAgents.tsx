import { useQuery } from "@tanstack/react-query";
import { supabaseRest } from "./supabaseRest";

export type AgentRow = { id: string; full_name: string; company: string | null; avatar_url: string | null; listing_count: number };

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Only https photos are shown, so a profile cannot point the page at another kind of address. */
export const safeAvatar = (url: string | null) => (url && /^https:\/\//i.test(url) ? url : null);

/**
 * Agents with at least one verified, available listing. The database function returns only id, name,
 * company, photo and a count. It never returns phone numbers, email or suspended accounts.
 */
export function usePublicAgents() {
  return useQuery({
    queryKey: ["public-agents"],
    staleTime: 60_000,
    queryFn: () => supabaseRest<AgentRow[]>("/rest/v1/rpc/public_agents", { method: "POST", body: {} }),
  });
}

