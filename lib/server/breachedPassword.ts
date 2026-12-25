import 'server-only';

import { createHash } from 'node:crypto';

/** Long enough for an answer, short enough that nobody waits on somebody else's server. */
const TIMEOUT_MS = 1_500;

/**
 * Whether a password is on the public lists of leaked ones.
 *
 * Asked of Have I Been Pwned by the first five characters of the password's hash. It
 * answers with every leaked hash that begins that way, several hundred of them, and the
 * comparison is made here, so neither the password nor the account leaves this server.
 * Padding makes every answer about the same size. No answer counts as "not found": a
 * sign-up does not wait on a service that is down.
 */
export async function isBreachedPassword(password: string): Promise<boolean> {
  const hash = createHash('sha1').update(password).digest('hex').toUpperCase();
  const rest = hash.slice(5);
  try {
    const response = await fetch(`https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`, {
      headers: { 'Add-Padding': 'true' },
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return false;
    // `SUFFIX:COUNT` on each line. A row of the padding has a count of zero.
    return (await response.text())
      .split(/\r?\n/)
      .some((line) => line.startsWith(`${rest}:`) && line.slice(rest.length + 1) !== '0');
  } catch {
    return false;
  }
}
