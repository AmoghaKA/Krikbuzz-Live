import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Signed-in users must not reach the landing page; send them to the match centre
 * before the landing page is rendered. The client-side guard covers client transitions.
 */
export function proxy(request: NextRequest) {
  if (request.cookies.get("krikbuzz_session")?.value === "1") {
    return NextResponse.redirect(new URL("/match", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: "/",
};
