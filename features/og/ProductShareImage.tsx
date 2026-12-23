import { ImageResponse } from 'next/og';

import { HOUSE_PALETTE } from '@/features/invite/palette';
import { OG_DISPLAY_FONT, OgFrame } from '@/features/og/OgFrame';
import { OgText } from '@/features/og/OgText';
import { Pomegranate } from '@/features/paper/Papercut';
import type { Locale } from '@/lib/i18n';
import { OG_IMAGE_SIZE, loadOgFonts } from '@/lib/server/ogImage';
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
  return new ImageResponse(
    <OgFrame palette={HOUSE_PALETTE}>
      <Pomegranate style={{ width: 84, height: 105, color: HOUSE_PALETTE[2] }} />
      <ProductText
        locale={locale}
        fontSize={locale === 'he' ? 118 : 70}
        style={{ marginTop: 12, fontFamily: OG_DISPLAY_FONT, color: HOUSE_PALETTE[1] }}
      >
        {copy.title}
      </ProductText>
      <ProductText locale={locale} fontSize={36} style={{ marginTop: 14 }}>
        {copy.description}
      </ProductText>
      <ProductText
        locale={locale}
        fontSize={28}
        style={{ marginTop: 14, fontWeight: 700, color: HOUSE_PALETTE[1] }}
      >
        {copy.trial}
      </ProductText>
    </OgFrame>,
    { ...OG_IMAGE_SIZE, fonts: await loadOgFonts() },
  );
}
