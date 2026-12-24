import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/**
 * The site's own type scale, from `@theme` in `globals.css`. Without it the merge takes
 * `text-h1` for a colour and drops it whenever a real colour such as `text-primary`
 * follows.
 */
const twMerge = extendTailwindMerge({
  extend: { theme: { text: ['display', 'h1', 'h2', 'h3', 'lead', 'eyebrow'] } },
});

/**
 * Merges conditional class names and resolves Tailwind conflicts so a caller-supplied
 * `className` reliably wins over a component's default.
 *
 * This is the helper shadcn/ui primitives import by convention, hence the location
 * and name declared in `components.json`.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
