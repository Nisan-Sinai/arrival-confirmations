import Link from 'next/link';

import { buttonClass } from '@/components/ui/button';
import { Icon } from '@/components/ui/icons';
import { Container } from '@/components/ui/layout';
import { getDictionary } from '@/config/dictionary';
import { Meadow } from '@/features/flowers/Flowers';
import { localePath, type Locale } from '@/lib/i18n';
import { supportWhatsAppUrl } from '@/lib/supportContact';

/**
 * The last thing on the page is the first thing it asked for, over the meadow from the
 * hero, which here grows out of the ground: the footer.
 */
export function Closing({ locale }: { locale: Locale }) {
  const { landing, pricing, a11y } = getDictionary(locale);
  const { closing, hero } = landing;

  return (
    <section className="relative isolate overflow-clip pt-20 pb-[23rem] sm:pt-28 sm:pb-[max(23rem,30vw)]">
      <Container width="wide" className="text-center">
        <h2 className="text-display text-primary mx-auto max-w-4xl">{closing.title}</h2>
        <p className="text-muted-foreground text-lead mx-auto mt-5 max-w-2xl">{closing.body}</p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href={localePath(locale, '/signup')}
            className={buttonClass({ size: 'lg', className: 'shadow-lifted' })}
          >
            {closing.cta} <Icon name="arrow-forward" className="size-4" />
          </Link>
          <a
            href={supportWhatsAppUrl(pricing.whatsappIntro.replace('{plan}', 'Basic'))}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClass({ variant: 'ghost', size: 'lg', className: 'px-5' })}
          >
            <Icon name="whatsapp" />
            {closing.secondary}
            <span className="sr-only"> ({a11y.externalLink})</span>
          </a>
        </div>
        <ul className="text-muted-foreground mt-6 flex flex-wrap justify-center gap-x-5 gap-y-1.5 text-sm">
          {hero.facts.map((fact) => (
            <li key={fact} className="flex items-center gap-1.5">
              <Icon name="check" strokeWidth={2.4} className="text-primary size-3.5" />
              {fact}
            </li>
          ))}
        </ul>
      </Container>
      <Meadow layer="back" className="-z-1 h-[25.5rem] sm:h-[max(34rem,47.7vw)]" />
      <Meadow layer="front" className="-z-1 h-[9.5rem] sm:h-[13rem] lg:h-[max(16rem,20vw)]" />
    </section>
  );
}
