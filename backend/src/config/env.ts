import dotenv from "dotenv";

dotenv.config();

function requireEnv(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === "") {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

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
  corsOrigin: parseCorsOrigin(process.env.CORS_ORIGIN ?? "http://localhost:3000"),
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
  // PORT must be a valid number in all environments.
  if (!Number.isFinite(env.port) || env.port <= 0) {
    throw new Error("PORT must be a positive number");
  }

  if (env.isProduction) {
    // In production, require real service configuration.
    requireEnv("SUPABASE_URL");
    requireEnv("SUPABASE_ANON_KEY");
    requireEnv("GEMINI_API_KEY");
  }
}
