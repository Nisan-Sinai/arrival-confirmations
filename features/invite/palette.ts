import type { EventType } from '@/config/eventTypes';
import type { Bouquet } from '@/features/flowers/Flowers';
import { DEFAULT_EVENT_BRANDING, type EventBranding } from '@/lib/premiumEventTools';

/**
 * How one invitation looks: which flowers are on it, and the ink it is written in.
 *
 * The paper is always white. An event whose host has not chosen colours gets the flowers
 * and the ink that suit the occasion; one whose host has is written in the host's colours,
 * with the painted bunch nearest to them.
 */
export interface InvitationLook {
  readonly bouquet: Bouquet;
  /** Text, and the ground under the flowers at the foot of the page. */
  readonly ink: string;
  /** The names, and the button. */
  readonly strong: string;
  /** Small touches: rules, icons. Never text on its own. */
  readonly petal: string;
  /** A tint barely off the paper. */
  readonly tint: string;
}

const LOOKS: Readonly<Record<EventType | 'house', InvitationLook>> = {
  house: look('house', '#18382f', '#235a4b', '#eda9ab', '#f0f5ef'),
  wedding: look('wedding', '#1c3a33', '#2c6052', '#e7a9a6', '#f3f5ef'),
  engagement: look('engagement', '#4b1535', '#a02862', '#f0a3c4', '#fdf1f6'),
  henna: look('henna', '#54200f', '#a8420f', '#f3ad4e', '#fff5e6'),
  brit_mila: look('brit_mila', '#16335c', '#28579a', '#8fbbe6', '#eff6fd'),
  britah: look('britah', '#561f3c', '#ad3a70', '#f3a9c6', '#fef2f7'),
  pidyon_haben: look('pidyon_haben', '#123c46', '#1c6673', '#7dbcc0', '#edf6f6'),
  upsherin: look('upsherin', '#2c3d1d', '#4b6a26', '#f1c75a', '#fbf8e8'),
  bar_mitzvah: look('bar_mitzvah', '#1a2a5a', '#2f4d9c', '#8aa9e2', '#f0f4fc'),
  bat_mitzvah: look('bat_mitzvah', '#38225f', '#67449f', '#bba0e2', '#f6f1fc'),
  birthday: look('birthday', '#4d2114', '#b5432b', '#f6a982', '#fff4ec'),
  other: look('other', '#4a1519', '#a82631', '#ef9a8b', '#fdf2ef'),
};

function look(
  bouquet: Bouquet,
  ink: string,
  strong: string,
  petal: string,
  tint: string,
): InvitationLook {
  return { bouquet, ink, strong, petal, tint };
}

export const HOUSE_LOOK = LOOKS.house;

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

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** Below this much colour a hex is a grey, and its hue is an accident of rounding. */
const GREY = 0.035;

/** Where on the colour wheel each bunch sits, by the hue its flowers end at. */
const BY_HUE: readonly (readonly [number, Bouquet])[] = [
  [18, 'britah'],
  [48, 'other'],
  [75, 'henna'],
  [116, 'upsherin'],
  [182, 'green'],
  [236, 'pidyon_haben'],
  [285, 'bar_mitzvah'],
  [330, 'bat_mitzvah'],
  [360, 'britah'],
];

/**
 * The painted bunch nearest to the host's colours.
 *
 * The primary colour decides, unless it is a grey or a black and the accent is not. Two
 * greys say "quiet", which is the white and blush of the wedding.
 */
function nearestBouquet(primary: Oklab, accent: Oklab): Bouquet {
  const colour = [primary, accent].find(([, a, b]) => Math.hypot(a, b) >= GREY);
  if (colour === undefined) return 'wedding';
  const hue = ((Math.atan2(colour[2], colour[1]) * 180) / Math.PI + 360) % 360;
  const deepRed = colour[0] < 0.46 && (hue < 40 || hue > 335);
  if (deepRed) return 'wine';
  return BY_HUE.find(([end]) => hue <= end)?.[1] ?? 'wedding';
}

/**
 * The host's two colours, made safe to read.
 *
 * Their hue is kept and their lightness is not: a host may pick a pale primary or a black
 * accent, and the invitation still has to be read by a grandparent on a phone. Ink and the
 * names are held dark enough for white paper, whatever was chosen.
 */
function fromBrand(primaryColor: string, accentColor: string): InvitationLook {
  const primary = toOklab(primaryColor);
  const accent = toOklab(accentColor);
  const strong: Oklab = [clamp(primary[0], 0.3, 0.47), primary[1], primary[2]];
  return {
    bouquet: nearestBouquet(primary, accent),
    ink: toHex([clamp(strong[0] * 0.72, 0.24, 0.33), strong[1] * 0.7, strong[2] * 0.7]),
    strong: toHex(strong),
    petal: toHex([clamp(accent[0], 0.7, 0.86), accent[1], accent[2]]),
    tint: toHex([0.972, primary[1] * 0.1, primary[2] * 0.1]),
  };
}

export function invitationLook(
  eventType: string | null | undefined,
  branding: Pick<EventBranding, 'primaryColor' | 'accentColor'>,
): InvitationLook {
  const untouched =
    branding.primaryColor.toUpperCase() === DEFAULT_EVENT_BRANDING.primaryColor &&
    branding.accentColor.toUpperCase() === DEFAULT_EVENT_BRANDING.accentColor;
  if (untouched) return LOOKS[eventType as EventType] ?? LOOKS.other;
  return fromBrand(branding.primaryColor, branding.accentColor);
}

/** The look as the custom properties the stylesheet's tokens are built on. */
export function lookVariables({ ink, strong, petal, tint }: InvitationLook) {
  return {
    '--surface-ink': ink,
    '--surface-soft': tint,
    '--primary': strong,
    '--primary-hover': ink,
    '--primary-ink': ink,
    '--secondary': tint,
    '--secondary-foreground': ink,
    '--accent': petal,
    '--accent-soft': tint,
    '--accent-strong': strong,
    '--accent-foreground': ink,
    '--ring': strong,
  } as const;
}
