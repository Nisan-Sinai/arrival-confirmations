import { beforeEach, describe, expect, it, vi } from 'vitest';

import { formOf } from '../../setup/fakeSupabase';

const limiter = vi.fn();
const updateUser = vi.fn();
const signInWithPassword = vi.fn();

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/headers', () => ({ headers: () => Promise.resolve(new Headers()) }));
vi.mock('next/navigation', () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));
vi.mock('@/lib/server/supabase', () => ({
  createPrivilegedClient: () => ({ rpc: limiter }),
  createUserClient: () =>
    Promise.resolve({
      auth: {
        signInWithPassword,
        updateUser,
        getUser: () => Promise.resolve({ data: { user: { id: 'u1' } } }),
      },
    }),
}));

const { signInAction, updatePasswordAction } = await import('@/app/actions/auth');

const IDLE = { status: 'idle', message: '' } as const;
const PASSWORD = 'a-long-password';

beforeEach(() => {
  vi.clearAllMocks();
  limiter.mockResolvedValue({ data: [{ allowed: true }], error: null });
});

describe('signing in', () => {
  const signIn = (locale = 'he') =>
    signInAction(IDLE, formOf({ email: 'dana@example.com', password: PASSWORD, locale }));

  it('says there were too many attempts, rather than to refresh the page', async () => {
    limiter.mockResolvedValue({ data: [{ allowed: false }], error: null });

    expect(await signIn()).toMatchObject({
      message: 'נעשו יותר מדי ניסיונות. נסו שוב מאוחר יותר.',
      email: 'dana@example.com',
    });
    expect((await signIn('en')).message).toContain('Too many attempts');
    expect(signInWithPassword).not.toHaveBeenCalled();
  });

  it.each([
    { data: null, error: { code: 'XX000' } },
    { data: [], error: null },
  ])('stays closed when the limiter cannot answer: %o', async (answer) => {
    limiter.mockResolvedValue(answer);

    expect((await signIn()).message).toContain('תקלה זמנית');
    expect(signInWithPassword).not.toHaveBeenCalled();
  });
});

describe('choosing a new password', () => {
  it.each([
    ['same_password', 'זו הסיסמה הקודמת שלכם. בחרו סיסמה חדשה.'],
    ['weak_password', 'הסיסמה קלה מדי לניחוש. בחרו סיסמה אחרת.'],
    ['session_expired', 'הקישור פג תוקף. בקשו קישור איפוס חדש.'],
  ])('explains %s', async (code, message) => {
    updateUser.mockResolvedValue({ error: { code } });
    const form = formOf({ password: PASSWORD, passwordConfirmation: PASSWORD });

    expect(await updatePasswordAction(IDLE, form)).toEqual({ status: 'error', message });
  });
});
