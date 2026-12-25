import { describe, expect, it } from 'vitest';

import { buildRepliesCsv } from '@/services/repliesCsv';

const reply = {
  full_name: 'רות לוי',
  phone_normalized: '+972501112222',
  attendance_status: 'attending' as const,
  adults_count: 2,
  children_count: 1,
  babies_count: 1,
  family_side: 'side_a' as const,
  dietary_requirements: 'צמחוני, ללא גלוטן',
  notes: null,
  submitted_at: '2026-12-24T22:30:00Z',
};

describe('the replies as a file', () => {
  it('writes each one the way the host reads it on the page', () => {
    const [heading, row] = buildRepliesCsv([reply]).split('\r\n');

    expect(heading).toContain('שם,טלפון,תשובה');
    // Half past midnight in Israel, which is already the next day.
    expect(row).toBe('רות לוי,050-1112222,מגיע,2,1,1,4,צד א,"צמחוני, ללא גלוטן",,2026-12-25 00:30');
  });

  it('says who is not coming and who has not decided', () => {
    const none = { adults_count: 0, children_count: 0, babies_count: 0, family_side: null };
    const file = buildRepliesCsv([
      { ...reply, ...none, attendance_status: 'not_attending', dietary_requirements: null },
      { ...reply, ...none, attendance_status: 'maybe', notes: 'תלוי בטיסה' },
    ]);

    expect(file).toContain('לא מגיע,0,0,0,0,,,,');
    expect(file).toContain('אולי,0,0,0,0,,"צמחוני, ללא גלוטן",תלוי בטיסה');
  });
});
