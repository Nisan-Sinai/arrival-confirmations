import type { Metadata } from 'next';

import { requirePlatformOwner } from '@/app/_lib/platformAdmin';
import { hasSecondStep } from '@/app/_lib/secondStep';
import { Card } from '@/components/ui/card';
import { Alert, Badge } from '@/components/ui/feedback';
import { Container } from '@/components/ui/layout';
import { BackLink, PageHeader } from '@/components/ui/page-header';
import { StartSecondStep, StopSecondStep } from '@/features/auth/TwoStepForms';

export const metadata: Metadata = {
  title: 'אימות דו-שלבי',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default async function TwoStepSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const owner = await requirePlatformOwner();
  const { saved } = await searchParams;
  const on = hasSecondStep(owner);

  return (
    <main id="main" className="flex-1 py-8 sm:py-12">
      <Container width="card">
        <BackLink href="/admin/events">חזרה לניהול המערכת</BackLink>

        <PageHeader
          className="mt-4"
          eyebrow="ניהול מערכת"
          title="אימות דו-שלבי"
          lede="אחרי הכניסה לחשבון, עמודי הניהול יבקשו גם קוד מאפליקציה בטלפון. כך מי שהשיג את הסיסמה עדיין לא רואה את המוזמנים של הלקוחות."
          actions={
            <Badge tone={on ? 'success' : 'warning'} dot={on}>
              {on ? 'פעיל' : 'כבוי'}
            </Badge>
          }
        />

        {saved === 'on' && on && (
          <Alert tone="success" className="mt-6">
            האימות הדו-שלבי פעיל. בכניסה הבאה תתבקשו להקליד קוד מהאפליקציה.
          </Alert>
        )}
        {saved === 'off' && !on && (
          <Alert tone="warning" className="mt-6">
            האימות הדו-שלבי כבוי. עמודי הניהול מוגנים עכשיו רק בכניסה לחשבון.
          </Alert>
        )}

        <Card padding="lg" className="mt-6">
          <h2 className="text-primary text-xl font-bold">
            {on ? 'כיבוי האימות' : 'הפעלה באפליקציית אימות'}
          </h2>
          <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
            {on
              ? 'כדי לכבות צריך להקליד קוד מהאפליקציה. אם הטלפון אבד, אפשר להסיר את האימות מהמשתמש בלוח הבקרה של Supabase.'
              : 'החשבון משותף לכל המערכות שמחוברות לאותו Supabase. אחרי ההפעלה, גם בהן שינוי סיסמה או אימייל ידרוש קוד מהאפליקציה.'}
          </p>
          {on ? <StopSecondStep /> : <StartSecondStep />}
        </Card>
      </Container>
    </main>
  );
}
