import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { safeNextPath } from "@/lib/supabase/next-path";
import { supabaseSettings } from "@/lib/supabase/settings";

/**
 * Where the email link and Google send the user back. Swaps the code for a
 * session, then opens the page they wanted.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const next = safeNextPath(searchParams.get("next"));
  const code = searchParams.get("code");

  if (supabaseSettings && code) {
    const store = await cookies();
    const supabase = createServerClient(supabaseSettings.url, supabaseSettings.key, {
      cookies: {
        getAll: () => store.getAll(),
        setAll: (list) => list.forEach(({ name, value, options }) => store.set(name, value, options)),
      },
    });
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, request.url));
  }

  // Supabase says why, for example when the link is too old or was used already.
  const problem = searchParams.get("error_code") === "otp_expired" ? "expired" : "link";
  const signIn = new URL("/sign-in", request.url);
  signIn.searchParams.set("problem", problem);
  signIn.searchParams.set("next", next);
  return NextResponse.redirect(signIn);
}
