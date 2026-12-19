import { useQuery } from "@tanstack/react-query";

export type Facility = {
  id: string;
  name: string;
  kind: "school" | "hospital" | "shopping";
  lat: number;
  lng: number;
  distanceM: number;
};

type OverpassElement = {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

const RADIUS_M = 2500;
const TIMEOUT_MS = 9000;

// Public Overpass servers are community run and are sometimes at capacity or broken,
// so ask several at once and use the first one that returns valid JSON.
const OVERPASS_HOSTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

async function queryOverpass(query: string): Promise<{ elements: OverpassElement[] }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await Promise.any(
      OVERPASS_HOSTS.map(async (host) => {
        const res = await fetch(host, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: `data=${encodeURIComponent(query)}`,
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`${host} answered ${res.status}`);
        const parsed = (await res.json()) as { elements?: OverpassElement[] };
        if (!Array.isArray(parsed.elements)) throw new Error(`${host} returned no data`);
        return { elements: parsed.elements };
      }),
    );
  } catch {
    throw new Error("Nearby facilities are temporarily unavailable");
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}

function distanceMeters(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(bLat - aLat);
  const dLng = rad(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function kindOf(tags: Record<string, string>): Facility["kind"] | null {
  if (tags.amenity === "school" || tags.amenity === "college" || tags.amenity === "university") return "school";
  if (tags.amenity === "hospital" || tags.amenity === "clinic") return "hospital";
  if (tags.shop === "mall" || tags.shop === "supermarket" || tags.amenity === "marketplace") return "shopping";
  return null;
}

/** Schools, hospitals and shopping within 2.5 km, from OpenStreetMap (no API key needed). */
export function useNearbyFacilities(lat: number | undefined, lng: number | undefined) {
  return useQuery({
    queryKey: ["nearby", lat, lng],
    enabled: lat !== undefined && lng !== undefined,
    staleTime: 1000 * 60 * 60,
    retry: 1,
    queryFn: async (): Promise<Facility[]> => {
      if (lat === undefined || lng === undefined) return [];
      const around = `(around:${RADIUS_M},${lat},${lng})`;
      const query = `[out:json][timeout:20];(
        nwr${around}[amenity~"^(school|college|university|hospital|clinic|marketplace)$"][name];
        nwr${around}[shop~"^(mall|supermarket)$"][name];
      );out center 120;`;
      const json = await queryOverpass(query);

      const all: Facility[] = [];
      for (const el of json.elements) {
        const tags = el.tags ?? {};
        const kind = kindOf(tags);
        const pLat = el.lat ?? el.center?.lat;
        const pLng = el.lon ?? el.center?.lon;
        if (!kind || !tags.name || pLat === undefined || pLng === undefined) continue;
        all.push({
          id: `${el.type}-${el.id}`,
          name: tags.name,
          kind,
          lat: pLat,
          lng: pLng,
          distanceM: distanceMeters(lat, lng, pLat, pLng),
        });
      }
      all.sort((a, b) => a.distanceM - b.distanceM);
      const perKind = (k: Facility["kind"]) => all.filter((f) => f.kind === k).slice(0, 4);
      return [...perKind("school"), ...perKind("hospital"), ...perKind("shopping")];
    },
  });
}

