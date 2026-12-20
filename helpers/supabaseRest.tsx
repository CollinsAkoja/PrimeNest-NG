import { supabaseConfig } from "./supabaseConfig";

export class SupabaseError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

type Options = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  /** The signed-in user's access token. Leave out for anonymous requests. */
  token?: string | null;
  prefer?: string;
};

/** Authenticated-capable call to Supabase (REST, RPC and Auth endpoints). */
export async function supabaseRest<T = unknown>(path: string, options: Options = {}): Promise<T> {
  const headers: Record<string, string> = { apikey: supabaseConfig.publishableKey };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.prefer) headers.Prefer = options.prefer;

  const res = await fetch(`${supabaseConfig.url}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await res.text();
  let json: unknown = undefined;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      /* non-JSON body */
    }
  }
  if (!res.ok) {
    const e = (json ?? {}) as Record<string, unknown>;
    const message = String(e.msg ?? e.message ?? e.error_description ?? e.error ?? `Request failed (${res.status})`);
    throw new SupabaseError(message, res.status);
  }
  return json as T;
}

