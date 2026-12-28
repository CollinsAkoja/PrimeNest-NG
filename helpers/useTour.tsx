import { useQuery } from "@tanstack/react-query";
import { useAuth } from "./useAuth";
import { supabaseRest } from "./supabaseRest";

export type TourPhoto = { id: string; url: string; slot: string; ord: number };
export type TourDoor = { id: string; from: string; to: string; x: number; y: number; w: number; h: number; label: string | null };
export type Tour = { photos: TourPhoto[]; doors: TourDoor[] };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const num = (v: unknown, lo: number, hi: number, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;
};
const rec = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

/** The database already filters what the public may see. This re-checks the shape so a bad row can never break the page. */
function parseTour(raw: unknown): Tour {
  const r = rec(raw);
  const photos: TourPhoto[] = [];
  for (const item of Array.isArray(r.photos) ? r.photos : []) {
    const p = rec(item);
    if (typeof p.id === "string" && UUID.test(p.id) && typeof p.url === "string" && p.url.startsWith("https://")) {
      photos.push({ id: p.id, url: p.url, slot: String(p.slot ?? "other"), ord: Number(p.ord) || 0 });
    }
  }
  const ids = new Set(photos.map((p) => p.id));
  const doors: TourDoor[] = [];
  for (const item of Array.isArray(r.doors) ? r.doors : []) {
    const d = rec(item);
    if (typeof d.id !== "string" || !UUID.test(d.id)) continue;
    if (typeof d.from !== "string" || typeof d.to !== "string" || d.from === d.to || !ids.has(d.from) || !ids.has(d.to)) continue;
    doors.push({
      id: d.id,
      from: d.from,
      to: d.to,
      x: num(d.x, 0, 100, 50),
      y: num(d.y, 0, 100, 50),
      w: num(d.w, 3, 60, 10),
      h: num(d.h, 3, 80, 20),
      label: typeof d.label === "string" ? d.label.slice(0, 40) : null,
    });
  }
  return { photos, doors };
}

/** A listing's photos and the doors between them, as the public (or the lister) may see them. */
export function useTour(propertyId: string | undefined) {
  const { getToken } = useAuth();
  return useQuery({
    queryKey: ["tour", propertyId ?? null],
    enabled: Boolean(propertyId) && UUID.test(propertyId ?? ""),
    queryFn: async (): Promise<Tour> => {
      const token = await getToken().catch(() => null);
      const raw = await supabaseRest<unknown>("/rest/v1/rpc/listing_tour", { method: "POST", token, body: { p_property: propertyId } });
      return parseTour(raw);
    },
  });
}
