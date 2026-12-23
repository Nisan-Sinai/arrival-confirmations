import Link from 'next/link';

import { formatPlanPrice, getPlanCatalog, type PlanCode } from '@/app/_lib/plans';
import { buttonClass } from '@/components/ui/button';
import { CardTitle } from '@/components/ui/card';
import { getDictionary } from '@/config/dictionary';
import { LaceEdge } from '@/features/paper/Papercut';
import { PlanFeatures } from '@/features/pricing/PlanFeatures';
import { defaultLocale, localePath, type Locale } from '@/lib/i18n';
import { supportWhatsAppUrl } from '@/lib/supportContact';
import { cn } from '@/lib/utils';

type PlanTier = Exclude<PlanCode, 'legacy'>;

/** Each plan's sheet, and the lace cut along its foot in the same colour. */
const SHEETS: Record<PlanTier, string> = {
  trial: 'text-surface-ink bg-(--paper-glow)',
  basic: 'text-surface-ink bg-(--paper-5)',
  premium: 'text-primary-foreground bg-(--paper-3)',
  pro: 'text-primary-foreground bg-(--paper-1)',
};
const LACE: Record<PlanTier, string> = {
  trial: 'text-(--paper-glow)',
  basic: 'text-(--paper-5)',
  premium: 'text-(--paper-3)',
  pro: 'text-(--paper-1)',
};

export function PricingCards({
  showTrial = true,
  locale = defaultLocale,
  headingLevel = 'h3',
}: {
  showTrial?: boolean;
  locale?: Locale;
  /**
   * The level for each plan name, because the right one depends on what precedes the
   * grid rather than on the grid itself.
   *
   * On the landing page a section `h2` introduces the plans, so `h3` continues the
   * outline. On `/pricing` the cards follow the page `h1` directly, and leaving the
   * default there skipped a level — the outline read h1 → h3, which is what a screen
   * reader navigating by heading actually announces.
   */
  headingLevel?: 'h2' | 'h3';
}) {
  const dictionary = getDictionary(locale);
  const copy = dictionary.pricing;
  const catalog = getPlanCatalog(locale);
  const plans = showTrial ? catalog : catalog.filter((plan) => plan.code !== 'trial');

  return (
    <div
      /*
       * Four plans belong in one row once there is room for one.
       *
       * They were laid out two-by-two at every width above `md`, which on a desktop put
       * the trial beside Basic and Premium beside Pro — two separate comparisons, when
       * comparing is the only thing a pricing page is for. Reading Pro against Basic meant
       * looking down and across.
       *
       * Two columns still carry the tablet range, where four would be too narrow to read a
       * feature list in. The three-plan case is the landing page, which never shows the
       * trial and is already a single row.
       */
      className={cn(
        'reveal-stagger grid gap-5',
        plans.length === 3 ? 'lg:grid-cols-3' : 'md:grid-cols-2 xl:grid-cols-4',
      )}
    >
      {plans.map((plan) => (
        <article
          key={plan.code}
          className={cn(
            'reveal bg-card flex h-full flex-col overflow-clip rounded-3xl',
            plan.highlighted ? 'shadow-overlay' : 'shadow-raised',
          )}
        >
          {/* The coloured sheet at the head of each plan, darker as the plan grows. */}
          <div className={cn('px-6 pt-7 pb-5 sm:px-7', SHEETS[plan.code])}>
            <div className="flex min-h-8 items-center justify-between gap-2">
              <CardTitle as={headingLevel} className="text-xl font-normal text-current">
                {plan.name}
              </CardTitle>
              {plan.highlighted && (
                <span className="bg-accent text-surface-ink rounded-full px-3 py-1 text-xs font-bold whitespace-nowrap">
                  {copy.highlightedBadge}
                </span>
              )}
            </div>
            <p className="mt-3 font-[family-name:var(--font-display)] text-[3.25rem] leading-none">
              {formatPlanPrice(plan.priceAgorot)}
            </p>
            <p className="mt-2.5 text-sm font-semibold">
              {plan.code === 'trial' ? copy.trialNote : copy.oneTimeNote}
            </p>
          </div>
          <LaceEdge className={LACE[plan.code]} />

          <div className="flex flex-1 flex-col px-6 pt-4 pb-7 sm:px-7">
            <p className="text-foreground leading-relaxed">{plan.description}</p>

            <PlanFeatures
              planName={plan.name}
              features={plan.features}
              highlighted={plan.highlighted}
              showMoreLabel={copy.showMoreFeatures}
              showFewerLabel={copy.showFewerFeatures}
            />

            <div className="mt-7">
              {plan.code === 'trial' ? (
                <Link href={localePath(locale, '/signup')} className={buttonClass({ block: true })}>
                  {copy.trialCta}
                </Link>
              ) : (
                <a
                  href={supportWhatsAppUrl(copy.whatsappIntro.replace('{plan}', plan.name))}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonClass({
                    block: true,
                    variant: plan.highlighted ? 'primary' : 'outline',
                  })}
                >
                  {copy.choosePlan.replace('{plan}', plan.name)}{' '}
                  <span className="sr-only"> ({dictionary.a11y.externalLink})</span>
                </a>
              )}
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
