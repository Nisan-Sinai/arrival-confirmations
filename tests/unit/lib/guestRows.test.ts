import { describe, expect, it } from 'vitest';

import { isGuestEmail, toGuestRows } from '@/lib/guestRows';

const DANA = { fullName: 'דנה כהן', phone: '050-1234567', normalizedPhone: '+972501234567' };

describe('toGuestRows', () => {
  it('says nothing about the party size, so an import cannot reset one', () => {
    const { rows, refused, repeated } = toGuestRows('event-1', [DANA], 'pasted_contacts');

    expect(rows).toEqual([
      {
        event_id: 'event-1',
        full_name: 'דנה כהן',
        phone: '050-1234567',
        phone_normalized: '+972501234567',
        import_source: 'pasted_contacts',
        is_active: true,
      },
    ]);
    expect(refused).toEqual([]);
    expect(repeated).toBe(0);
  });

  it('writes the details its source did have', () => {
    const details = { party_size: 4, table_name: '7', email: 'dana@example.com' };
    const { rows } = toGuestRows('event-1', [{ ...DANA, details }], 'csv');

    expect(rows[0]).toMatchObject(details);
  });

  it('drops an address the database would refuse, rather than the whole list with it', () => {
    const at = (email: string | null) =>
      toGuestRows('event-1', [{ ...DANA, details: { email } }], 'csv').rows[0]?.email;

    expect(at('dana@home')).toBeNull();
    expect(at('אין')).toBeNull();
    expect(at(null)).toBeNull();
    expect(at('dana@example.com')).toBe('dana@example.com');
  });

  it('leaves out, by name, whoever has no usable number or name', () => {
    const { rows, refused } = toGuestRows(
      'event-1',
      [
        DANA,
        { fullName: 'דודה מרים', phone: '123', normalizedPhone: null },
        { fullName: 'א', phone: '0521234567', normalizedPhone: '+972521234567' },
      ],
      'csv',
    );

    expect(rows).toHaveLength(1);
    expect(refused).toEqual(['דודה מרים: 123', 'א: 0521234567']);
  });

  it('cuts a name to what the column holds', () => {
    const { rows } = toGuestRows('event-1', [{ ...DANA, fullName: 'א'.repeat(300) }], 'csv');

    expect(rows[0]?.full_name).toHaveLength(120);
  });

  it('counts the rows folded into another with the same number', () => {
    const { rows, repeated } = toGuestRows(
      'event-1',
      [DANA, { ...DANA, fullName: 'דנה ואבי כהן' }],
      'csv',
    );

    expect(rows.map((row) => row.full_name)).toEqual(['דנה ואבי כהן']);
    expect(repeated).toBe(1);
  });
});

describe('isGuestEmail', () => {
  it('agrees with the constraint on the column', () => {
    expect(isGuestEmail('dana@example.co.il')).toBe(true);
    expect(isGuestEmail('dana@home')).toBe(false);
    expect(isGuestEmail('dana cohen@example.com')).toBe(false);
    expect(isGuestEmail(`${'a'.repeat(320)}@example.com`)).toBe(false);
  });
});
