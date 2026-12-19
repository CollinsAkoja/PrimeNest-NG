import { useQuery } from "@tanstack/react-query";
import { supabaseSelect } from "./supabaseSelect";
import { supabaseRpc } from "./supabaseRpc";
import type { PropertyRow } from "./propertyMapper";

const SLUG_PATTERN = /^[a-z0-9-]{3,120}$/;

/** Loads one verified property by its URL slug. Resolves to null when it does not exist. */
export function useProperty(slug: string | undefined) {
  return useQuery({
    queryKey: ["property", slug],
    enabled: Boolean(slug),
    queryFn: async (): Promise<PropertyRow | null> => {
      if (!slug || !SLUG_PATTERN.test(slug)) return null;
      const rows = await supabaseSelect<PropertyRow>("properties", {
        slug: `eq.${slug}`,
        select: "*",
        limit: "1",
      });
      const property = rows[0] ?? null;
      if (property) {
        // count the view once per browser session; failures must never break the page
        try {
          const key = `viewed:${property.id}`;
          if (!sessionStorage.getItem(key)) {
            sessionStorage.setItem(key, "1");
            void supabaseRpc("increment_property_views", { p_property_id: property.id }).catch(() => {});
          }
        } catch {
          /* storage unavailable */
        }
      }
      return property;
    },
  });
}

