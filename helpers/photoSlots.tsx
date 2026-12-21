import type { ImageFingerprint } from "./imageFingerprint";

export type PhotoItem = {
  url: string;
  slot: string;
  exifLat?: number | null;
  exifLng?: number | null;
  takenAt?: string | null;
  devLat?: number | null;
  devLng?: number | null;
  devAcc?: number | null;
  print?: ImageFingerprint;
};

export type PhotoSlot = { id: string; label: string; help: string; required: boolean; max: number };

const HOME: PhotoSlot[] = [
  { id: "front", label: "Front", help: "Stand outside and show the whole front, including the gate or main entrance.", required: true, max: 2 },
  { id: "back", label: "Back", help: "Show the rear of the building or compound.", required: true, max: 2 },
  { id: "inside", label: "Inside", help: "Living room first, then kitchen, bedrooms and bathrooms.", required: true, max: 8 },
];

const LAND: PhotoSlot[] = [
  { id: "land_road", label: "From the road", help: "Show the plot and its access road.", required: true, max: 2 },
  { id: "land_far_end", label: "Far end", help: "Stand at the far end and look back across the plot.", required: true, max: 2 },
  { id: "land_boundary", label: "Boundary or beacon", help: "Show a boundary mark, beacon or fence line.", required: true, max: 4 },
];

export const OTHER_SLOT: PhotoSlot = { id: "other", label: "Anything else", help: "Optional extra photos, such as the compound or neighbourhood.", required: false, max: 4 };

export const slotPlan = (category: string): PhotoSlot[] => [...(category === "land" ? LAND : HOME), OTHER_SLOT];

export const MAX_PHOTOS = 16;

export const missingSlots = (category: string, photos: PhotoItem[]): string[] =>
  slotPlan(category).filter((s) => s.required && !photos.some((p) => p.slot === s.id)).map((s) => s.label);

const RANK: Record<string, number> = { front: 0, land_road: 0, back: 1, land_far_end: 1, inside: 2, land_boundary: 2, other: 3 };

/** Cover photo first (front or road), then the rest in a sensible order. */
export const orderedPhotos = (photos: PhotoItem[]): PhotoItem[] =>
  photos.map((p, i) => ({ p, i })).sort((a, b) => (RANK[a.p.slot] ?? 3) - (RANK[b.p.slot] ?? 3) || a.i - b.i).map((x) => x.p);

/** True when the browser and phone both reported a position within 150 m of the pin. */
export const ON_SITE_METRES = 150;

