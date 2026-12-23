// Tables in D1 that make themselves on first use.
//   const db = store([ "CREATE TABLE IF NOT EXISTS …", … ]);     once, at the top of a module
//   const d = await db(env);                                      in every function that needs the database (binding DB)
// The statements run once per isolate, in one round trip (and again for another database, or after a failure), so nobody has
// to open the Cloudflare dashboard for a new table, and an ordinary request pays nothing for it.
// A table that already has rows is only ever added to:
//   store([ … ], [["polls", "place", "TEXT NOT NULL DEFAULT ''"]])
// adds that column where it is missing. It needs a default, and stays out of its CREATE TABLE. So an older deploy still works
// on the same database, and a deploy can be taken back.
async function addColumns(d, added) {
  for (const [table, col, type] of added) {
    try { await d.prepare(`SELECT ${col} FROM ${table} LIMIT 0`).all(); continue; } catch (e) { /* not there yet */ }
    try { await d.prepare(`ALTER TABLE ${table} ADD COLUMN ${col} ${type}`).run(); } catch (e) {
      if (!/duplicate column/i.test(String((e && e.message) || e))) throw e; // another request added it just now
    }
  }
}

export function store(schema, added = []) {
  let made = null; // { db, p }: the database this isolate has the tables in
  return async (env) => {
    const d = env.DB, base = d.of || d; // .of: lib/meter.js counts in front of the same database
    if (!made || made.db !== base) {
      const m = { db: base, p: d.batch(schema.map((s) => d.prepare(s))).then(() => addColumns(d, added)) };
      m.p.catch(() => { if (made === m) made = null; });
      made = m;
    }
    await made.p;
    return d;
  };
}
