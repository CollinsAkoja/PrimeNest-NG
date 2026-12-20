import { useQuery } from "@tanstack/react-query";
import { useAuth } from "./useAuth";
import { supabaseRest } from "./supabaseRest";

export type RequestStatus = "new" | "contacted" | "scheduled" | "completed" | "cancelled";

export type ListingInquiry = {
  id: string;
  property_id: string;
  name: string;
  email: string;
  phone: string | null;
  message: string;
  status: RequestStatus;
  created_at: string;
};

export type ListingInspection = {
  id: string;
  property_id: string;
  user_id: string;
  preferred_at: string;
  note: string | null;
  status: RequestStatus;
  created_at: string;
};

/** Inquiries and inspection requests received on the given listings. */
export function useListingRequests(propertyIds: string[]) {
  const { user, getToken } = useAuth();
  const list = [...propertyIds].sort().join(",");
  return useQuery({
    queryKey: ["listing-requests", user?.id ?? null, list],
    enabled: Boolean(user) && propertyIds.length > 0,
    queryFn: async () => {
      const token = await getToken();
      const [inquiries, inspections] = await Promise.all([
        supabaseRest<ListingInquiry[]>(
          `/rest/v1/inquiries?property_id=in.(${list})&select=id,property_id,name,email,phone,message,status,created_at&order=created_at.desc&limit=200`,
          { token },
        ),
        supabaseRest<ListingInspection[]>(
          `/rest/v1/inspection_requests?property_id=in.(${list})&select=id,property_id,user_id,preferred_at,note,status,created_at&order=created_at.desc&limit=200`,
          { token },
        ),
      ]);
      return { inquiries, inspections };
    },
  });
}

