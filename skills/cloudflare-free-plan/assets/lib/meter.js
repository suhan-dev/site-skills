// How many rows of D1 one request costs. D1 says it with every answer (meta.rows_read, meta.rows_written), also in a local run with
// wrangler; this adds them up. lib/api.js uses it when the variable METER is set (.dev.vars: METER=1), and the answer then carries
//   Server-Timing: rows;desc="read 12, written 1, queries 3"
// which the browser shows in the Network panel, under Timing. Switch it on, use a feature for a minute, and read off its price.
/** meter(DB) → { db, sum() }: db stands in for the binding, sum() is { read, written, queries } so far. */
export function meter(DB) {
  const all = { read: 0, written: 0, queries: 0 };
  const add = (r) => { all.queries++; all.read += (r && r.meta && r.meta.rows_read) || 0; all.written += (r && r.meta && r.meta.rows_written) || 0; return r; };
  const wrap = (st) => ({
    st,
    bind: (...a) => wrap(st.bind(...a)),
    all: async () => add(await st.all()),
    run: async () => add(await st.run()),
    first: async (col) => { const row = add(await st.all()).results[0]; return !row ? null : col === undefined ? row : row[col]; }, // first() itself says no price
  });
  const db = {
    of: DB, // lib/store.js: the database these tables are in
    prepare: (sql) => wrap(DB.prepare(sql)),
    batch: async (list) => (await DB.batch(list.map((s) => s.st || s))).map(add),
  };
  return { db, sum: () => ({ ...all }) };
}
