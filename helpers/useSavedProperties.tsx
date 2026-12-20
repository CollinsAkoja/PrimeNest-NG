import { useQuery } from "@tanstack/react-query";
import { useAuth } from "./useAuth";
import { useFavourites } from "./useFavourites";
import { supabaseSelect } from "./supabaseSelect";
import type { PropertyRow } from "./propertyMapper";

/** Full property rows for the signed-in user's favourites (only still-public listings). */
export function useSavedProperties() {
  const { user } = useAuth();
  const { ids } = useFavourites();
  const list = [...ids].sort().join(",");
  return useQuery({
    queryKey: ["my-saved", user?.id ?? null, list],
    enabled: Boolean(user) && ids.length > 0,
    queryFn: () => supabaseSelect<PropertyRow>("properties", { id: `in.(${list})`, select: "*", limit: "60" }),
  });
}

