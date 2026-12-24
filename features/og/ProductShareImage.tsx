import { ImageResponse } from 'next/og';

import { HOUSE_LOOK } from '@/features/invite/palette';
import { OG_DISPLAY_FONT, OgFrame } from '@/features/og/OgFrame';
import { OgText } from '@/features/og/OgText';
import type { Locale } from '@/lib/i18n';
import { OG_IMAGE_SIZE, loadOgFonts, loadOgSheet } from '@/lib/server/ogImage';
import { productShareCopy } from '@/lib/social-image';

function ProductText({
  locale,
  children,
  fontSize,
  style,
}: {
  locale: Locale;
  children: string;
  fontSize: number;
  style?: React.CSSProperties;
}) {
  return locale === 'he' ? (
    <OgText fontSize={fontSize} style={style}>
      {children}
    </OgText>
  ) : (
    <div style={{ display: 'flex', justifyContent: 'center', fontSize, ...style }}>{children}</div>
  );
}

export async function renderProductShareImage(locale: Locale) {
  const copy = productShareCopy[locale];
  const [sheet, fonts] = await Promise.all([loadOgSheet(HOUSE_LOOK.bouquet), loadOgFonts()]);
  return new ImageResponse(
    <OgFrame sheet={sheet} ink={HOUSE_LOOK.ink}>
      <ProductText
        locale={locale}
        fontSize={locale === 'he' ? 118 : 70}
        style={{ fontFamily: OG_DISPLAY_FONT, color: HOUSE_LOOK.strong }}
      >
        {copy.title}
      </ProductText>
      <ProductText locale={locale} fontSize={36} style={{ marginTop: 22 }}>
        {copy.description}
      </ProductText>
      <ProductText
        locale={locale}
        fontSize={28}
        style={{ marginTop: 22, fontWeight: 700, color: HOUSE_LOOK.strong }}
      >
        {copy.trial}
      </ProductText>
    </OgFrame>,
    { ...OG_IMAGE_SIZE, fonts },
  );
}
