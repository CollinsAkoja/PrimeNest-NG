import { useQuery } from "@tanstack/react-query";
import { useAuth } from "./useAuth";
import { supabaseRest } from "./supabaseRest";
import { supabaseConfig } from "./supabaseConfig";
import type { ListingRow } from "./useMyListings";

// Every request below runs with the signed-in admin's own token. The database rules
// (not this screen) decide what is allowed, so a non-admin gets empty results or errors.

export type AdminOverviewData = {
  listings_by_verification: Record<string, number>;
  listings_by_status: Record<string, number>;
  users_by_role: Record<string, number>;
  open_duplicates: number;
  open_reports: number;
  open_complaints: number;
  new_inquiries: number;
  views_total: number;
  signups_by_day: { day: string; n: number }[];
  submissions_by_day: { day: string; n: number }[];
};

export type AdminProfile = {
  id: string;
  full_name: string;
  phone: string | null;
  role: string;
  company: string | null;
  is_suspended: boolean;
  created_at: string;
};

export type ListingReport = {
  id: string;
  property_id: string;
  reporter_id: string;
  reason: string;
  details: string | null;
  status: string;
  created_at: string;
  properties: { title: string; slug: string; registration_id: string } | null;
};

export type Complaint = {
  id: string;
  user_id: string;
  property_id: string | null;
  subject: string;
  body: string;
  status: string;
  created_at: string;
};

export type ActivityLog = {
  id: number;
  actor_id: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
};

export type DuplicateReport = {
  id: string;
  property_id: string;
  matched_property_id: string;
  reason: string;
  distance_m: number | null;
  status: string;
  created_at: string;
};

export type DocRow = { id: string; doc_type: string; storage_path: string; created_at: string };

export type PhotoCheck = {
  id: string;
  url: string;
  slot: string;
  exif_distance_m: number | null;
  device_distance_m: number | null;
  device_accuracy_m: number | null;
  exif_taken_at: string | null;
  meta_flags: string[];
  meta_software: string | null;
};

function useAdminQuery<T>(key: unknown[], path: string | null, enabled: boolean) {
  const { getToken } = useAuth();
  return useQuery({
    queryKey: ["admin", ...key],
    enabled: enabled && path !== null,
    queryFn: async () => {
      const token = await getToken();
      return supabaseRest<T>(path!, { token });
    },
  });
}

export function useAdminOverview(enabled: boolean) {
  const { getToken } = useAuth();
  return useQuery({
    queryKey: ["admin", "overview"],
    enabled,
    queryFn: async () => {
      const token = await getToken();
      return supabaseRest<AdminOverviewData>("/rest/v1/rpc/admin_overview", { method: "POST", token, body: {} });
    },
  });
}

export function useAdminListings(enabled: boolean) {
  return useAdminQuery<ListingRow[]>(["listings"], "/rest/v1/properties?select=*&order=created_at.desc&limit=500", enabled);
}

export function useAdminProfiles(enabled: boolean) {
  return useAdminQuery<AdminProfile[]>(
    ["profiles"],
    "/rest/v1/profiles?select=id,full_name,phone,role,company,is_suspended,created_at&order=created_at.desc&limit=500",
    enabled,
  );
}

export function useAdminReports(enabled: boolean) {
  return useAdminQuery<ListingReport[]>(
    ["listing-reports"],
    "/rest/v1/listing_reports?select=*,properties(title,slug,registration_id)&order=created_at.desc&limit=200",
    enabled,
  );
}

export function useAdminComplaints(enabled: boolean) {
  return useAdminQuery<Complaint[]>(["complaints"], "/rest/v1/complaints?select=*&order=created_at.desc&limit=200", enabled);
}

export type ContactMessage = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  topic: string;
  message: string;
  status: string;
  created_at: string;
};

export function useAdminContactMessages(enabled: boolean) {
  return useAdminQuery<ContactMessage[]>(["contact-messages"], "/rest/v1/contact_messages?select=*&order=created_at.desc&limit=200", enabled);
}

export type PropertyRequest = {
  id: string;
  want: string;
  category: string | null;
  location: string;
  budget_min: number | string | null;
  budget_max: number | string;
  bedrooms: number | null;
  note: string | null;
  name: string;
  phone: string | null;
  email: string | null;
  status: string;
  created_at: string;
};

export type PhotoFlagCount = { property_id: string; strong_flags: number; any_flags: number; photos: number };

/** How many photos per listing carry AI or editing markers (admin_photo_flags view: admins see all, listers only their own). */
export function useAdminPhotoFlags(enabled: boolean) {
  return useAdminQuery<PhotoFlagCount[]>(["photo-flags"], "/rest/v1/admin_photo_flags?select=property_id,strong_flags,any_flags,photos", enabled);
}

export function useAdminPropertyRequests(enabled: boolean) {
  return useAdminQuery<PropertyRequest[]>(["property-requests"], "/rest/v1/property_requests?select=*&order=created_at.desc&limit=200", enabled);
}

export function useAdminActivity(enabled: boolean) {
  return useAdminQuery<ActivityLog[]>(["activity"], "/rest/v1/activity_logs?select=*&order=created_at.desc&limit=150", enabled);
}

export function useListingEvidence(propertyId: string | null) {
  const docs = useAdminQuery<DocRow[]>(
    ["docs", propertyId],
    propertyId ? `/rest/v1/property_documents?property_id=eq.${propertyId}&select=id,doc_type,storage_path,created_at&order=created_at.asc` : null,
    Boolean(propertyId),
  );
  const dups = useAdminQuery<DuplicateReport[]>(
    ["dups", propertyId],
    propertyId ? `/rest/v1/duplicate_reports?property_id=eq.${propertyId}&status=eq.open&select=*&order=created_at.desc` : null,
    Boolean(propertyId),
  );
  const matchedIds = (dups.data ?? []).map((d) => d.matched_property_id);
  const matches = useAdminQuery<ListingRow[]>(
    ["dup-matches", matchedIds.join(",")],
    matchedIds.length > 0 ? `/rest/v1/properties?id=in.(${matchedIds.join(",")})&select=*` : null,
    matchedIds.length > 0,
  );
  const matchedDocs = useAdminQuery<(DocRow & { property_id: string })[]>(
    ["dup-match-docs", matchedIds.join(",")],
    matchedIds.length > 0 ? `/rest/v1/property_documents?property_id=in.(${matchedIds.join(",")})&select=id,property_id,doc_type,storage_path,created_at` : null,
    matchedIds.length > 0,
  );
  const photos = useAdminQuery<PhotoCheck[]>(
    ["photo-checks", propertyId],
    propertyId ? `/rest/v1/property_photos?property_id=eq.${propertyId}&select=id,url,slot,exif_distance_m,device_distance_m,device_accuracy_m,exif_taken_at,meta_flags,meta_software&order=created_at.asc` : null,
    Boolean(propertyId),
  );
  return { docs, dups, matches, matchedDocs, photos };
}

/** Short-lived link to a private ownership document. Only admins and the owner can request one. */
export async function signedDocumentUrl(path: string, token: string): Promise<string> {
  const res = await supabaseRest<{ signedURL: string }>(`/storage/v1/object/sign/property-documents/${path}`, {
    method: "POST",
    token,
    body: { expiresIn: 120 },
  });
  return `${supabaseConfig.url}/storage/v1${res.signedURL}`;
}

