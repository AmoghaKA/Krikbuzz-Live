import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "../config/env";

/**
 * Returns a Supabase client when credentials are configured.
 * Returns null in local/dev setups where Supabase isn't configured yet,
 * so the server can still boot for initial development.
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (!env.supabase.url || !env.supabase.anonKey) {
    return null;
  }
  return createClient(env.supabase.url, env.supabase.anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export function getSupabaseAdminClient(): SupabaseClient | null {
  if (!env.supabase.url || !env.supabase.serviceRoleKey) {
    return null;
  }
  return createClient(env.supabase.url, env.supabase.serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
