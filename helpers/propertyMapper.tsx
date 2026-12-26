import type { PropertySummary } from "../components/PropertyCard";

// A row of public.properties as returned by Supabase (numeric columns arrive as strings or numbers).
export type PropertyRow = {
  id: string;
  registration_id: string;
  slug: string;
  title: string;
  description: string;
  category: "residential" | "luxury" | "apartment" | "commercial" | "land" | "shortlet" | "hotel_room" | "event_hall";
  listing_type: "buy" | "rent" | "shortlet" | "event";
  price: number | string;
  bedrooms: number;
  bathrooms: number;
  size_sqm: number | string;
  capacity?: number | null;
  address: string;
  unit_label: string;
  neighbourhood: string | null;
  city: string;
  state: string;
  latitude: number;
  longitude: number;
  images: string[];
  features: string[];
  status: "available" | "rented" | "sold" | "withdrawn";
  verification_status: string;
  verified_at: string | null;
  listed_by?: "owner" | "agent";
  owner_id?: string | null;
  contact_name: string | null;
  contact_phone: string | null;
  view_count: number;
  created_at: string;
};

export const CATEGORY_LABEL: Record<PropertyRow["category"], string> = {
  residential: "Residential",
  luxury: "Luxury Home",
  apartment: "Apartment",
  commercial: "Commercial",
  land: "Land and Plots",
  shortlet: "Shortlet",
  hotel_room: "Hotel room",
  event_hall: "Event hall",
};

export const LISTING_LABEL: Record<PropertyRow["listing_type"], string> = {
  buy: "For Sale",
  rent: "For Rent",
  shortlet: "Shortlet",
  event: "Event hall hire",
};

export const PRICE_SUFFIX: Record<PropertyRow["listing_type"], string> = {
  buy: "",
  rent: " / year",
  shortlet: " / night",
  event: " / event",
};

/** Hotel rooms and event halls are businesses: they are verified by CAC registration and a licence, not a title deed. */
export const isBusinessCategory = (category: string): boolean => category === "hotel_room" || category === "event_hall";

export function toSummary(row: PropertyRow): PropertySummary {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    location: row.neighbourhood ? `${row.neighbourhood}, ${row.city}` : row.city,
    price: Number(row.price),
    listingType: row.listing_type,
    category: row.category,
    capacity: row.capacity ?? null,
    bedrooms: row.bedrooms,
    bathrooms: row.bathrooms,
    sizeSqm: Number(row.size_sqm),
    verified: row.verification_status === "verified",
    images: row.images,
  };
}
