import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session";

export async function middleware(request: NextRequest) {
  const user = await verifySessionToken(
    request.cookies.get(SESSION_COOKIE)?.value,
  );

  if (!user) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const pathname = request.nextUrl.pathname;
  if (
    (pathname === "/admin" || pathname.startsWith("/admin/")) &&
    user.role !== "admin"
  ) {
    return NextResponse.redirect(new URL("/forbidden", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/products/:path*",
    "/markets/:path*",
    "/packs/:path*",
    "/bundles/:path*",
    "/pricing/:path*",
    "/availability/:path*",
    "/families/:path*",
    "/variants/:path*",
    "/facets/:path*",
    "/admin/:path*",
    "/forbidden/:path*",
  ],
};
