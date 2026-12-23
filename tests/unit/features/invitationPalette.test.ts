import { describe, expect, it } from 'vitest';

import { EVENT_TYPES } from '@/config/eventTypes';
import {
  HOUSE_PALETTE,
  invitationPalette,
  paletteVariables,
  type PaperPalette,
} from '@/features/invite/palette';
import { DEFAULT_EVENT_BRANDING } from '@/lib/premiumEventTools';

/**
 * The colours of an invitation.
 *
 * A host picks any two colours they like, and every word on the invitation is then set in
 * something derived from them. The one promise that has to survive any pair is that a
 * guest can read it, so that is what is measured here, as WCAG contrast.
 */

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const channel = parseInt(hex.slice(at, at + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light! + 0.05) / (dark! + 0.05);
}

function expectReadable(palette: PaperPalette, name: string) {
  const [ink, primary, , , , glow] = palette;
  for (const colour of palette) expect(colour, name).toMatch(/^#[0-9a-f]{6}$/);
  // The names and facts, on the light inside the arch and on the white form.
  expect(contrast(ink, glow), `${name}: ink on glow`).toBeGreaterThanOrEqual(4.5);
  expect(contrast(primary, glow), `${name}: primary on glow`).toBeGreaterThanOrEqual(4.5);
  // The button's own text.
  expect(contrast('#fffefd', primary), `${name}: button`).toBeGreaterThanOrEqual(4.5);
  // The footer and the gift note, on the outer sheet.
  expect(contrast('#fffaf7', ink), `${name}: footer`).toBeGreaterThanOrEqual(7);
}

describe('invitationPalette', () => {
  it('is readable for every occasion when the host chose nothing', () => {
    for (const type of EVENT_TYPES) {
      expectReadable(invitationPalette(type, DEFAULT_EVENT_BRANDING), type);
    }
  });

  it('stays readable whatever two colours the host picked', () => {
    const extremes = [
      '#000000',
      '#ffffff',
      '#ffff00',
      '#00ff00',
      '#0000ff',
      '#ff0000',
      '#ff00ff',
      '#00ffff',
      '#808080',
      '#f5d0e0',
      '#722539',
      '#e9c892',
    ];
    for (const primaryColor of extremes) {
      for (const accentColor of extremes) {
        expectReadable(
          invitationPalette('wedding', { primaryColor, accentColor }),
          `${primaryColor} with ${accentColor}`,
        );
      }
    }
  });

  it('tells a brit from a zeved habat, and lets the host overrule both', () => {
    const boy = invitationPalette('brit_mila', DEFAULT_EVENT_BRANDING);
    expect(boy).not.toEqual(invitationPalette('britah', DEFAULT_EVENT_BRANDING));
    const chosen = { primaryColor: '#1b3d2f', accentColor: '#c9a24b' };
    expect(invitationPalette('brit_mila', chosen)).toEqual(invitationPalette('britah', chosen));
  });

  it('recognises the untouched default in either letter case', () => {
    const lower = {
      primaryColor: DEFAULT_EVENT_BRANDING.primaryColor.toLowerCase(),
      accentColor: DEFAULT_EVENT_BRANDING.accentColor.toLowerCase(),
    };
    expect(invitationPalette('henna', lower)).toEqual(
      invitationPalette('henna', DEFAULT_EVENT_BRANDING),
    );
  });

  it('falls back to the house colours for a type it does not know', () => {
    expect(invitationPalette('graduation', DEFAULT_EVENT_BRANDING)).toBe(HOUSE_PALETTE);
    expect(invitationPalette(null, DEFAULT_EVENT_BRANDING)).toBe(HOUSE_PALETTE);
  });
});

describe('paletteVariables', () => {
  it('hands the stylesheet all six sheets and the button colour', () => {
    const variables = paletteVariables(HOUSE_PALETTE);
    expect(variables['--paper-1']).toBe(HOUSE_PALETTE[0]);
    expect(variables['--paper-glow']).toBe(HOUSE_PALETTE[5]);
    expect(variables['--primary']).toBe(HOUSE_PALETTE[1]);
  });
});
