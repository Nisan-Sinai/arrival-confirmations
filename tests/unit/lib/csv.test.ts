import { describe, expect, it } from 'vitest';

import { buildCsv } from '@/lib/csv';

const line = (...cells: (string | number)[]) => buildCsv([cells]).slice(1);

describe('a file for Excel', () => {
  it('starts with the mark that makes Excel read Hebrew, and ends lines its way', () => {
    expect(buildCsv([['שם'], ['רות']])).toBe('\uFEFFשם\r\nרות');
  });

  it('keeps commas, quotes and line breaks inside their cell', () => {
    expect(line('לוי, רות', 'בע"מ', 'שורה\nושורה', 3)).toBe('"לוי, רות","בע""מ","שורה\nושורה",3');
  });

  it.each(['=1+1', '+1+1', '-1+1', '@SUM(A1)', '\t=1'])('has %s read as text', (typed) => {
    expect(line(typed)).toBe(`'${typed}`);
  });

  it('quotes a formula that holds a comma after it is made text', () => {
    expect(line('=HYPERLINK("a","b")')).toBe('"\'=HYPERLINK(""a"",""b"")"');
  });

  it('leaves numbers and phone numbers as they are', () => {
    expect(line(-4, '+972501112222', '050-1112222')).toBe('-4,+972501112222,050-1112222');
  });
});
