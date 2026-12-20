import { createContext } from "react";

export type AccountRole = "user" | "agent" | "owner" | "admin";

export type AuthUser = { id: string; email: string };

export type Profile = {
  id: string;
  full_name: string;
  phone: string | null;
  avatar_url: string | null;
  company: string | null;
  role: AccountRole;
};

export type SignUpInput = {
  email: string;
  password: string;
  fullName: string;
  phone: string;
  role: "user" | "agent" | "owner";
};

export type AuthContextValue = {
  user: AuthUser | null;
  profile: Profile | null;
  /** True until the saved session has been checked on first load. */
  loading: boolean;
  /** True while the user arrived from a password-reset email link. */
  recovering: boolean;
  /** Set when an email link was expired or invalid. */
  linkError: string | null;
  /** Returns a valid access token (refreshing it if needed), or null when signed out. */
  getToken: () => Promise<string | null>;
  signIn: (email: string, password: string) => Promise<void>;
  /** Resolves true when the user must confirm their email before signing in. */
  signUp: (input: SignUpInput) => Promise<{ needsConfirmation: boolean }>;
  signOut: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  setNewPassword: (password: string) => Promise<void>;
  /** Re-reads the profile, for example after an upgrade to agent or owner. */
  refreshProfile: () => Promise<void>;
  updateProfile: (patch: Partial<Pick<Profile, "full_name" | "phone" | "company">>) => Promise<void>;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

