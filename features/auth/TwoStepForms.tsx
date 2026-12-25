'use client';

import { useActionState } from 'react';

import {
  giveSecondStepAction,
  startSecondStepAction,
  stopSecondStepAction,
} from '@/app/actions/twoStep';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Alert } from '@/components/ui/feedback';
import { Field, Input } from '@/components/ui/field';
import { encodeQr, qrSvgPath, qrViewBoxSize } from '@/lib/qr';

function CodeField({ autoFocus = false }: { autoFocus?: boolean }) {
  return (
    <Field label="הקוד מהאפליקציה" hint="6 ספרות שמתחלפות כל 30 שניות" required>
      <Input
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={7}
        dir="ltr"
        autoFocus={autoFocus}
        className="text-center text-xl tracking-[0.3em] tabular-nums"
      />
    </Field>
  );
}

/** The question between signing in and the admin area. */
export function SecondStepForm({ next }: { next?: 'reset' }) {
  const [state, action, isPending] = useActionState(giveSecondStepAction, {});

  return (
    <Card padding="lg" className="animate-rise mx-auto w-full max-w-md">
      <div className="text-center">
        <h1 className="text-h2 text-primary font-bold">אימות דו-שלבי</h1>
        <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
          פתחו את אפליקציית האימות בטלפון והקלידו את הקוד של Arrival Confirmations.
        </p>
      </div>
      <form action={action} className="mt-7 space-y-5" noValidate>
        {next !== undefined && <input type="hidden" name="next" value={next} />}
        <CodeField autoFocus />
        {state.message !== undefined && <Alert tone="error">{state.message}</Alert>}
        <Button type="submit" size="lg" block disabled={isPending}>
          {isPending ? 'בודקים…' : 'אישור'}
        </Button>
      </form>
    </Card>
  );
}

export function StartSecondStep() {
  const [state, action, isPending] = useActionState(startSecondStepAction, {});
  const { pending } = state;
  const qr = pending === undefined ? null : encodeQr(pending.uri);

  return (
    <form action={action} className="mt-6 space-y-5" noValidate>
      {pending !== undefined && qr !== null && (
        <>
          <p className="leading-relaxed">
            סרקו את הקוד באפליקציית אימות, למשל Google Authenticator, ואז הקלידו את הקוד שהיא מציגה.
          </p>
          <svg
            role="img"
            aria-label="קוד לסריקה באפליקציית האימות"
            viewBox={`0 0 ${qrViewBoxSize(qr)} ${qrViewBoxSize(qr)}`}
            className="mx-auto size-52 rounded-xl bg-white p-2 text-black"
            shapeRendering="crispEdges"
          >
            <path d={qrSvgPath(qr)} fill="currentColor" />
          </svg>
          <div className="text-muted-foreground text-sm leading-relaxed">
            <p>
              אי אפשר לסרוק? הקלידו באפליקציה את המפתח הזה. כדאי לשמור אותו במקום בטוח, כי איתו אפשר
              לחזור גם אם הטלפון אבד.
            </p>
            <code dir="ltr" className="text-primary mt-2 block font-semibold break-all">
              {pending.secret}
            </code>
          </div>
          <CodeField />
        </>
      )}
      {state.message !== undefined && <Alert tone="error">{state.message}</Alert>}
      <Button type="submit" size="lg" disabled={isPending}>
        {pending === undefined ? 'הפעלת אימות דו-שלבי' : 'אישור והפעלה'}
      </Button>
    </form>
  );
}

export function StopSecondStep() {
  const [state, action, isPending] = useActionState(stopSecondStepAction, {});

  return (
    <form action={action} className="mt-6 space-y-5" noValidate>
      <CodeField />
      {state.message !== undefined && <Alert tone="error">{state.message}</Alert>}
      <Button type="submit" variant="outline" disabled={isPending}>
        כיבוי האימות הדו-שלבי
      </Button>
    </form>
  );
}
