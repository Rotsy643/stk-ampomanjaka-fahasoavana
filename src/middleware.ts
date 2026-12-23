import { NextResponse, NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { getSecret } from "@/lib/secret";


export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = req.cookies.get("stk_session")?.value;
  let authed = false;
  if (token) {
    try {
      await jwtVerify(token, getSecret());
      authed = true;
    } catch {}
  }
  if (pathname === "/login") {
    if (authed) return NextResponse.redirect(new URL("/", req.url));
    return NextResponse.next();
  }
  if (!authed) {
    return NextResponse.redirect(new URL("/login", req.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/chants/:path*", "/gestion/:path*", "/chat/:path*", "/instruments/:path*", "/mofonaina/:path*", "/membres/:path*", "/mediatheque/:path*", "/presence/:path*", "/agenda/:path*", "/profil", "/login"]
};
