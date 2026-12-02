import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

const PUBLIC_PATHS = ["/login", "/auth/callback", "/join", "/privacy", "/terms"];

export async function middleware(request: NextRequest) {
  const { response, user, needsMfa } = await updateSession(request);
  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.some((p) => path === p || path.startsWith(p + "/"));

  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  // Prihlásený bez overenia 2FA kódu smie len na /mfa (a odhlásenie cez /login)
  if (user && needsMfa && path !== "/mfa" && path !== "/login" && path !== "/privacy" && path !== "/terms") {
    const url = request.nextUrl.clone();
    url.pathname = "/mfa";
    url.search = "";
    return NextResponse.redirect(url);
  }
  if (user && !needsMfa && path === "/mfa") {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }
  if (user && !needsMfa && path === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png|manifest.webmanifest|sw.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
