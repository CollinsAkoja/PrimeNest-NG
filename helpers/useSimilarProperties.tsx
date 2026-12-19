import { useQuery } from "@tanstack/react-query";
import { supabaseRpc } from "./supabaseRpc";
import type { PropertyRow } from "./propertyMapper";

/** Up to 3 other verified properties with the same listing type and category, preferring the same city. */
export function useSimilarProperties(property: PropertyRow | null | undefined) {
  return useQuery({
    queryKey: ["similar-properties", property?.id],
    enabled: Boolean(property),
    queryFn: async (): Promise<PropertyRow[]> => {
      if (!property) return [];
      const sameCity = await supabaseRpc<PropertyRow[]>("search_properties", {
        p_listing: property.listing_type,
        p_category: property.category,
        p_city: property.city,
        p_sort: "popular",
        p_limit: 6,
      });
      let rows = sameCity.filter((r) => r.id !== property.id);
      if (rows.length < 3) {
        const wider = await supabaseRpc<PropertyRow[]>("search_properties", {
          p_listing: property.listing_type,
          p_sort: "popular",
          p_limit: 10,
        });
        const seen = new Set([property.id, ...rows.map((r) => r.id)]);
        rows = [...rows, ...wider.filter((r) => !seen.has(r.id))];
      }
      return rows.slice(0, 3);
    },
  });
}

