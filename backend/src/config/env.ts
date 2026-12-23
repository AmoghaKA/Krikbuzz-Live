import dotenv from "dotenv";

dotenv.config();

function parseCorsOrigin(value: string): string | string[] {
  const parts = value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) return "http://localhost:3000";
  return parts.length === 1 ? parts[0] : parts;
}

const nodeEnv = process.env.NODE_ENV ?? "development";

export const env = {
  nodeEnv,
  isProduction: nodeEnv === "production",
  port: Number(process.env.PORT ?? 4000),
  simulatorIntervalMs: Math.min(
    60000,
    Math.max(500, Number(process.env.SIMULATOR_INTERVAL_MS ?? 3000) || 3000)
  ),
  corsOrigin: parseCorsOrigin(process.env.CORS_ORIGIN ?? "http://localhost:3000"),
  databaseUrl: process.env.DATABASE_URL ?? "",
  jwt: {
    secret: process.env.JWT_SECRET ?? "dev-only-change-me-please-change-me-32chars",
    expiresIn: process.env.JWT_EXPIRES_IN ?? "7d",
  },
  supabase: {
    url: process.env.SUPABASE_URL ?? "",
    anonKey: process.env.SUPABASE_ANON_KEY ?? "",
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  },
  gemini: {
    apiKey: process.env.GEMINI_API_KEY ?? "",
    model: process.env.GEMINI_MODEL ?? "gemini-1.5-flash",
  },
};

/**
 * Validates environment for production. In development we allow placeholder
 * values so the server can boot before external services are configured.
 */
export function validateEnv(): void {
  if (!Number.isFinite(env.port) || env.port <= 0) {
    throw new Error("PORT must be a positive number");
  }

  if (env.isProduction) {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required in production");
    if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is required in production");
    if (env.jwt.secret.length < 32) throw new Error("JWT_SECRET must be at least 32 characters");
  }
}
