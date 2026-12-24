import { lookVariables, type InvitationLook } from '@/features/invite/palette';

/**
 * Re-inks the whole page to one invitation: the names, the form, the floating buttons and
 * the footer.
 *
 * On `:root`, because the footer and the assistant are outside `<main>` and a blue brit
 * with a green footer looks like two websites. The values are built in `palette.ts` from
 * fixed sets or validated hex colours, never from free text.
 */
export function InvitationPalette({ look }: { look: InvitationLook }) {
  const rules = Object.entries(lookVariables(look))
    .map(([name, value]) => `${name}:${value}`)
    .join(';');
  return <style>{`:root{${rules}}`}</style>;
}
