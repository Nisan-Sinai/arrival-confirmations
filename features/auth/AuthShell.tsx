import type { ReactNode } from 'react';

import { getDictionary } from '@/config/dictionary';
import { SiteHeader } from '@/features/layout/SiteHeader';
import { FlowerStrip } from '@/features/flowers/Flowers';
import type { Locale } from '@/lib/i18n';

/**
 * The frame around every credential screen.
 *
 * On a phone it is the card alone, centred. From `lg` up the form shares the screen with
 * the meadow from the front page, one sentence and three facts above it, so a host
 * arriving at sign-in sees the product they are signing in to. The panel is decorative in the sense that nothing on it is
 * required to sign in, but it carries real copy, so it is ordinary content rather than
 * `aria-hidden`.
 *
 * `children` is the form (or the "check your inbox" card, or an expired-link notice);
 * `notices` are the alerts that some pages show above it.
 */
export function AuthShell({
  locale,
  children,
  notices,
}: {
  locale: Locale;
  children: ReactNode;
  notices?: ReactNode;
}) {
  const { auth } = getDictionary(locale);

  return (
    <>
      <SiteHeader minimal locale={locale} showLanguageSwitch />
      <main id="main" className="flex flex-1 flex-col">
        <div className="grid flex-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <aside className="border-border relative isolate hidden overflow-clip border-e lg:flex lg:flex-col lg:justify-between">
            <div className="mx-auto max-w-md px-10 pt-24 text-center">
              <h2 className="text-h1 text-primary">{auth.aside.title}</h2>
              <ul className="text-muted-foreground mt-7 flex flex-col gap-3">
                {auth.aside.points.map((point) => (
                  <li key={point} className="text-lg leading-relaxed">
                    {point}
                  </li>
                ))}
              </ul>
            </div>
            <FlowerStrip bouquet="house" eager className="mt-12 h-96 lg:h-96" />
          </aside>

          <div className="flex flex-col items-center justify-center gap-5 px-5 py-14 sm:py-20 lg:px-12">
            {notices}
            {children}
          </div>
        </div>
        {/* A phone has no room for the panel, so the flowers grow under the form. */}
        <FlowerStrip bouquet="house" className="lg:hidden" />
      </main>
    </>
  );
}
