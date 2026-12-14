const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

/** Words in the example values, so a file nobody has filled in yet doesn't count. */
const PLACEHOLDER = /your-|replace|placeholder|example|xxx/i;

function isFilledIn(value: string | undefined): value is string {
  return !!value && !PLACEHOLDER.test(value);
}

/**
 * Null until both are set in `.env.local` with real values. Sign-in stays
 * pretend while it is null, so the website always works.
 */
export const supabaseSettings =
  isFilledIn(url) && isFilledIn(key) && URL.canParse(url) ? { url, key } : null;
