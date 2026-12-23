import type { EventType } from '@/config/eventTypes';

/**
 * Which artwork an invitation carries, by the kind of event it announces.
 *
 * The card was drawn for one occasion, a newborn's brit, and its teddy bear and baby shoes
 * then shipped on every invitation the product produced. A wedding and two bat mitzvahs
 * went out to real guests decorated for a nursery. The artwork is the first thing a guest
 * sees, so getting it wrong says the invitation was not made for this simcha at all.
 *
 *   - `nursery`  a teddy bear, for the four occasions that celebrate a small child.
 *   - `mitzvah`  a Torah scroll.
 *   - `festive`  balloons, for a birthday.
 *   - `wedding`  a pair of rings between two doves.
 *   - `henna`    a hamsa.
 *   - `floral`   a pomegranate, for an occasion the list does not name, where anything
 *                more particular would be a guess about someone else's event.
 */
export type OrnamentTheme = 'nursery' | 'mitzvah' | 'festive' | 'wedding' | 'henna' | 'floral';

const THEME_BY_EVENT_TYPE: Readonly<Record<EventType, OrnamentTheme>> = {
  brit_mila: 'nursery',
  britah: 'nursery',
  pidyon_haben: 'nursery',
  upsherin: 'nursery',
  bar_mitzvah: 'mitzvah',
  bat_mitzvah: 'mitzvah',
  birthday: 'festive',
  engagement: 'wedding',
  wedding: 'wedding',
  henna: 'henna',
  other: 'floral',
};

/**
 * An unknown or missing type falls back to `floral`, the one scene that is never wrong.
 */
export function ornamentThemeFor(eventType: string | null | undefined): OrnamentTheme {
  return THEME_BY_EVENT_TYPE[eventType as EventType] ?? 'floral';
}
