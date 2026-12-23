import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../config/env";

export type UserRole = "fan" | "admin" | "scorer";

export interface AuthTokenPayload {
  sub: string;
  email: string;
  role: UserRole;
  name: string;
}

export function signAuthToken(payload: AuthTokenPayload): string {
  const options: SignOptions = {
    expiresIn: env.jwt.expiresIn as SignOptions["expiresIn"],
  };
  return jwt.sign(payload, env.jwt.secret, options);
}

export function verifyAuthToken(token: string): AuthTokenPayload {
  const decoded = jwt.verify(token, env.jwt.secret);
  if (typeof decoded !== "object" || decoded === null) {
    throw new Error("Invalid token payload");
  }
  const { sub, email, role, name } = decoded as Record<string, unknown>;
  if (
    typeof sub !== "string" ||
    typeof email !== "string" ||
    typeof name !== "string" ||
    (role !== "fan" && role !== "admin" && role !== "scorer")
  ) {
    throw new Error("Invalid token payload");
  }
  return { sub, email, role, name };
}
