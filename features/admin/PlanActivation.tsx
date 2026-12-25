import { formatPlanPrice, getPlanLabel, PLAN_CATALOG, type PlanCode } from '@/app/_lib/plans';
import type { EventLicenseSnapshot, ReplyQuota } from '@/app/_lib/eventLicenses';
import { buttonClass } from '@/components/ui/button';
import { Alert } from '@/components/ui/feedback';
import { Icon } from '@/components/ui/icons';
import { UI_MESSAGES } from '@/config/messages';
import { supportWhatsAppUrl } from '@/lib/supportContact';

interface ActivationTarget {
  readonly eventTitle: string;
  readonly publicId: string;
  readonly accountEmail: string | undefined;
}

/**
 * The message that asks for a plan, with everything needed to turn it on.
 *
 * It used to say only "I want to activate an event I created", and who was asking, for which
 * event and for which plan had to be found out in a conversation before anyone could pay.
 */
export function activationMessage(
  { eventTitle, publicId, accountEmail }: ActivationTarget,
  plan: PlanCode,
  request = 'אני רוצה להפעיל מסלול במערכת אישורי הגעה.',
): string {
  return [
    `שלום ניסן, ${request}`,
    `מסלול: ${getPlanLabel(plan)}`,
    `אירוע: ${eventTitle}`,
    `מזהה האירוע: ${publicId}`,
    ...(accountEmail === undefined ? [] : [`החשבון שלי: ${accountEmail}`]),
  ].join('\n');
}

/** One button for each plan that holds more replies than the event has now. */
export function PlanButtons({
  license,
  ...target
}: ActivationTarget & { readonly license: Pick<EventLicenseSnapshot, 'plan' | 'status'> }) {
  // A plan that waits for its payment has been chosen already.
  const waiting = license.status === 'pending_payment';
  const current = PLAN_CATALOG.find((plan) => plan.code === license.plan);
  const offered = PLAN_CATALOG.filter((plan) =>
    waiting
      ? plan.code === license.plan
      : plan.code !== 'trial' &&
        (license.status !== 'active' || plan.attendeeLimit > (current?.attendeeLimit ?? 0)),
  );

  return (
    <div className="flex flex-wrap gap-2">
      {offered.map((plan) => (
        <a
          key={plan.code}
          href={supportWhatsAppUrl(activationMessage(target, plan.code))}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClass({ variant: 'gold', size: 'sm' })}
        >
          <Icon name="whatsapp" />
          {plan.name} · {formatPlanPrice(plan.priceAgorot)}
          <span className="sr-only">({UI_MESSAGES.a11y.externalLink})</span>
        </a>
      ))}
    </div>
  );
}

const QUOTA_TITLE = {
  near: 'מכסת התשובות כמעט מלאה',
  full: 'המכסה מלאה, ואורחים חדשים לא יכולים לענות',
  closed: 'האירוע לא מקבל תשובות חדשות',
} as const;

/**
 * Tells the host that guests are being turned away, or are about to be.
 *
 * The guest was told to call the host, and the host's own page said nothing at all.
 */
export function ReplyQuotaAlert({
  quota,
  license,
  className,
  ...target
}: ActivationTarget & {
  readonly quota: ReplyQuota;
  readonly license: Pick<EventLicenseSnapshot, 'plan' | 'status'>;
  readonly className?: string;
}) {
  if (quota.state === 'open') return null;
  const { used, limit, state } = quota;
  const largest = license.status === 'active' && license.plan === 'pro';

  return (
    <Alert
      tone={state === 'near' ? 'warning' : 'error'}
      title={QUOTA_TITLE[state]}
      className={className}
    >
      <p>
        {state === 'closed'
          ? 'המסלול אינו פעיל כרגע, ומי שפותח את ההזמנה לא יכול לאשר הגעה. התשובות שכבר התקבלו נשמרו.'
          : `התקבלו ${used} מתוך ${limit} התשובות שהמסלול כולל. ${
              state === 'near'
                ? 'כשהמכסה תתמלא, אורחים חדשים לא יוכלו לאשר הגעה.'
                : 'מי שכבר ענה עדיין יכול לשנות את תשובתו.'
            }`}
      </p>
      <div className="mt-3 print:hidden">
        {largest ? (
          <a
            href={supportWhatsAppUrl(
              activationMessage(target, 'pro', 'אני רוצה לקבל יותר תשובות ממה שהמסלול שלי כולל.'),
            )}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClass({ variant: 'gold', size: 'sm' })}
          >
            <Icon name="whatsapp" />
            פנייה להגדלת המכסה
            <span className="sr-only">({UI_MESSAGES.a11y.externalLink})</span>
          </a>
        ) : (
          <PlanButtons license={license} {...target} />
        )}
      </div>
    </Alert>
  );
}
