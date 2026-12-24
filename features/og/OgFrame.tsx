/**
 * The sheet both share images are drawn on (§12).
 *
 * This is not a React DOM component and cannot be reused as one. It is rendered by Satori,
 * which supports a deliberately small slice of CSS: flexbox only, no cascade, no class
 * names, no custom properties. The flowers are therefore already on the sheet, one painted
 * picture per bouquet in `assets/og`, and only the words are laid out here.
 *
 * The design goal is one thing: the card in a WhatsApp thread and the page behind it are
 * recognisably the same object. A guest taps white paper with their nephew's name between
 * blue flowers, and lands on it.
 */

export const OG_DISPLAY_FONT = 'Noto Serif Hebrew';

export function OgFrame({
  sheet,
  ink,
  children,
}: {
  /** The painted sheet, as a data URL. */
  sheet: string;
  ink: string;
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        display: 'flex',
        backgroundColor: '#ffffff',
        color: ink,
        fontFamily: 'Assistant',
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- Satori, not the DOM */}
      <img src={sheet} alt="" width={1200} height={630} style={{ position: 'absolute' }} />
      <div
        style={{
          display: 'flex',
          flex: 1,
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px 190px',
          textAlign: 'center',
        }}
      >
        {children}
      </div>
    </div>
  );
}
