import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { owesSecondStep } from '@/app/_lib/secondStep';
import { AuthShell } from '@/features/auth/AuthShell';
import { SecondStepForm } from '@/features/auth/TwoStepForms';
import { createUserClient } from '@/lib/server/supabase';

export const metadata: Metadata = {
  title: 'אימות דו-שלבי',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

/**
 * Outside `/admin`, because the layout there is what sends a session that still owes its
 * code here.
 */
export default async function TwoStepPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const next = (await searchParams).next === 'reset' ? 'reset' : undefined;
  const supabase = await createUserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user === null) redirect('/login');
  if (!(await owesSecondStep(supabase, user))) {
    redirect(next === 'reset' ? '/reset-password' : '/dashboard');
  }

  return (
    <AuthShell locale="he">
      <SecondStepForm next={next} />
    </AuthShell>
  );
}
