import { describe, expect, it, vi } from 'vitest';

import { fetchAllRows } from '@/lib/server/allRows';

const pageOf = (total: number) =>
  vi.fn((from: number, to: number) =>
    Promise.resolve({
      data: Array.from({ length: Math.max(0, Math.min(total, to + 1) - from) }, (_, i) => from + i),
      error: null,
    }),
  );

describe('fetchAllRows', () => {
  it.each([
    [0, 1],
    [999, 1],
    [1_000, 2],
    [2_345, 3],
  ])('reads all %i rows in %i requests', async (total, requests) => {
    const page = pageOf(total);
    const rows = await fetchAllRows('guests', page);

    expect(rows).toHaveLength(total);
    expect(new Set(rows).size).toBe(total);
    expect(page).toHaveBeenCalledTimes(requests);
  });

  it('fails rather than returning part of the list', async () => {
    const refused = () => Promise.resolve({ data: null, error: { code: '42501' } });
    await expect(fetchAllRows('replies', refused)).rejects.toThrow('Reading replies failed: 42501');

    const nothing = () => Promise.resolve({ data: null, error: null });
    await expect(fetchAllRows('replies', nothing)).rejects.toThrow('no data');
  });
});
