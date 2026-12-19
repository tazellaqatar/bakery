import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@bakery/shared";

let cached: SupabaseClient<Database> | null = null;

/**
 * Server-only Supabase client using the service role key.
 * Returns null when Supabase is not configured, so the app keeps
 * working with its local stores.
 */
export function getSupabaseAdmin(): SupabaseClient<Database> | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  if (!cached) {
    cached = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cached;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}
