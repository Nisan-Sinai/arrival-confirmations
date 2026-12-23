import type { ReactNode } from 'react';

import { getDictionary } from '@/config/dictionary';
import { SiteHeader } from '@/features/layout/SiteHeader';
import { ArchScene } from '@/features/paper/ArchScene';
import {
  BroadBranch,
  Mirrored,
  OliveBranch,
  Pomegranate,
  Rosette,
} from '@/features/paper/Papercut';
import type { Locale } from '@/lib/i18n';

/**
 * The frame around every credential screen.
 *
 * On a phone it is the card alone, centred. From `lg` up the form shares the screen with
 * the arch from the front page, one sentence and three facts standing in it, so a host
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
          <aside className="text-primary relative isolate hidden overflow-clip lg:flex lg:flex-col lg:items-center lg:justify-center lg:px-28 lg:pt-28 lg:pb-32">
            <ArchScene sheets="bare" className="[--curve:20rem] [--side:5rem]" />
            <div aria-hidden="true" className="absolute inset-0 -z-1">
              <Mirrored>
                <Rosette className="top-10 left-[12%] w-6 text-(--paper-4)" />
                <Rosette className="top-24 left-[4%] w-8 text-(--paper-4)" />
                <OliveBranch className="-bottom-8 left-20 w-36 -rotate-12 text-(--paper-5)" />
                <BroadBranch className="-bottom-10 left-6 w-44 -rotate-12 text-(--paper-3)" />
                <BroadBranch className="-bottom-12 -left-14 w-48 text-(--paper-1)" />
              </Mirrored>
            </div>
            <div className="max-w-sm text-center">
              <Pomegranate className="mx-auto w-16 text-(--paper-3)" />
              <h2 className="text-h2 mt-5 text-(--paper-2)">{auth.aside.title}</h2>
              <ul className="mt-7 flex flex-col gap-4">
                {auth.aside.points.map((point) => (
                  <li key={point} className="text-lg leading-relaxed">
                    {point}
                  </li>
                ))}
              </ul>
            </div>
          </aside>

          <div className="flex flex-col items-center justify-center gap-5 px-5 py-14 sm:py-20 lg:px-12">
            {notices}
            {children}
          </div>
        </div>
      </main>
    </>
  );
}
