import Link from 'next/link';

import { buttonClass } from '@/components/ui/button';
import { getDictionary } from '@/config/dictionary';
import { FlowerStrip } from '@/features/flowers/Flowers';
import { defaultLocale, localePath, type Locale } from '@/lib/i18n';

/**
 * The body of the 404 page (§13), shared by the two places a miss can surface.
 *
 * A `notFound()` thrown inside the Hebrew route tree renders through `app/(he)`'s root
 * layout, so `app/(he)/not-found.tsx` needs the content alone. A genuinely unmatched
 * URL has no layout to render in — the site has two root layouts and neither owns an
 * address that was never routed — so `app/not-found.tsx` wraps this same content in the
 * document shell itself. Keeping the content here is what stops the two drifting.
 *
 * The copy is careful about one thing. This answers both "no such event" and "that
 * event is not published", and the invitation page returns the same 404 for either on
 * purpose (§4.2) — telling them apart would make the id space enumerable one probe at a
 * time. So the wording suggests asking the host rather than implying the link was valid.
 */
export function NotFoundContent({ locale = defaultLocale }: { locale?: Locale }) {
  const copy = getDictionary(locale).errors;

  return (
    <main
      id="main"
      className="flex flex-1 flex-col items-center justify-between overflow-clip pt-20 sm:pt-28"
    >
      <div className="w-full max-w-lg px-6 text-center">
        <p className="text-eyebrow text-accent-strong font-semibold">{copy.notFoundEyebrow}</p>
        <h1 className="text-h1 text-primary mt-4">{copy.notFoundTitle}</h1>
        <p className="text-foreground text-lead mt-5 leading-relaxed">
          {copy.notFoundBody} {copy.notFoundInviteHint}
        </p>
        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <Link href={localePath(locale, '/')} className={buttonClass({ size: 'lg' })}>
            {copy.notFoundHome}
          </Link>
          <Link
            href={localePath(locale, '/login')}
            className={buttonClass({ variant: 'outline', size: 'lg' })}
          >
            {copy.notFoundLogin}
          </Link>
        </div>
      </div>
      <FlowerStrip bouquet="house" className="mt-16" />
    </main>
  );
}
