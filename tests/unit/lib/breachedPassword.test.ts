import { afterEach, describe, expect, it, vi } from 'vitest';

import { isBreachedPassword } from '@/lib/server/breachedPassword';

// SHA-1 of "password", split where the service splits it.
const PREFIX = '5BAA6';
const SUFFIX = '1E4C9B93F3F0682250B6CF8331B7EE68FD8';

const answerWith = (body: string, status = 200) =>
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(body, { status }));

afterEach(() => vi.restoreAllMocks());

describe('a leaked password', () => {
  it('is found, and only five characters of its hash are sent', async () => {
    const request = answerWith(`0018A45C4D1DEF81644B54AB7F969B88D65:1\r\n${SUFFIX}:9545824`);

    expect(await isBreachedPassword('password')).toBe(true);
    const [address, options] = request.mock.calls[0]!;
    expect(address).toBe(`https://api.pwnedpasswords.com/range/${PREFIX}`);
    expect(JSON.stringify([address, options])).not.toContain(SUFFIX);
  });

  it('is not found when the list has others, or only a row of the padding', async () => {
    answerWith(`0018A45C4D1DEF81644B54AB7F969B88D65:1\r\n${SUFFIX}:0`);
    expect(await isBreachedPassword('password')).toBe(false);
  });

  it('never holds up a person when the service does not answer', async () => {
    answerWith('', 503);
    expect(await isBreachedPassword('password')).toBe(false);

    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('timeout'));
    expect(await isBreachedPassword('password')).toBe(false);
  });
});
