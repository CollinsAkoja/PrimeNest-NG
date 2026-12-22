import { useQuery } from "@tanstack/react-query";
import { useAuth } from "./useAuth";
import { supabaseRest } from "./supabaseRest";
import type { PropertyRow } from "./propertyMapper";

export type ListingRow = PropertyRow & { rejection_reason: string | null; title_doc_number?: string | null; listed_by?: "owner" | "agent" };

/** Every listing owned by the signed-in agent/owner, whatever its approval state. */
export function useMyListings() {
  const { user, getToken } = useAuth();
  return useQuery({
    queryKey: ["my-listings", user?.id ?? null],
    enabled: Boolean(user),
    queryFn: async () => {
      const token = await getToken();
      return supabaseRest<ListingRow[]>(
        `/rest/v1/properties?owner_id=eq.${user!.id}&select=*&order=created_at.desc&limit=200`,
        { token },
      );
    },
  });
}

