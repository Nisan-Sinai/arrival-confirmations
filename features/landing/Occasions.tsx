import { Container } from '@/components/ui/layout';
import type { EventType } from '@/config/eventTypes';
import { getDictionary } from '@/config/dictionary';
import { Sprig } from '@/features/flowers/Flowers';
import type { Locale } from '@/lib/i18n';

const COPY: Record<Locale, { readonly lead: string }> = {
  he: { lead: 'לכל סוג אירוע יש זר משלו, מצויר בצבעי מים. בוחרים את האירוע, וההזמנה פורחת בהתאם.' },
  en: {
    lead: 'Every kind of event has a bouquet of its own, painted in watercolour. Pick the event and the invitation blooms to match.',
  },
};

/** The same order as `occasions.items` in both dictionaries. */
const BOUQUETS: readonly EventType[] = [
  'brit_mila',
  'britah',
  'pidyon_haben',
  'upsherin',
  'bar_mitzvah',
  'bat_mitzvah',
  'engagement',
  'henna',
  'wedding',
  'birthday',
  'other',
];

/**
 * Every occasion with its own flowers, which is also the list of what the site is for.
 *
 * On a phone it is a row to swipe, with the next bunch always half in view; on a wide screen
 * it is all of them at once, in two rows.
 */
export function Occasions({ locale }: { locale: Locale }) {
  const { occasions } = getDictionary(locale).landing;

  return (
    <section aria-labelledby="occasions-heading" className="pt-20 sm:pt-28">
      <Container width="wide" className="text-center">
        <h2 id="occasions-heading" className="text-h1 text-primary">
          {occasions.lead}
        </h2>
        <p className="text-muted-foreground text-lead mx-auto mt-4 max-w-xl">{COPY[locale].lead}</p>
      </Container>
      {/*
        Focusable because it scrolls: a keyboard has no other way to reach the far end.
      */}
      <div
        role="region"
        aria-labelledby="occasions-heading"
        tabIndex={0}
        className="mt-9 scroll-px-5 [scrollbar-width:none] overflow-x-auto overscroll-x-contain pb-3 sm:mt-12"
      >
        <ul className="mx-auto flex w-max snap-x gap-2 px-5 sm:gap-4 sm:px-8 xl:w-full xl:max-w-[76rem] xl:flex-wrap xl:justify-center xl:gap-x-6 xl:gap-y-10">
          {occasions.items.map((item, index) => (
            <li key={item} className="w-34 shrink-0 snap-start text-center sm:w-36 xl:w-42">
              <Sprig
                bouquet={BOUQUETS[index] ?? 'other'}
                sizes="(min-width: 1280px) 10.5rem, 9rem"
                className="w-full"
              />
              <p className="text-primary mt-3 font-[family-name:var(--font-display)] text-lg xl:text-xl">
                {item}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
