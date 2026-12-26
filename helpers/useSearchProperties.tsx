import { useInfiniteQuery } from "@tanstack/react-query";
import { supabaseRpc } from "./supabaseRpc";
import type { PropertyRow } from "./propertyMapper";

export type SearchFilters = {
  q: string;
  listing: "" | "buy" | "rent" | "shortlet" | "event";
  category: string;
  minPrice: string;
  maxPrice: string;
  beds: string;
  baths: string;
  minSize: string;
  maxSize: string;
  sort: "newest" | "price_asc" | "price_desc" | "popular";
  lat: string;
  lng: string;
  radiusKm: string;
};

export const PAGE_SIZE = 24;

const num = (v: string): number | null => {
  if (v.trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

export function useSearchProperties(filters: SearchFilters) {
  return useInfiniteQuery({
    queryKey: ["search-properties", filters],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => {
      const lat = num(filters.lat);
      const lng = num(filters.lng);
      const radiusKm = num(filters.radiusKm);
      return supabaseRpc<PropertyRow[]>("search_properties", {
        p_q: filters.q.trim() || null,
        p_listing: filters.listing || null,
        p_category: filters.category || null,
        p_min_price: num(filters.minPrice),
        p_max_price: num(filters.maxPrice),
        p_beds: num(filters.beds),
        p_baths: num(filters.baths),
        p_min_size: num(filters.minSize),
        p_max_size: num(filters.maxSize),
        p_lat: lat,
        p_lng: lng,
        p_radius_m: lat !== null && lng !== null && radiusKm !== null ? radiusKm * 1000 : null,
        p_sort: filters.sort,
        p_limit: PAGE_SIZE,
        p_offset: pageParam,
      });
    },
    getNextPageParam: (lastPage, allPages) =>
      lastPage.length === PAGE_SIZE ? allPages.length * PAGE_SIZE : undefined,
    placeholderData: (previous) => previous,
  });
}

