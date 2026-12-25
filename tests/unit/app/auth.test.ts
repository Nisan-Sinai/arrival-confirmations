import { beforeEach, describe, expect, it, vi } from 'vitest';

import { formOf } from '../../setup/fakeSupabase';

const limiter = vi.fn();
const updateUser = vi.fn();
const signInWithPassword = vi.fn();
const signUp = vi.fn();
const resetPasswordForEmail = vi.fn();
const isBreachedPassword = vi.fn();

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/headers', () => ({ headers: () => Promise.resolve(new Headers()) }));
vi.mock('next/navigation', () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));
vi.mock('@/lib/server/breachedPassword', () => ({ isBreachedPassword }));
vi.mock('@/lib/server/supabase', () => ({
  createPrivilegedClient: () => ({ rpc: limiter }),
  createUserClient: () =>
    Promise.resolve({
      auth: {
        signInWithPassword,
        signUp,
        resetPasswordForEmail,
        updateUser,
        getUser: () => Promise.resolve({ data: { user: { id: 'u1' } } }),
      },
    }),
}));

const { requestPasswordResetAction, signInAction, signUpAction, updatePasswordAction } =
  await import('@/app/actions/auth');

const IDLE = { status: 'idle', message: '' } as const;
const PASSWORD = 'a-long-password';

beforeEach(() => {
  vi.clearAllMocks();
  limiter.mockResolvedValue({ data: [{ allowed: true }], error: null });
  isBreachedPassword.mockResolvedValue(false);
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

describe('signing up', () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const join = (locale = 'he') =>
    signUpAction(IDLE, formOf({ email: 'dana@example.com', password: PASSWORD, locale }));
  const refuse = (code: string | undefined, status: number) =>
    signUp.mockResolvedValue({
      data: { user: null, session: null },
      error: { code, status, message: 'Email address "dana@example.com" cannot be used' },
    });

  it.each([
    ['the mail service is down', undefined, 500],
    ['the mail service only writes to the team', 'email_address_not_authorized', 400],
    ['sign-up by email is switched off', 'email_provider_disabled', 400],
    ['the provider cannot be reached', undefined, 0],
  ])('does not promise a mail when %s', async (_why, code, status) => {
    refuse(code, status);

    expect(await join()).toEqual({
      status: 'error',
      message:
        'ההרשמה לא הושלמה ולא נשלח מייל אימות. אפשר להמשיך עם Google, או לנסות שוב מאוחר יותר.',
      email: 'dana@example.com',
    });
    expect((await join('en')).message).toContain('no confirmation email was sent');
    expect(log).toHaveBeenCalledWith('sign-up refused', { code, status });
    expect(JSON.stringify(log.mock.calls)).not.toContain('dana@example.com');
  });

  it.each([
    ['over_email_send_rate_limit', 'אי אפשר לשלוח עוד מייל אימות כרגע.'],
    ['weak_password', 'הסיסמה קלה מדי לניחוש.'],
    ['email_address_invalid', 'כתובת אימייל לא תקינה'],
  ])('explains %s', async (code, message) => {
    refuse(code, 422);

    const answer = await join();
    expect(answer.status).toBe('error');
    expect(answer.message).toContain(message);
  });

  it('answers a new address and a registered one alike', async () => {
    signUp.mockResolvedValue({ data: { user: { id: 'u1' }, session: null }, error: null });
    const fresh = await join();
    expect(fresh).toMatchObject({ status: 'sent' });
    expect(fresh.message).toContain('אם הכתובת עוד לא רשומה');

    for (const code of ['user_already_exists', 'email_exists']) {
      refuse(code, 422);
      expect(await join()).toEqual(fresh);
    }
    expect(log).not.toHaveBeenCalled();
  });

  it('goes straight in when no confirmation is needed', async () => {
    signUp.mockResolvedValue({ data: { user: { id: 'u1' }, session: {} }, error: null });

    await expect(join()).rejects.toThrow('redirect:/dashboard');
  });
});

describe('asking for a password reset', () => {
  it('logs a mail that was not sent, and answers as it always does', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const ask = () => requestPasswordResetAction(IDLE, formOf({ email: 'dana@example.com' }));

    resetPasswordForEmail.mockResolvedValue({ error: null });
    const usual = await ask();
    expect(usual.status).toBe('sent');
    expect(log).not.toHaveBeenCalled();

    const error = { code: 'over_email_send_rate_limit', status: 429 };
    resetPasswordForEmail.mockResolvedValue({ error });
    expect(await ask()).toEqual(usual);
    expect(log).toHaveBeenCalledWith('password reset mail not sent', error);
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

describe('a password from the public lists of leaked ones', () => {
  beforeEach(() => void isBreachedPassword.mockResolvedValue(true));

  it('opens no account and replaces no password', async () => {
    const joined = await signUpAction(
      IDLE,
      formOf({ email: 'dana@example.com', password: PASSWORD, locale: 'he' }),
    );
    const changed = await updatePasswordAction(
      IDLE,
      formOf({ password: PASSWORD, passwordConfirmation: PASSWORD, locale: 'en' }),
    );

    expect(joined).toMatchObject({ status: 'error', email: 'dana@example.com' });
    expect(joined.message).toContain('שדלפו');
    expect(changed.message).toContain('leaked');
    expect(signUp).not.toHaveBeenCalled();
    expect(updateUser).not.toHaveBeenCalled();
  });
});
