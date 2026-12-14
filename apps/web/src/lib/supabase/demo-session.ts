/**
 * The pretend sign-in, used until Supabase is set up. A cookie only says
 * "signed in": there is no account and nothing secret in it.
 */
export const DEMO_COOKIE = "atom-demo-signed-in";

const MONTH = 60 * 60 * 24 * 30;

export function startDemoSession() {
  document.cookie = `${DEMO_COOKIE}=1; path=/; max-age=${MONTH}; samesite=lax`;
}

export function endDemoSession() {
  document.cookie = `${DEMO_COOKIE}=; path=/; max-age=0; samesite=lax`;
}
