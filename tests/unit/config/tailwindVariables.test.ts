import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

/**
 * `duration-[--duration-fast]` compiles, ships, and does nothing.
 *
 * Tailwind 3 wrapped a bare custom property in square brackets in `var()`. Tailwind 4 does
 * not: it writes the text as it stands, so the rule becomes `transition-duration:
 * --duration-fast`, which a browser discards without a word. Every transition on the site
 * snapped, the focus ring lost its colour and no page had a maximum width, and no test,
 * type or build step had anything to say about it. The spelling that works is
 * `duration-(--duration-fast)`.
 */
const ROOT = join(__dirname, '../../..');

function sourceFiles(directory: string): string[] {
  return readdirSync(join(ROOT, directory), { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.(?:tsx?|css)$/.test(file))
    .map((file) => join(directory, file));
}

describe('design tokens in class names', () => {
  it('are never written in the square-bracket form Tailwind 4 drops', () => {
    const offenders = ['app', 'components', 'features']
      .flatMap(sourceFiles)
      .filter((file) => /[a-z]-\[--[a-z]/.test(readFileSync(join(ROOT, file), 'utf8')));

    expect(offenders).toEqual([]);
  });
});
