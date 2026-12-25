import { beforeEach, describe, expect, it, vi } from 'vitest';

import { formOf } from '../../setup/fakeSupabase';

const auth = vi.hoisted(() => ({
  user: null as { factors?: { id: string; status: string }[] } | null,
  verify: vi.fn(),
  enroll: vi.fn(),
  unenroll: vi.fn(),
  limiter: vi.fn(),
}));

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/navigation', () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));
vi.mock('@/app/_lib/platformAdmin', () => ({
  assertPlatformOwner: () => Promise.resolve(auth.user),
}));
vi.mock('@/lib/server/supabase', () => ({
  createPrivilegedClient: () => ({ rpc: auth.limiter }),
  createUserClient: () =>
    Promise.resolve({
      auth: {
        getUser: () => Promise.resolve({ data: { user: auth.user } }),
        mfa: { challengeAndVerify: auth.verify, enroll: auth.enroll, unenroll: auth.unenroll },
      },
    }),
}));

const { giveSecondStepAction, startSecondStepAction, stopSecondStepAction } =
  await import('@/app/actions/twoStep');

const userWith = (...factors: { id: string; status: string }[]) => ({ id: 'owner', factors });
const on = userWith({ id: 'f1', status: 'verified' });
const pending = { factorId: 'f2', uri: 'otpauth://totp/x', secret: 'KEY' };

beforeEach(() => {
  vi.clearAllMocks();
  auth.user = on;
  auth.limiter.mockResolvedValue({ data: [{ allowed: true }], error: null });
  auth.verify.mockResolvedValue({ error: null });
  auth.unenroll.mockResolvedValue({ error: null });
  auth.enroll.mockResolvedValue({
    data: { id: 'f2', totp: { uri: pending.uri, secret: pending.secret } },
    error: null,
  });
});

describe('giving the code after signing in', () => {
  it('takes the code the way the app shows it, with a space', async () => {
    await expect(giveSecondStepAction({}, formOf({ code: '123 456' }))).rejects.toThrow(
      'redirect:/admin/events',
    );
    expect(auth.verify).toHaveBeenCalledWith({ factorId: 'f1', code: '123456' });
  });

  it('goes on to the new password when that is where it was asked', async () => {
    await expect(
      giveSecondStepAction({}, formOf({ code: '123456', next: 'reset' })),
    ).rejects.toThrow('redirect:/reset-password');
    await expect(
      giveSecondStepAction({}, formOf({ code: '123456', next: 'https://elsewhere.example' })),
    ).rejects.toThrow('redirect:/admin/events');
  });

  it('refuses a wrong code, and does not spend a try on what is not one', async () => {
    auth.verify.mockResolvedValue({ error: { code: 'mfa_verification_failed' } });
    expect((await giveSecondStepAction({}, formOf({ code: '123456' }))).message).toContain('שגוי');
    expect((await giveSecondStepAction({}, formOf({ code: '12' }))).message).toContain('שגוי');
    expect((await giveSecondStepAction({}, formOf({}))).message).toContain('שגוי');
    expect(auth.limiter).toHaveBeenCalledTimes(1);
  });

  it('stops asking the auth server after too many tries, or with no count of them', async () => {
    auth.limiter.mockResolvedValue({ data: [{ allowed: false }], error: null });
    expect((await giveSecondStepAction({}, formOf({ code: '123456' }))).message).toContain(
      'יותר מדי',
    );
    auth.limiter.mockResolvedValue({ data: null, error: { message: 'down' } });
    expect((await giveSecondStepAction({}, formOf({ code: '123456' }))).message).toContain(
      'לא הושלמה',
    );
    expect(auth.verify).not.toHaveBeenCalled();
  });

  it('asks someone who is signed out to sign in', async () => {
    auth.user = null;
    await expect(giveSecondStepAction({}, formOf({ code: '123456' }))).rejects.toThrow(
      'redirect:/login',
    );
  });
});

describe('turning it on', () => {
  it('clears a code that was never confirmed and draws a new one', async () => {
    auth.user = userWith({ id: 'old', status: 'unverified' });
    expect(await startSecondStepAction({}, formOf({}))).toEqual({ pending });
    expect(auth.unenroll).toHaveBeenCalledWith({ factorId: 'old' });
  });

  it('keeps the same key on the page after a wrong code', async () => {
    auth.verify.mockResolvedValue({ error: { code: 'mfa_verification_failed' } });
    const state = await startSecondStepAction({ pending }, formOf({ code: '000000' }));
    expect(state).toEqual({ pending, message: expect.stringContaining('שגוי') });
  });

  it('is on once the app has shown a right code', async () => {
    await expect(startSecondStepAction({ pending }, formOf({ code: '123456' }))).rejects.toThrow(
      'redirect:/admin/settings/two-step?saved=on',
    );
    expect(auth.verify).toHaveBeenCalledWith({ factorId: 'f2', code: '123456' });
  });

  it('never replaces one that is already on', async () => {
    await expect(startSecondStepAction({}, formOf({}))).rejects.toThrow(
      'redirect:/admin/settings/two-step',
    );
    expect(auth.unenroll).not.toHaveBeenCalled();
    expect(auth.enroll).not.toHaveBeenCalled();
  });

  it('says so when the auth server draws nothing', async () => {
    auth.user = userWith();
    auth.enroll.mockResolvedValue({ data: null, error: { message: 'off' } });
    expect((await startSecondStepAction({}, formOf({}))).message).toContain('לא הושלמה');
  });
});

describe('turning it off', () => {
  it('takes a right code first', async () => {
    auth.verify.mockResolvedValue({ error: { code: 'mfa_verification_failed' } });
    expect((await stopSecondStepAction({}, formOf({ code: '000000' }))).message).toContain('שגוי');
    expect(auth.unenroll).not.toHaveBeenCalled();
  });

  it('removes the factor, and says so when that failed', async () => {
    auth.unenroll.mockResolvedValue({ error: { message: 'down' } });
    expect((await stopSecondStepAction({}, formOf({ code: '123456' }))).message).toContain(
      'לא הושלמה',
    );
    auth.unenroll.mockResolvedValue({ error: null });
    await expect(stopSecondStepAction({}, formOf({ code: '123456' }))).rejects.toThrow(
      'redirect:/admin/settings/two-step?saved=off',
    );
    expect(auth.unenroll).toHaveBeenCalledWith({ factorId: 'f1' });
  });
});
