import Link from 'next/link';

import { formatPlanPrice, getPlanCatalog, type PlanCode } from '@/app/_lib/plans';
import { buttonClass } from '@/components/ui/button';
import { CardTitle } from '@/components/ui/card';
import { getDictionary } from '@/config/dictionary';
import { Sprig, type Bouquet } from '@/features/flowers/Flowers';
import { PlanFeatures } from '@/features/pricing/PlanFeatures';
import { defaultLocale, localePath, type Locale } from '@/lib/i18n';
import { supportWhatsAppUrl } from '@/lib/supportContact';
import { cn } from '@/lib/utils';

type PlanTier = Exclude<PlanCode, 'legacy'>;

/** A bunch for each plan, fuller as the plan grows. */
const BUNCHES: Record<PlanTier, { readonly bouquet: Bouquet; readonly size: string }> = {
  trial: { bouquet: 'green', size: 'w-14' },
  basic: { bouquet: 'upsherin', size: 'w-18' },
  premium: { bouquet: 'house', size: 'w-24' },
  pro: { bouquet: 'bat_mitzvah', size: 'w-26' },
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
            'reveal bg-card relative flex h-full flex-col rounded-3xl border',
            plan.highlighted ? 'border-primary shadow-lifted border-2' : 'border-border',
          )}
        >
          {plan.highlighted && (
            <span className="bg-primary text-primary-foreground absolute start-1/2 top-0 -translate-y-1/2 rounded-full px-4 py-1.5 text-xs font-semibold whitespace-nowrap ltr:-translate-x-1/2 rtl:translate-x-1/2">
              {copy.highlightedBadge}
            </span>
          )}
          <div className="px-6 pt-7 text-center sm:px-7">
            <div className="flex h-36 items-end justify-center">
              <Sprig
                bouquet={BUNCHES[plan.code].bouquet}
                sizes="7rem"
                className={BUNCHES[plan.code].size}
              />
            </div>
            <CardTitle as={headingLevel} className="text-primary mt-4 text-xl font-medium">
              {plan.name}
            </CardTitle>
            <p className="text-primary mt-2 font-[family-name:var(--font-display)] text-[3.5rem] leading-none font-light">
              {formatPlanPrice(plan.priceAgorot)}
            </p>
            <p className="text-muted-foreground mt-2.5 text-sm">
              {plan.code === 'trial' ? copy.trialNote : copy.oneTimeNote}
            </p>
          </div>

          <div className="border-border mx-6 mt-6 flex flex-1 flex-col border-t pt-6 pb-7 sm:mx-7">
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
