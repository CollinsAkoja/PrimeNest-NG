import { useCallback, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "./useAuth";
import { supabaseRest } from "./supabaseRest";
import { toast } from "./toast";

/** Favourites saved to the signed-in user's account. Signed-out users are sent to log in. */
export function useFavourites() {
  const { user, getToken } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const key = useMemo(() => ["favourites", user?.id ?? null], [user?.id]);

  const query = useQuery({
    queryKey: key,
    enabled: Boolean(user),
    queryFn: async () => {
      const token = await getToken();
      const rows = await supabaseRest<{ property_id: string }[]>("/rest/v1/favourites?select=property_id", { token });
      return rows.map((r) => r.property_id);
    },
  });

  const mutation = useMutation({
    mutationFn: async ({ id, save }: { id: string; save: boolean }) => {
      const token = await getToken();
      if (!token || !user) throw new Error("Please sign in again.");
      if (save) {
        await supabaseRest("/rest/v1/favourites?on_conflict=user_id,property_id", {
          method: "POST",
          token,
          body: { user_id: user.id, property_id: id },
          prefer: "resolution=ignore-duplicates,return=minimal",
        });
      } else {
        await supabaseRest(`/rest/v1/favourites?property_id=eq.${encodeURIComponent(id)}`, { method: "DELETE", token });
      }
    },
    onMutate: async ({ id, save }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<string[]>(key) ?? [];
      queryClient.setQueryData<string[]>(key, save ? [...new Set([...previous, id])] : previous.filter((x) => x !== id));
      return { previous };
    },
    onError: (_e, _v, ctx) => {
      if (ctx) queryClient.setQueryData(key, ctx.previous);
      toast.error("Couldn't update your favourites. Please try again.");
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: key });
      void queryClient.invalidateQueries({ queryKey: ["my-saved"] });
    },
  });

  const ids = useMemo(() => new Set(query.data ?? []), [query.data]);

  const toggle = useCallback(
    (propertyId: string) => {
      if (!user) {
        toast("Sign in to save properties to your account.");
        navigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
        return;
      }
      mutation.mutate({ id: propertyId, save: !ids.has(propertyId) });
    },
    [user, ids, mutation, navigate, location.pathname, location.search],
  );

  return { isSaved: (id: string) => ids.has(id), toggle, ids: query.data ?? [], isLoading: query.isLoading };
}

