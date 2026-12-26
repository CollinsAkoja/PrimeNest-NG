import type { ImageFingerprint } from "./imageFingerprint";

export type PhotoItem = {
  url: string;
  slot: string;
  exifLat?: number | null;
  exifLng?: number | null;
  takenAt?: string | null;
  metaFlags?: string[];
  metaSoftware?: string | null;
  devLat?: number | null;
  devLng?: number | null;
  devAcc?: number | null;
  print?: ImageFingerprint;
};

export type PhotoSlot = { id: string; label: string; help: string; required: boolean; max: number };

const HOME: PhotoSlot[] = [
  { id: "front", label: "Front", help: "Show the whole front, including the gate or main entrance. Add up to 6 photos so every side and corner is covered: left corner, right corner, the gate and the entrance.", required: true, max: 6 },
  { id: "back", label: "Back", help: "Show the rear of the building or compound. Add up to 6 photos so every side and corner is covered.", required: true, max: 6 },
  { id: "inside", label: "Inside", help: "Living room first, then kitchen, bedrooms and bathrooms. For each room, stand in a doorway and photograph the corners (4 to 6 photos per room is ideal).", required: true, max: 24 },
];

const LAND: PhotoSlot[] = [
  { id: "land_road", label: "From the road", help: "Show the plot and its access road. Add up to 6 photos from different angles.", required: true, max: 6 },
  { id: "land_far_end", label: "Far end", help: "Stand at the far end and look back across the plot. Add up to 6 photos so every side is covered.", required: true, max: 6 },
  { id: "land_boundary", label: "Boundary or beacon", help: "Show each boundary mark, beacon or fence line, one photo per corner (up to 6).", required: true, max: 6 },
];

const HOTEL: PhotoSlot[] = [
  { id: "hotel_exterior", label: "Hotel exterior", help: "Show the front of the hotel, its signboard and the entrance or reception. Add up to 6 photos from different angles.", required: true, max: 6 },
  { id: "hotel_corridor", label: "Corridor and room door", help: "Photograph the corridor leading to the room and the room door with its number visible (up to 4 photos).", required: true, max: 4 },
  { id: "hotel_bed", label: "Bed area", help: "Stand in the doorway and photograph the bed area and every corner of the room (4 to 8 photos).", required: true, max: 8 },
  { id: "hotel_bathroom", label: "Bathroom", help: "Show the shower or bath, toilet and basin (up to 6 photos).", required: true, max: 6 },
  { id: "hotel_view", label: "Window or balcony view", help: "Optional. Show the view from the window or balcony (up to 4 photos).", required: false, max: 4 },
];

const HALL: PhotoSlot[] = [
  { id: "hall_exterior", label: "Hall exterior", help: "Show the front of the hall, its signboard and the main entrance. Add up to 6 photos from different angles.", required: true, max: 6 },
  { id: "hall_entrance_view", label: "From the entrance", help: "Stand at the main door and photograph the whole hall, including each corner (up to 8 photos).", required: true, max: 8 },
  { id: "hall_stage_view", label: "From the stage", help: "Stand at the stage or head table and look back at the seating area (up to 8 photos).", required: true, max: 8 },
  { id: "hall_stage", label: "Stage or high table", help: "Optional. Show the stage, high table or dance floor (up to 4 photos).", required: false, max: 4 },
  { id: "hall_parking", label: "Parking", help: "Optional. Show the parking space and its entrance (up to 4 photos).", required: false, max: 4 },
  { id: "hall_facilities", label: "Restrooms and kitchen", help: "Optional. Show the restrooms, kitchen or serving area (up to 6 photos).", required: false, max: 6 },
];

export const OTHER_SLOT: PhotoSlot = { id: "other", label: "Anything else", help: "Optional extra photos, such as the compound or neighbourhood.", required: false, max: 6 };

export const slotPlan = (category: string): PhotoSlot[] => {
  const base = category === "land" ? LAND : category === "hotel_room" ? HOTEL : category === "event_hall" ? HALL : HOME;
  return [...base, OTHER_SLOT];
};

export const MAX_PHOTOS = 48;

export const missingSlots = (category: string, photos: PhotoItem[]): string[] =>
  slotPlan(category).filter((s) => s.required && !photos.some((p) => p.slot === s.id)).map((s) => s.label);

const RANK: Record<string, number> = {
  front: 0, land_road: 0, hotel_exterior: 0, hall_exterior: 0,
  back: 1, land_far_end: 1, hotel_corridor: 1, hall_entrance_view: 1,
  inside: 2, land_boundary: 2, hotel_bed: 2, hall_stage_view: 2,
  hotel_bathroom: 3, hall_stage: 3,
  hotel_view: 4, hall_parking: 4,
  hall_facilities: 5,
  other: 6,
};

/** Cover photo first (front or road), then the rest in a sensible order. */
export const orderedPhotos = (photos: PhotoItem[]): PhotoItem[] =>
  photos.map((p, i) => ({ p, i })).sort((a, b) => (RANK[a.p.slot] ?? 6) - (RANK[b.p.slot] ?? 6) || a.i - b.i).map((x) => x.p);

/** True when the browser and phone both reported a position within 150 m of the pin. */
export const ON_SITE_METRES = 150;
