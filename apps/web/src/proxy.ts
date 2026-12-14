import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { DEMO_COOKIE } from "@/lib/supabase/demo-session";
import { safeNextPath } from "@/lib/supabase/next-path";
import { supabaseSettings } from "@/lib/supabase/settings";

/**
 * Runs before the landing page, a conversation or the sign-in page opens. Keeps the user signed
 * in, sends everyone else to sign in, and sends signed-in users past the
 * sign-in page. The landing page is open to everyone. The pretend sign-in works the same way, with its own cookie.
 *
 * This is only a signpost. The engine and the database have to check who is
 * asking as well.
 */
export async function proxy(request: NextRequest) {
  if (!supabaseSettings) {
    return route(request, NextResponse.next(), request.cookies.has(DEMO_COOKIE));
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(supabaseSettings.url, supabaseSettings.key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      // A renewed session has to reach both this page and the browser.
      setAll(cookies, headers) {
        for (const { name, value } of cookies) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookies) response.cookies.set(name, value, options);
        for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  return route(request, response, !!data?.claims);
}

function route(request: NextRequest, response: NextResponse, isSignedIn: boolean) {
  const { pathname, search, searchParams } = request.nextUrl;

  // Pages only for people who aren't signed in yet.
  if (pathname === "/sign-in" || pathname === "/sign-up") {
    if (!isSignedIn) return response;
    return NextResponse.redirect(new URL(safeNextPath(searchParams.get("next")), request.url));
  }
  // Everyone starts on the landing page, signed in or not. Its buttons lead on
  // to sign-in, which sends signed-in users straight to their chats.
  if (pathname === "/" || OPEN_TO_ALL.has(pathname)) return response;
  if (isSignedIn) return response;

  // Come back to this page after signing in.
  const signIn = new URL("/sign-in", request.url);
  signIn.searchParams.set("next", pathname + search);
  return NextResponse.redirect(signIn);
}

/** Account help works whether or not someone is signed in. */
const OPEN_TO_ALL = new Set(["/verify-email", "/forgot-password", "/reset-password", "/recover"]);

export const config = {
  matcher: [
    "/",
    "/c/:path*",
    "/settings/:path*",
    "/sign-in",
    "/sign-up",
    "/verify-email",
    "/forgot-password",
    "/reset-password",
    "/recover",
  ],
};
