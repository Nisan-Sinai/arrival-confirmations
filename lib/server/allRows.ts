import 'server-only';

/** What Supabase returns at most for one request, whatever the query asked for. */
const PAGE_ROWS = 1_000;

type Page<Row> = PromiseLike<{
  readonly data: readonly Row[] | null;
  readonly error: { readonly code?: string } | null;
}>;

/**
 * Every row a query has, rather than the first thousand.
 *
 * The ceiling is silent: an event with 1,200 replies came back as 1,000 of them with no
 * error, and the number of people the host was told to give the caterer was short by the
 * rest. The query passed in needs an order with no ties, or a row can fall between pages.
 */
export async function fetchAllRows<Row>(
  what: string,
  page: (from: number, to: number) => Page<Row>,
): Promise<Row[]> {
  const rows: Row[] = [];
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + PAGE_ROWS - 1);
    if (error !== null || data === null) {
      throw new Error(`Reading ${what} failed: ${error?.code ?? 'no data'}`);
    }
    rows.push(...data);
    if (data.length < PAGE_ROWS) return rows;
  }
}
