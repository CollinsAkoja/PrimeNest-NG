import { useQuery } from "@tanstack/react-query";
import { useAuth } from "./useAuth";
import { supabaseRest } from "./supabaseRest";

export type OwnerStats = {
  per_property: { id: string; title: string; views: number; inquiries: number; inspections: number; favourites: number }[];
  inquiries_by_day: { day: string; count: number }[];
};

export function useOwnerStats(enabled: boolean) {
  const { user, getToken } = useAuth();
  return useQuery({
    queryKey: ["owner-stats", user?.id ?? null],
    enabled: Boolean(user) && enabled,
    queryFn: async () => {
      const token = await getToken();
      return supabaseRest<OwnerStats>("/rest/v1/rpc/owner_dashboard_stats", { method: "POST", token, body: {} });
    },
  });
}

