import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AuthContext, type AuthContextValue, type AuthUser, type Profile, type SignUpInput } from "../helpers/authContext";
import { supabaseRest, SupabaseError } from "../helpers/supabaseRest";

const STORAGE_KEY = "primenest.session";
const PROFILE_COLUMNS = "id,full_name,phone,avatar_url,company,role";

type Session = {
  access_token: string;
  refresh_token: string;
  /** Unix seconds */
  expires_at: number;
  user: AuthUser;
};

type TokenResponse = {
  access_token: string;
  refresh_token: string;
  expires_at?: number;
  expires_in?: number;
  user: { id: string; email?: string };
};

const nowSeconds = () => Math.floor(Date.now() / 1000);

function readStored(): Session | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Session;
    if (typeof s?.access_token === "string" && typeof s?.refresh_token === "string" && typeof s?.user?.id === "string") return s;
  } catch {
    /* storage unavailable or corrupt */
  }
  return null;
}

function writeStored(session: Session | null) {
  try {
    if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage unavailable: the session then lasts until the tab closes */
  }
}

function toSession(r: TokenResponse): Session {
  return {
    access_token: r.access_token,
    refresh_token: r.refresh_token,
    expires_at: r.expires_at ?? nowSeconds() + (r.expires_in ?? 3600),
    user: { id: r.user.id, email: r.user.email ?? "" },
  };
}

function friendlyAuthError(e: unknown): Error {
  const msg = e instanceof Error ? e.message : "Something went wrong";
  if (/invalid login credentials/i.test(msg)) return new Error("That email and password don't match. Please try again.");
  if (/email not confirmed/i.test(msg)) return new Error("Please confirm your email first. Check your inbox for the confirmation link.");
  if (/rate limit|too many/i.test(msg)) return new Error("Too many attempts. Please wait a few minutes and try again.");
  if (e instanceof TypeError) return new Error("Can't reach the server. Check your internet connection and try again.");
  return e instanceof Error ? e : new Error(msg);
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const queryClient = useQueryClient();
  const sessionRef = useRef<Session | null>(null);
  const refreshing = useRef<Promise<string | null> | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [recovering, setRecovering] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);

  const loadProfile = useCallback(async (session: Session) => {
    try {
      const rows = await supabaseRest<Profile[]>(
        `/rest/v1/profiles?id=eq.${session.user.id}&select=${PROFILE_COLUMNS}`,
        { token: session.access_token },
      );
      setProfile(rows[0] ?? null);
    } catch {
      setProfile(null);
    }
  }, []);

  const applySession = useCallback(
    (session: Session | null) => {
      sessionRef.current = session;
      writeStored(session);
      setUser(session ? session.user : null);
      if (session) void loadProfile(session);
      else {
        setProfile(null);
        queryClient.removeQueries({ queryKey: ["favourites"] });
        queryClient.removeQueries({ queryKey: ["my-activity"] });
      }
    },
    [loadProfile, queryClient],
  );

  const getToken = useCallback(async (): Promise<string | null> => {
    const s = sessionRef.current;
    if (!s) return null;
    if (s.expires_at - nowSeconds() > 60) return s.access_token;
    if (!refreshing.current) {
      refreshing.current = (async () => {
        try {
          const r = await supabaseRest<TokenResponse>("/auth/v1/token?grant_type=refresh_token", {
            method: "POST",
            body: { refresh_token: s.refresh_token },
          });
          const next = toSession(r);
          sessionRef.current = next;
          writeStored(next);
          return next.access_token;
        } catch (e) {
          // A rejected refresh token means the session is over. A network failure does not.
          if (e instanceof SupabaseError && e.status >= 400 && e.status < 500) {
            applySession(null);
            return null;
          }
          return s.expires_at > nowSeconds() ? s.access_token : null;
        } finally {
          refreshing.current = null;
        }
      })();
    }
    return refreshing.current;
  }, [applySession]);

  // First load: restore the saved session, or adopt tokens from an email link.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const accessToken = hash.get("access_token");
      const refreshToken = hash.get("refresh_token");
      const linkType = hash.get("type");
      const linkProblem = hash.get("error_description");

      if (linkProblem) {
        setLinkError(linkProblem.replace(/\+/g, " "));
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
      } else if (accessToken && refreshToken) {
        try {
          const u = await supabaseRest<{ id: string; email?: string }>("/auth/v1/user", { token: accessToken });
          const expiresAt = Number(hash.get("expires_at")) || nowSeconds() + Number(hash.get("expires_in") || 3600);
          if (!cancelled) {
            applySession({
              access_token: accessToken,
              refresh_token: refreshToken,
              expires_at: expiresAt,
              user: { id: u.id, email: u.email ?? "" },
            });
            if (linkType === "recovery") setRecovering(true);
          }
        } catch {
          if (!cancelled) setLinkError("This link has expired or was already used. Please request a new one.");
        }
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
      } else {
        const stored = readStored();
        if (stored) {
          sessionRef.current = stored;
          setUser(stored.user);
          const token = await getToken();
          if (!cancelled && token && sessionRef.current) void loadProfile(sessionRef.current);
        }
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep several tabs in step (sign in or out in one tab).
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY) return;
      const s = readStored();
      sessionRef.current = s;
      setUser(s ? s.user : null);
      if (s) void loadProfile(s);
      else setProfile(null);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [loadProfile]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      try {
        const r = await supabaseRest<TokenResponse>("/auth/v1/token?grant_type=password", {
          method: "POST",
          body: { email: email.trim(), password },
        });
        applySession(toSession(r));
      } catch (e) {
        throw friendlyAuthError(e);
      }
    },
    [applySession],
  );

  const signUp = useCallback(
    async (input: SignUpInput) => {
      try {
        const r = await supabaseRest<Partial<TokenResponse>>(
          `/auth/v1/signup?redirect_to=${encodeURIComponent(`${window.location.origin}/login`)}`,
          {
            method: "POST",
            body: {
              email: input.email.trim(),
              password: input.password,
              data: { full_name: input.fullName.trim(), phone: input.phone.trim(), role: input.role },
            },
          },
        );
        if (r.access_token && r.refresh_token && r.user) {
          applySession(toSession(r as TokenResponse));
          return { needsConfirmation: false };
        }
        return { needsConfirmation: true };
      } catch (e) {
        throw friendlyAuthError(e);
      }
    },
    [applySession],
  );

  const signOut = useCallback(async () => {
    const token = sessionRef.current?.access_token;
    applySession(null);
    setRecovering(false);
    if (token) {
      try {
        await supabaseRest("/auth/v1/logout", { method: "POST", token });
      } catch {
        /* already signed out locally */
      }
    }
  }, [applySession]);

  const sendPasswordReset = useCallback(async (email: string) => {
    try {
      await supabaseRest(`/auth/v1/recover?redirect_to=${encodeURIComponent(`${window.location.origin}/reset-password`)}`, {
        method: "POST",
        body: { email: email.trim() },
      });
    } catch (e) {
      throw friendlyAuthError(e);
    }
  }, []);

  const setNewPassword = useCallback(
    async (password: string) => {
      const token = await getToken();
      if (!token) throw new Error("Your reset link has expired. Please request a new one.");
      try {
        await supabaseRest("/auth/v1/user", { method: "PUT", token, body: { password } });
        setRecovering(false);
      } catch (e) {
        throw friendlyAuthError(e);
      }
    },
    [getToken],
  );

  const updateProfile = useCallback(
    async (patch: Partial<Pick<Profile, "full_name" | "phone" | "company">>) => {
      const token = await getToken();
      const s = sessionRef.current;
      if (!token || !s) throw new Error("Please sign in again.");
      const rows = await supabaseRest<Profile[]>(`/rest/v1/profiles?id=eq.${s.user.id}&select=${PROFILE_COLUMNS}`, {
        method: "PATCH",
        token,
        body: patch,
        prefer: "return=representation",
      });
      if (rows[0]) setProfile(rows[0]);
    },
    [getToken],
  );

  const refreshProfile = useCallback(async () => {
    await getToken();
    if (sessionRef.current) await loadProfile(sessionRef.current);
  }, [getToken, loadProfile]);

  const value = useMemo<AuthContextValue>(
    () => ({ user, profile, loading, recovering, linkError, getToken, signIn, signUp, signOut, sendPasswordReset, setNewPassword, refreshProfile, updateProfile }),
    [user, profile, loading, recovering, linkError, getToken, signIn, signUp, signOut, sendPasswordReset, setNewPassword, refreshProfile, updateProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

