import { useQuery } from "@tanstack/react-query";
import { useAuth } from "./useAuth";
import { supabaseRest } from "./supabaseRest";

export type WalkStep = { url: string; slot: string; label: string };

const SLOT_LABEL: Record<string, string> = {
  front: "Front",
  back: "Back",
  inside: "Inside",
  land_road: "From the road",
  land_far_end: "Far end",
  land_boundary: "Boundary",
  other: "More photos",
};

/**
 * The listing's photos in walkthrough order (front, back, inside). Listings from before guided
 * photos have no sections, so they fall back to their photo list in the order given.
 */
export function useWalkthrough(propertyId: string | undefined, fallbackImages: string[]) {
  const { getToken } = useAuth();
  return useQuery({
    queryKey: ["walkthrough", propertyId ?? null, fallbackImages.length],
    enabled: Boolean(propertyId),
    queryFn: async (): Promise<WalkStep[]> => {
      const token = await getToken().catch(() => null);
      const rows = await supabaseRest<{ url: string; slot: string; ord: number }[]>("/rest/v1/rpc/listing_walkthrough", {
        method: "POST",
        token,
        body: { p_property: propertyId },
      });
      if (rows.length > 0) return rows.map((r) => ({ url: r.url, slot: r.slot, label: SLOT_LABEL[r.slot] ?? "Photo" }));
      return fallbackImages.map((url) => ({ url, slot: "other", label: "Photo" }));
    },
  });
}

