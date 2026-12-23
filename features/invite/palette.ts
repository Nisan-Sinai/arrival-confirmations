import type { EventType } from '@/config/eventTypes';
import { DEFAULT_EVENT_BRANDING, type EventBranding } from '@/lib/premiumEventTools';

/**
 * The paper an invitation is cut from.
 *
 * Six colours, outermost sheet first, ending in the light the text stands in. An event
 * whose host has not chosen colours gets the set that suits the occasion; one whose host
 * has gets a set built from the two they picked.
 */
export type PaperPalette = readonly [string, string, string, string, string, string];

/** The site's own colours, and those of any occasion without a set to itself. */
export const HOUSE_PALETTE: PaperPalette = [
  '#4a0f2a',
  '#85173b',
  '#bf2a45',
  '#e8604c',
  '#fb9d6c',
  '#ffe3c6',
];
const SKY: PaperPalette = ['#12305a', '#1d4f86', '#3b7db8', '#79b0d9', '#b5d8ee', '#eaf5fc'];
const ROSE: PaperPalette = ['#5a1340', '#93245f', '#c94a80', '#e889a6', '#f6bccb', '#fdecf0'];
const TEKHELET: PaperPalette = ['#0d2f3f', '#14556b', '#1f8390', '#5bb3ac', '#a9d9c9', '#ecf7f0'];
const MARIGOLD: PaperPalette = ['#5b1a0e', '#9a3412', '#d2590f', '#f0922b', '#fbc565', '#fff1cf'];
const PARTY: PaperPalette = ['#6b1a45', '#a82351', '#e4504f', '#f58a45', '#fcc765', '#fff4d6'];

const BY_EVENT_TYPE: Readonly<Record<EventType, PaperPalette>> = {
  brit_mila: SKY,
  pidyon_haben: SKY,
  upsherin: SKY,
  britah: ROSE,
  bat_mitzvah: ROSE,
  bar_mitzvah: TEKHELET,
  henna: MARIGOLD,
  birthday: PARTY,
  engagement: HOUSE_PALETTE,
  wedding: HOUSE_PALETTE,
  other: HOUSE_PALETTE,
};

type Oklab = readonly [number, number, number];

function toOklab(hex: string): Oklab {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const channel = parseInt(hex.slice(at, at + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function toHex([L, a, b]: Oklab): string {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const channels = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return `#${channels
    .map((linear) => {
      const encoded = linear <= 0.0031308 ? 12.92 * linear : 1.055 * linear ** (1 / 2.4) - 0.055;
      return Math.round(Math.min(1, Math.max(0, encoded)) * 255)
        .toString(16)
        .padStart(2, '0');
    })
    .join('')}`;
}

/**
 * A colour part of the way between two others.
 *
 * Neighbouring hues travel round the wheel, so burgundy reaches gold through terracotta
 * and not through brown. Hues on opposite sides take the straight line, because the way
 * round between a blue and a gold passes through a green nobody chose.
 */
function mix(from: Oklab, to: Oklab, t: number): Oklab {
  const at = (a: number, b: number) => a + (b - a) * t;
  const [fromChroma, toChroma] = [Math.hypot(from[1], from[2]), Math.hypot(to[1], to[2])];
  const fromHue = Math.atan2(from[2], from[1]);
  const turn = Math.atan2(to[2], to[1]) - fromHue;
  const shortest = Math.atan2(Math.sin(turn), Math.cos(turn));
  if (Math.min(fromChroma, toChroma) < 0.02 || Math.abs(shortest) > 1.75) {
    return [at(from[0], to[0]), at(from[1], to[1]), at(from[2], to[2])];
  }
  const chroma = at(fromChroma, toChroma);
  const hue = fromHue + shortest * t;
  return [at(from[0], to[0]), chroma * Math.cos(hue), chroma * Math.sin(hue)];
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/**
 * The host's two colours, spread into six sheets.
 *
 * Their hue is kept and their lightness is not: a host may pick a pale primary or a black
 * accent, and the invitation still has to be read by a grandparent on a phone. The dark
 * end is held dark enough for white text and the light end light enough for dark text,
 * whatever was chosen.
 */
function fromBrand(primaryColor: string, accentColor: string): PaperPalette {
  const primary = toOklab(primaryColor);
  const accent = toOklab(accentColor);
  const deep: Oklab = [clamp(primary[0], 0.3, 0.42), primary[1], primary[2]];
  const bright: Oklab = [clamp(accent[0], 0.74, 0.86), accent[1], accent[2]];
  const between = (t: number) => mix(deep, bright, t);
  return [
    toHex([deep[0] * 0.68, deep[1] * 0.75, deep[2] * 0.75]),
    toHex(deep),
    toHex(between(0.33)),
    toHex(between(0.66)),
    toHex(bright),
    toHex([0.955, accent[1] * 0.28, accent[2] * 0.28]),
  ];
}

export function invitationPalette(
  eventType: string | null | undefined,
  branding: Pick<EventBranding, 'primaryColor' | 'accentColor'>,
): PaperPalette {
  const untouched =
    branding.primaryColor.toUpperCase() === DEFAULT_EVENT_BRANDING.primaryColor &&
    branding.accentColor.toUpperCase() === DEFAULT_EVENT_BRANDING.accentColor;
  if (untouched) return BY_EVENT_TYPE[eventType as EventType] ?? HOUSE_PALETTE;
  return fromBrand(branding.primaryColor, branding.accentColor);
}

/** The palette as the custom properties the stylesheet's tokens are built on. */
export function paletteVariables(palette: PaperPalette): Record<string, string> {
  const [one, two, three, four, five, glow] = palette;
  return {
    '--paper-1': one,
    '--paper-2': two,
    '--paper-3': three,
    '--paper-4': four,
    '--paper-5': five,
    '--paper-glow': glow,
    '--surface-ink': one,
    '--primary': two,
    '--primary-hover': one,
    '--primary-ink': one,
    '--secondary': glow,
    '--secondary-foreground': one,
    '--accent': five,
    '--accent-soft': glow,
    '--accent-strong': two,
    '--accent-foreground': one,
    '--ring': two,
  };
}
