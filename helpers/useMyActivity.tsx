import { useQuery } from "@tanstack/react-query";
import { useAuth } from "./useAuth";
import { supabaseRest } from "./supabaseRest";

export type MyInquiry = {
  id: string;
  property_id: string;
  message: string;
  status: string;
  created_at: string;
  propertyTitle: string;
  propertySlug: string | null;
};

export type MyInspection = {
  id: string;
  property_id: string;
  preferred_at: string;
  note: string | null;
  status: string;
  created_at: string;
  propertyTitle: string;
  propertySlug: string | null;
};

type Titles = Record<string, { title: string; slug: string }>;

async function titlesFor(ids: string[]): Promise<Titles> {
  if (ids.length === 0) return {};
  const list = [...new Set(ids)].join(",");
  const rows = await supabaseRest<{ id: string; title: string; slug: string }[]>(
    `/rest/v1/properties?id=in.(${list})&select=id,title,slug`,
  );
  return Object.fromEntries(rows.map((r) => [r.id, { title: r.title, slug: r.slug }]));
}

/** The signed-in user's own inquiries and inspection requests. */
export function useMyActivity() {
  const { user, getToken } = useAuth();
  return useQuery({
    queryKey: ["my-activity", user?.id ?? null],
    enabled: Boolean(user),
    queryFn: async () => {
      const token = await getToken();
      const [inq, insp] = await Promise.all([
        supabaseRest<Omit<MyInquiry, "propertyTitle" | "propertySlug">[]>(
          `/rest/v1/inquiries?user_id=eq.${user!.id}&select=id,property_id,message,status,created_at&order=created_at.desc&limit=50`,
          { token },
        ),
        supabaseRest<Omit<MyInspection, "propertyTitle" | "propertySlug">[]>(
          `/rest/v1/inspection_requests?user_id=eq.${user!.id}&select=id,property_id,preferred_at,note,status,created_at&order=created_at.desc&limit=50`,
          { token },
        ),
      ]);
      const titles = await titlesFor([...inq.map((r) => r.property_id), ...insp.map((r) => r.property_id)]);
      const name = (id: string) => titles[id]?.title ?? "Property no longer listed";
      const slug = (id: string) => titles[id]?.slug ?? null;
      return {
        inquiries: inq.map((r) => ({ ...r, propertyTitle: name(r.property_id), propertySlug: slug(r.property_id) })) as MyInquiry[],
        inspections: insp.map((r) => ({ ...r, propertyTitle: name(r.property_id), propertySlug: slug(r.property_id) })) as MyInspection[],
      };
    },
  });
}

