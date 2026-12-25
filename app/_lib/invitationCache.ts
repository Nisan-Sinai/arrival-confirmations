import 'server-only';

import { revalidatePath } from 'next/cache';

/**
 * Shows guests what the host has just changed, instead of the copy kept for a minute.
 *
 * The folder's name in full, `(he)` included: that is how the framework files the pages,
 * and a path without it matches none of them. `layout` covers the share picture as well.
 */
export function refreshInvitations(): void {
  revalidatePath('/(he)/e/[publicId]', 'layout');
}
