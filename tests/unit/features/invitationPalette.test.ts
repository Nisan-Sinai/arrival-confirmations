import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { EVENT_TYPES } from '@/config/eventTypes';
import {
  HOUSE_LOOK,
  invitationLook,
  lookVariables,
  type InvitationLook,
} from '@/features/invite/palette';
import { DEFAULT_EVENT_BRANDING } from '@/lib/premiumEventTools';

/**
 * The look of an invitation: its flowers and its ink.
 *
 * A host picks any two colours they like, and every word on the invitation is then set in
 * something derived from them. The one promise that has to survive any pair is that a
 * guest can read it, so that is what is measured here, as WCAG contrast.
 */

const PAPER = '#fdfdfb';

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

function expectReadable({ ink, strong, petal, tint }: InvitationLook, name: string) {
  for (const colour of [ink, strong, petal, tint]) {
    expect(colour, name).toMatch(/^#[0-9a-f]{6}$/);
  }
  // The facts and the names, on the paper and on the tinted panels.
  for (const ground of [PAPER, tint]) {
    expect(contrast(ink, ground), `${name}: ink on ${ground}`).toBeGreaterThanOrEqual(7);
    expect(contrast(strong, ground), `${name}: names on ${ground}`).toBeGreaterThanOrEqual(4.5);
  }
  // The button's own text, and the footer.
  expect(contrast('#ffffff', strong), `${name}: button`).toBeGreaterThanOrEqual(4.5);
  expect(contrast('#ffffff', ink), `${name}: footer`).toBeGreaterThanOrEqual(7);
}

const chosen = (primaryColor: string, accentColor = '#808080') =>
  invitationLook('wedding', { primaryColor, accentColor });

describe('invitationLook', () => {
  it('is readable for every occasion when the host chose nothing', () => {
    for (const type of EVENT_TYPES) {
      expectReadable(invitationLook(type, DEFAULT_EVENT_BRANDING), type);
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
        expectReadable(chosen(primaryColor, accentColor), `${primaryColor} with ${accentColor}`);
      }
    }
  });

  it('gives every occasion its own flowers, and lets the host overrule them', () => {
    const bouquets = EVENT_TYPES.map(
      (type) => invitationLook(type, DEFAULT_EVENT_BRANDING).bouquet,
    );
    expect(new Set(bouquets).size).toBe(EVENT_TYPES.length);
    const branding = { primaryColor: '#1b3d2f', accentColor: '#c9a24b' };
    expect(invitationLook('brit_mila', branding)).toEqual(invitationLook('britah', branding));
  });

  it('picks the painted bunch nearest to the colour the host chose', () => {
    expect(chosen('#1f3f8f').bouquet).toBe('bar_mitzvah');
    expect(chosen('#6a3fa0').bouquet).toBe('bat_mitzvah');
    expect(chosen('#1b5e3f').bouquet).toBe('green');
    expect(chosen('#6d1230').bouquet).toBe('wine');
    expect(chosen('#e98bb0').bouquet).toBe('britah');
    // Black says nothing about flowers, so the accent is asked; two greys get the quiet one.
    expect(chosen('#111111', '#d98a1f').bouquet).toBe('henna');
    expect(chosen('#111111', '#cccccc').bouquet).toBe('wedding');
  });

  it('recognises the untouched default in either letter case', () => {
    const lower = {
      primaryColor: DEFAULT_EVENT_BRANDING.primaryColor.toLowerCase(),
      accentColor: DEFAULT_EVENT_BRANDING.accentColor.toLowerCase(),
    };
    expect(invitationLook('henna', lower)).toEqual(invitationLook('henna', DEFAULT_EVENT_BRANDING));
  });

  it('treats a type it does not know as an unlisted occasion', () => {
    const other = invitationLook('other', DEFAULT_EVENT_BRANDING);
    expect(invitationLook('graduation', DEFAULT_EVENT_BRANDING)).toBe(other);
    expect(invitationLook(null, DEFAULT_EVENT_BRANDING)).toBe(other);
  });

  /** A missing picture is an empty corner on a family's invitation, and no error anywhere. */
  it('has every picture it can ask for', () => {
    const bouquets = [
      ...EVENT_TYPES.map((type) => invitationLook(type, DEFAULT_EVENT_BRANDING).bouquet),
      HOUSE_LOOK.bouquet,
      'wine',
      'green',
    ];
    for (const bouquet of bouquets) {
      for (const file of [
        `public/flowers/corner-${bouquet}-480.webp`,
        `public/flowers/corner-${bouquet}-860.webp`,
        `public/flowers/sprig-${bouquet}-240.webp`,
        `public/flowers/sprig-${bouquet}-480.webp`,
        `public/flowers/strip-${bouquet}-1400.webp`,
        `assets/og/${bouquet}.png`,
      ]) {
        expect(existsSync(join(process.cwd(), file)), file).toBe(true);
      }
    }
  });
});

describe('lookVariables', () => {
  it('hands the stylesheet the ink and the button colour', () => {
    const variables = lookVariables(HOUSE_LOOK);
    expect(variables['--surface-ink']).toBe(HOUSE_LOOK.ink);
    expect(variables['--primary']).toBe(HOUSE_LOOK.strong);
    expect(variables['--accent']).toBe(HOUSE_LOOK.petal);
  });
});
