import { paletteVariables, type PaperPalette } from '@/features/invite/palette';

/**
 * Re-inks the whole page to one invitation's paper: the arch, the form, the floating
 * buttons and the footer.
 *
 * On `:root`, because the header, the footer and the assistant are outside `<main>` and a
 * blue brit with a wine footer looks like two websites. The values are built in
 * `palette.ts` from fixed sets or validated hex colours, never from free text.
 */
export function InvitationPalette({ palette }: { palette: PaperPalette }) {
  const rules = Object.entries(paletteVariables(palette))
    .map(([name, value]) => `${name}:${value}`)
    .join(';');
  return <style>{`:root{${rules}}`}</style>;
}
