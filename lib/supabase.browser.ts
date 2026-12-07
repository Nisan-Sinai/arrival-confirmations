import { createBrowserClient } from '@supabase/ssr';

import { clientEnv } from '@/lib/env.client';
import type { Database } from '@/types/database.types';

/**
 * A Supabase client for the browser (§4.5).
 *
 * Starts OAuth with a PKCE verifier cookie and completes authentication links whose
 * tokens arrive in the URL fragment. Application data goes through server clients.
 *
 * `createBrowserClient` rather than `createClient`: it writes the session to cookies in
 * the format `@supabase/ssr` reads on the server, so a session established here is
 * visible to the next server render. `createClient` would put it in localStorage, where
 * no Server Component could ever find it, and the user would appear signed out the
 * moment they navigated.
 */
export function createClientSideClient() {
  return createBrowserClient<Database>(
    clientEnv.NEXT_PUBLIC_SUPABASE_URL,
    clientEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}
