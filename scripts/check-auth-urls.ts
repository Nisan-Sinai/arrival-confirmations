import { config as loadEnv } from 'dotenv';

/**
 * Tells you whether Supabase will honour a redirect back to your site.
 *
 * The failure this diagnoses is silent by design: if `redirect_to` is not in the
 * project's allowlist, Supabase does not reject it — it quietly substitutes the Site
 * URL. So a recovery email is sent, the link is valid, and the user lands somewhere
 * that is not your application, with nothing in any log to explain it. That is exactly
 * how password recovery failed here: Site URL was still `http://localhost:3000`.
 *
 * Sends a deliberately invalid token for each callback and checks the exact destination. The
 * token is meant to fail; the destination is the answer.
 *
 *   pnpm check:auth-urls                       # uses .env.local
 *   pnpm check:auth-urls https://your-site     # checks a specific origin
 */

loadEnv({ path: '.env.local', quiet: true });

function projectRef(supabaseUrl: string | undefined): string | null {
  if (supabaseUrl === undefined) return null;
  return /https?:\/\/([a-z]{20})\.supabase\.co/.exec(supabaseUrl)?.[1] ?? null;
}

async function checkRedirect(ref: string, target: URL): Promise<boolean> {
  const url = new URL('/auth/v1/verify', `https://${ref}.supabase.co`);
  url.search = new URLSearchParams({
    token: 'bogus',
    type: 'recovery',
    redirect_to: target.href,
  }).toString();

  const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(15_000) });
  // The expected token error is in the fragment, which is irrelevant to the allowlist.
  const landed = (response.headers.get('location') ?? '').split('#')[0] ?? '';
  console.log(`Supabase: ${target.href} → ${landed || '(אין הפניה)'}`);
  return landed === target.href;
}

async function main(): Promise<void> {
  const ref = projectRef(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const origin = process.argv[2] ?? process.env.NEXT_PUBLIC_SITE_URL;

  if (ref === null) {
    console.error('לא הצלחתי לזהות את מזהה הפרויקט מ-NEXT_PUBLIC_SUPABASE_URL.');
    process.exitCode = 2;
    return;
  }
  if (origin === undefined || origin === '') {
    console.error('העבירו כתובת אתר, או הגדירו NEXT_PUBLIC_SITE_URL.');
    process.exitCode = 2;
    return;
  }

  const callbacks = [
    new URL('/auth/callback?next=/reset-password', origin),
    new URL('/auth/google/callback?locale=he', origin),
    new URL('/auth/google/preview?host=preview.vercel.app&locale=he&sig=0', origin),
  ];
  const results = await Promise.all(callbacks.map((target) => checkRedirect(ref, target)));
  if (results.every(Boolean)) {
    console.log('✅ כתובות החזרה לאיפוס סיסמה ולכניסה עם Google תקינות.');
    return;
  }

  console.error('❌ יש להוסיף את כתובות החזרה לרשימת ההפניות המותרות ב-Supabase.');
  process.exitCode = 1;
}

// `void main()` rather than top-level await: tsx compiles this to CJS, where a
// top-level await is a build error rather than a runtime one.
void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'הבדיקה נכשלה');
  process.exitCode = 1;
});
