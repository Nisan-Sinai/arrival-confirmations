import type { SupabaseClient } from '@supabase/supabase-js';

type Row = Record<string, unknown>;
type Kind = 'select' | 'insert' | 'update' | 'upsert' | 'delete';

interface Write {
  readonly table: string;
  readonly kind: Exclude<Kind, 'select'>;
  readonly values: unknown;
  /** The rows it reached, by id. */
  readonly ids: readonly unknown[];
}

/** What a hosted project returns at most for one request, and says nothing about. */
const MAX_ROWS = 1_000;

/**
 * Tables in memory behind the part of the Supabase client the server actions use.
 *
 * A mock per call can only repeat what the action was written to do. These actions went
 * wrong in what was left in the table afterwards, so that is what their tests look at.
 */
export function fakeSupabase(tables: Record<string, Row[]>, user: Row | null = { id: 'host-1' }) {
  const writes: Write[] = [];
  const failures = new Set<string>();
  const calls: { readonly name: string; readonly args: Row }[] = [];
  const answers = new Map<string, (args: Row) => unknown>();
  let nextId = 1;

  class Query implements PromiseLike<unknown> {
    private kind: Kind = 'select';
    private values: unknown = null;
    private conflict: string[] = [];
    private filters: ((row: Row) => boolean)[] = [];
    private sort: string[] = [];
    private window: [number, number] = [0, MAX_ROWS - 1];
    private one = false;
    private countOnly = false;

    constructor(private readonly table: string) {}

    select(_columns?: string, options?: { readonly head?: boolean }) {
      this.countOnly = options?.head === true;
      return this;
    }
    insert(values: unknown) {
      return this.write('insert', values);
    }
    update(values: unknown) {
      return this.write('update', values);
    }
    upsert(values: unknown, options: { readonly onConflict: string }) {
      this.conflict = options.onConflict.split(',');
      return this.write('upsert', values);
    }
    delete() {
      return this.write('delete', null);
    }
    eq(column: string, value: unknown) {
      return this.where((row) => row[column] === value);
    }
    neq(column: string, value: unknown) {
      return this.where((row) => row[column] !== value);
    }
    is(column: string, value: unknown) {
      return this.where((row) => (row[column] ?? null) === value);
    }
    lte(column: string, value: string) {
      return this.where((row) => String(row[column]) <= value);
    }
    in(column: string, values: readonly unknown[]) {
      return this.where((row) => values.includes(row[column]));
    }
    /** `column.eq.value,column.eq."value"` */
    or(expression: string) {
      const options = expression.split(',').map((part) => part.split('.eq.'));
      return this.where((row) =>
        options.some(([column = '', value = '']) => row[column] === value.replaceAll('"', '')),
      );
    }
    order(column: string) {
      this.sort.push(column);
      return this;
    }
    range(from: number, to: number) {
      this.window = [from, Math.min(to, from + MAX_ROWS - 1)];
      return this;
    }
    limit(count: number) {
      return this.range(0, count - 1);
    }
    maybeSingle() {
      this.one = true;
      return this;
    }
    single() {
      return this.maybeSingle();
    }
    overrideTypes() {
      return this;
    }
    then<Result, Failure>(
      resolve?: ((value: unknown) => Result | PromiseLike<Result>) | null,
      reject?: ((reason: unknown) => Failure | PromiseLike<Failure>) | null,
    ): Promise<Result | Failure> {
      return Promise.resolve()
        .then(() => this.run())
        .then(resolve as never, reject as never);
    }

    private write(kind: Write['kind'], values: unknown) {
      this.kind = kind;
      this.values = values;
      return this;
    }
    private where(filter: (row: Row) => boolean) {
      this.filters.push(filter);
      return this;
    }

    private run() {
      if (failures.has(`${this.kind} ${this.table}`)) {
        return { data: null, count: null, error: { code: 'XX000', message: 'refused' } };
      }
      const rows = (tables[this.table] ??= []);
      let reached = rows.filter((row) => this.filters.every((filter) => filter(row)));

      if (this.kind === 'insert' || this.kind === 'upsert') {
        const incoming = (Array.isArray(this.values) ? this.values : [this.values]) as Row[];
        reached = incoming.map((values) => {
          const existing =
            this.kind === 'upsert'
              ? rows.find((row) => this.conflict.every((column) => row[column] === values[column]))
              : undefined;
          if (existing !== undefined) return Object.assign(existing, values);
          const row = { id: `${this.table}-${nextId++}`, ...values };
          rows.push(row);
          return row;
        });
      }
      if (this.kind === 'update') reached.forEach((row) => Object.assign(row, this.values));
      if (this.kind === 'delete') {
        tables[this.table] = rows.filter((row) => !reached.includes(row));
      }
      if (this.kind !== 'select') {
        const ids = reached.map((row) => row['id']);
        writes.push({ table: this.table, kind: this.kind, values: this.values, ids });
      }

      if (this.countOnly) return { data: null, count: reached.length, error: null };
      const sorted = [...reached].sort((a, b) => {
        const column = this.sort.find((name) => a[name] !== b[name]);
        return column === undefined ? 0 : String(a[column]) < String(b[column]) ? -1 : 1;
      });
      const page = sorted.slice(this.window[0], this.window[1] + 1).map((row) => ({ ...row }));
      return { data: this.one ? (page[0] ?? null) : page, count: null, error: null };
    }
  }

  const client = {
    auth: {
      getUser: () => Promise.resolve({ data: { user } }),
    },
    from: (table: string) => new Query(table),
    rpc: (name: string, args: Row) => {
      calls.push({ name, args });
      return Promise.resolve({ data: answers.get(name)?.(args) ?? null, error: null });
    },
  } as unknown as SupabaseClient;

  return {
    client,
    writes,
    calls,
    rows: (table: string): Row[] => tables[table] ?? [],
    row: (table: string, id: string): Row | undefined =>
      (tables[table] ?? []).find((row) => row['id'] === id),
    /** Makes every later request of this kind to this table come back with an error. */
    refuse: (kind: Kind, table: string) => void failures.add(`${kind} ${table}`),
    answer: (name: string, reply: (args: Row) => unknown) => void answers.set(name, reply),
  };
}

/** `redirect` stops an action by throwing. This is where it was going. */
export async function redirectOf(action: Promise<unknown>): Promise<string> {
  try {
    await action;
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message.startsWith('redirect:')) return decodeURIComponent(message.slice(9));
    throw error;
  }
  throw new Error('The action did not redirect');
}

export function formOf(
  fields: Readonly<Record<string, string | File | readonly string[]>>,
): FormData {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    for (const item of Array.isArray(value) ? value : [value]) form.append(name, item);
  }
  return form;
}
