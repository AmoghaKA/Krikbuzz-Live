import { pool } from "../db/pool";
import type { SupabaseAuthIdentity } from "../lib/supabase-auth";
import type { UserRole } from "../types/user";

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

/**
 * Reads the application profile for a Supabase Auth identity.
 * Normally created automatically by the on_auth_user_created DB trigger;
 * the insert is a defensive fallback if the trigger is not installed.
 * Role is always read from PostgreSQL, never from client/token claims.
 */
export async function getOrCreateUserProfile(
  identity: SupabaseAuthIdentity
): Promise<UserProfile | null> {
  // Role is intentionally omitted: DB default is 'fan'.
  await pool.query(
    `insert into public.users (id, name, email)
     values ($1, $2, $3)
     on conflict (id) do nothing`,
    [identity.id, identity.name.slice(0, 100) || "Fan", identity.email]
  );

  const result = await pool.query<UserProfile>(
    "select id, name, email, role from public.users where id = $1 limit 1",
    [identity.id]
  );
  return result.rows[0] ?? null;
}
