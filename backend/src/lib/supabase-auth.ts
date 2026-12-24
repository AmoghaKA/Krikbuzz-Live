import { getSupabaseAdminClient, getSupabaseClient } from "./supabase";

export interface SupabaseAuthIdentity {
  id: string;
  email: string;
  name: string;
}

/** Verifies a Supabase access token against Supabase Auth (source of truth). */
export async function verifySupabaseAccessToken(
  token: string
): Promise<SupabaseAuthIdentity | null> {
  const client = getSupabaseClient() ?? getSupabaseAdminClient();
  if (!client) return null;

  try {
    const { data, error } = await client.auth.getUser(token);
    if (error || !data.user) return null;
    const metadataName = data.user.user_metadata?.name;
    return {
      id: data.user.id,
      email: data.user.email ?? "",
      name: typeof metadataName === "string" && metadataName.trim() ? metadataName.trim() : (data.user.email?.split("@")[0] ?? "Fan"),
    };
  } catch (err) {
    console.warn("[supabase-auth] token verification failed:", err instanceof Error ? err.message : err);
    return null;
  }
}

/** Signs in with Supabase Auth and returns a real Supabase session (no email sent). */
export async function signInSupabaseUser(email: string, password: string) {
  const admin = getSupabaseAdminClient();
  if (!admin) return null;
  const { data, error } = await admin.auth.signInWithPassword({ email, password });
  if (error || !data.session) return null;
  return data.session;
}
