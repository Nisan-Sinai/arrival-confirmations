import { createHmac, timingSafeEqual } from 'node:crypto';

type Env = Record<string, string | undefined>;

/**
 * Google sign-in from a deployment's own address (a branch preview, or one build of main).
 *
 * Supabase returns only to addresses on its list, and those addresses are new every time.
 * A wildcard on vercel.app could match a stranger's site, so sign-in returns to the main
 * site, which passes the result on. It does so only for a host signed with a secret that
 * our own Vercel deployments share. Without PREVIEW_SIGN_IN_SECRET nothing changes.
 */
const RELAY_PATH = '/auth/google/preview';
const RETURN_PATH = '/auth/google/callback';
const FALLBACK_PATH = '/login?error=auth';

function sign(host: string, secret: string): string {
  return createHmac('sha256', secret).update(host).digest('hex');
}

/** At build time: the return address to use on each of this deployment's own hosts. */
export function previewReturnAddresses(env: Env): Record<string, string> {
  const secret = env.PREVIEW_SIGN_IN_SECRET;
  const mainHost = env.VERCEL_PROJECT_PRODUCTION_URL;
  if (!secret || !mainHost) return {};

  const addresses: Record<string, string> = {};
  for (const host of [env.VERCEL_URL, env.VERCEL_BRANCH_URL]) {
    if (!host || host === mainHost) continue;
    const address = new URL(RELAY_PATH, `https://${mainHost}`);
    address.searchParams.set('host', host);
    address.searchParams.set('sig', sign(host, secret));
    addresses[host] = address.href;
  }
  return addresses;
}

/**
 * On the main site: where to pass the sign-in result. Browsers keep the part after "#"
 * across the redirect, so results that Supabase puts there arrive as well.
 */
export function previewReturnTarget(requestUrl: string, env: Env): string {
  const url = new URL(requestUrl);
  const host = url.searchParams.get('host') ?? '';
  const given = Buffer.from(url.searchParams.get('sig') ?? '');
  const secret = env.PREVIEW_SIGN_IN_SECRET;
  if (!secret) return new URL(FALLBACK_PATH, url.origin).href;

  const expected = Buffer.from(sign(host, secret));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return new URL(FALLBACK_PATH, url.origin).href;
  }

  const target = new URL(RETURN_PATH, `https://${host}`);
  url.searchParams.delete('host');
  url.searchParams.delete('sig');
  target.search = url.searchParams.toString();
  return target.href;
}
