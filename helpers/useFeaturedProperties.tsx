import { useEffect, useState } from "react";
import { supabaseRpc } from "./supabaseRpc";
import { PropertyRow, toSummary } from "./propertyMapper";
import type { PropertySummary } from "../components/PropertyCard";

export function useFeaturedProperties(limit = 6) {
  const [properties, setProperties] = useState<PropertySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    supabaseRpc<PropertyRow[]>("search_properties", {
      p_sort: "popular",
      p_limit: limit,
    })
      .then((rows) => {
        if (cancelled) return;
        setProperties(rows.filter((r) => r.images.length > 0).map(toSummary));
        setError(null);
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [limit]);

  return { properties, loading, error };
}

