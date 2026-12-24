export type UserRole = "fan" | "scorer" | "admin";

export interface AuthUserPayload {
  sub: string;
  email: string;
  role: UserRole;
  name: string;
}
