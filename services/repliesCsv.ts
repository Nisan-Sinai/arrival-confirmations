import { familySideLabel } from '@/lib/proSeating';
import { buildCsv } from '@/lib/csv';
import { formatStoredPhoneForDisplay } from '@/lib/phone';
import type { Database } from '@/types/database.types';

type Reply = Pick<
  Database['public']['Tables']['rsvps']['Row'],
  | 'full_name'
  | 'phone_normalized'
  | 'attendance_status'
  | 'adults_count'
  | 'children_count'
  | 'babies_count'
  | 'family_side'
  | 'dietary_requirements'
  | 'notes'
  | 'submitted_at'
>;

const STATUS_LABELS: Record<Reply['attendance_status'], string> = {
  attending: 'מגיע',
  not_attending: 'לא מגיע',
  maybe: 'אולי',
};

/** In Israel's time and in an order Excel sorts, whichever language it runs in. */
const receivedAt = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Jerusalem',
  dateStyle: 'short',
  timeStyle: 'short',
});

/** The replies of one event as a file for Excel, the way the host sees them on the page. */
export function buildRepliesCsv(replies: readonly Reply[]): string {
  return buildCsv([
    [
      'שם',
      'טלפון',
      'תשובה',
      'מבוגרים',
      'ילדים',
      'תינוקות',
      'סה״כ',
      'צד',
      'העדפות אוכל',
      'הערות',
      'התקבל',
    ],
    ...replies.map((reply) => [
      reply.full_name,
      formatStoredPhoneForDisplay(reply.phone_normalized),
      STATUS_LABELS[reply.attendance_status],
      reply.adults_count,
      reply.children_count,
      reply.babies_count,
      reply.adults_count + reply.children_count + reply.babies_count,
      reply.family_side === null ? '' : familySideLabel(reply.family_side),
      reply.dietary_requirements ?? '',
      reply.notes ?? '',
      receivedAt.format(new Date(reply.submitted_at)),
    ]),
  ]);
}
