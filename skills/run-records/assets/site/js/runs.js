// Reports tab, "Runs": simulation runs, each with its full conditions, and two to four of them side by side.
// A run is one JSON record that the simulation code writes and sends (tools/run_record.py → functions/api/run.js); the format is in
// RUN-RECORD.md, the names of the numbers in run-rules.js. The page asks functions/api/runs.js and shows everything as plain text.
// Deep links: #reports/runs · #reports/runs/<id> · #reports/runs/<id>,<id> (compare). The row "Reports · Runs" stays away until the
// first record is there. It is the second page of the Reports tab: createReports({ runs: createRuns({ team, me }) }) (team-reports).
import { $, $$, esc, api } from "./ailog-util.js";
import { t, LANG, day } from "./report-strings.js";
import { notLoaded, waiting } from "./load.js";
import { RULES, ruleOf, nameOf, againstOf } from "./run-rules.js";
import "./run-strings.js";

const MOST = 4; // side by side
// The conditions in the order in which RUN-RECORD.md and a note's section "Simulation conditions" give them
const PARTS = ["purpose", "target", "model", "parameters", "operation", "environment", "numerics", "random", "run", "repeat", "limits"];

/** A number as text: 4 significant digits, large ones and those below `small` as 9.18×10⁻³. The full value is in the title. */
function num(v, small = 0.01) {
  if (typeof v !== "number") return esc(v);
  const a = Math.abs(v), short = Number(v.toPrecision(4));
  let s = String(short);
  if (a && (a < small || a >= 1e5)) { const [m, e] = short.toExponential().split("e"); s = `${m}×10<sup>${Number(e)}</sup>`; }
  return `<span${short === v ? "" : ` title="${v}"`}>${s.replace(/-/g, "−")}</span>`;
}

/** team: data/team.json (members with id and shown name, repo, branch) · me(): the signed-in member { id }, or null */
export function createRuns({ team, me = () => null }) {
  const box = $("#rp-runs"), tabs = $("#rp-tabs");
  const full = new Map(); // id → the whole record; a record never changes
  const pick = new Set(), f = { task: "", member: "" };
  let items = null, at = "", seq = 0, failed = false; // items: null until the list has come once; failed: the last ask got no answer

  const person = (id) => { const m = team.members.find((x) => x.id === id); return (m && ((LANG === "ko" && m.ko) || m.name)) || id; };
  const load = async () => { try { items = (await api("/api/runs")).items; failed = false; } catch (e) { failed = true; } return items; };
  const need = async (ids) => {
    const miss = ids.filter((id) => !full.has(id));
    if (miss.length) for (const r of (await api("/api/runs?" + miss.map((id) => "id=" + encodeURIComponent(id)).join("&"))).runs) full.set(r.id, r);
    return ids.map((id) => full.get(id)).filter(Boolean);
  };

  const unit = (u) => (u && !["-", "–", "none"].includes(u) ? ` <i>${esc(u)}</i>` : "");
  const rate = (m) => ((ruleOf(m.name).rule || {}).power ? 1 : 0.01); // a rate is always a power of ten, to compare several at a glance
  const over = (m) => m.limit !== undefined && m.value > m.limit;
  const value = (m) => `<b class="${over(m) ? "over" : ""}">${num(m.value, rate(m))}</b>${unit(m.unit)}`;
  const status = (r) => (r.status === "check" ? `<span class="rn-check">${esc(t("rn.check"))}</span>` : `<span>${esc(t("rn.result"))}</span>`);
  const meta = (r) => `<span>${esc(r.task)}</span><span>${esc(person(r.member))}</span><time datetime="${esc(r.date || r.id.slice(0, 10))}">${esc(day(r.date || r.id.slice(0, 10)))}</time>${status(r)}`;

  /* ---------- the list ---------- */
  const chips = (key, list, label) => {
    const rows = items.filter((r) => ["task", "member"].every((k) => k === key || !f[k] || r[k] === f[k]));
    return `<div class="rn-chips" role="group">${["", ...list].map((v) => `<button type="button" data-k="${key}" data-v="${esc(v)}" aria-pressed="${f[key] === v}">${esc(v ? label(v) : t("rn.any"))}<small>${rows.filter((r) => !v || r[key] === v).length}</small></button>`).join("")}</div>`;
  };
  const bar = () => `<p class="rn-bar"${pick.size ? "" : " hidden"}><span>${esc(t(pick.size < 2 ? "rn.one" : "rn.some", { n: pick.size }))}</span><button type="button" class="btn ghost small" data-clear>${esc(t("rn.clear"))}</button><button type="button" class="btn primary small" data-compare${pick.size < 2 ? " disabled" : ""}>${esc(t("rn.compare"))}</button></p>`;
  function list() {
    const people = [...new Set(items.map((r) => r.member))];
    const rows = items.filter((r) => (!f.task || r.task === f.task) && (!f.member || r.member === f.member));
    box.innerHTML = `<div class="rn-f">${chips("task", RULES.tasks.filter((x) => items.some((r) => r.task === x)), (v) => v)}${people.length > 1 ? chips("member", people, person) : ""}</div>
      <div class="rn-list">${rows.map((r) => `<div class="rn-r"><label class="rn-tick"><input type="checkbox" data-id="${esc(r.id)}"${pick.has(r.id) ? " checked" : pick.size >= MOST ? " disabled" : ""}><span class="rn-sr">${esc(t("rn.tick", { title: r.title }))}</span></label>
        <a href="#reports/runs/${esc(r.id)}"><h3>${esc(r.title)}</h3><p class="rn-m">${meta(r)}</p></a>
        <dl>${r.main.map((m) => `<div><dt>${esc(name(m.name))}${m.case ? `<small>${esc(m.case)}</small>` : ""}</dt><dd>${value(m)}</dd></div>`).join("")}</dl></div>`).join("") || `<p class="rn-none">${esc(t("rn.empty"))}</p>`}</div>${bar()}`;
  }
  const name = (n) => nameOf(n, LANG);

  /* ---------- conditions as text ---------- */
  const lines = (r, k) => {
    const c = r.conditions;
    if (k === "model") return [[t("rn.on"), c.model_on.join(" · ")], [t("rn.off"), c.model_off.join(" · ")]];
    if (k === "random") return c.random === "none" ? [["", t("rn.none")]] : [[t("rn.seed"), c.random.seed], [t("rn.gen"), c.random.generator], [t("rn.split"), c.random.split]];
    if (k === "run") return ["script", "command", "commit", "versions", "hardware", "seconds"].map((x) => [t("rn.r." + x), x === "seconds" ? c.run.seconds + " s" : c.run[x]]);
    return [["", c[k]]];
  };
  const params = (c) => `<div class="tbl"><table><thead><tr>${["sym", "mean", "val", "unit", "src"].map((x) => `<th>${esc(t("rn.p." + x))}</th>`).join("")}</tr></thead><tbody>${c.parameters.map((p) => `<tr><td>${esc(p.symbol)}</td><td>${esc(p.meaning)}</td><td class="n">${num(p.value)}</td><td>${esc(p.unit)}</td><td>${esc(p.source)}</td></tr>`).join("")}</tbody></table></div>`;
  const git = (p) => `https://github.com/${team.repo}/blob/${team.branch}/${p}`;
  const out = (u, words) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(words)}<span class="ext" aria-hidden="true">↗</span></a>`;
  const back = () => `<p class="rn-back"><a href="#reports/runs">${esc(t("rn.all"))}</a></p>`;

  /* ---------- one run ---------- */
  function one(r) {
    const mine = r.member === (me() || {}).id;
    return `${back()}<header class="rp-head"><h1 class="page-h">${esc(r.title)}</h1><p class="rp-meta">${meta(r)}<button type="button" data-copy="${esc(r.id)}">${esc(t("rn.copy"))}</button>${r.note ? out(git(r.note), t("rn.note")) : ""}${r.baseline ? `<a href="#reports/runs/${esc(r.baseline)},${esc(r.id)}">${esc(t("rn.base"))}</a>` : ""}${mine ? `<button type="button" class="rn-del" data-del="${esc(r.id)}">${esc(t("rn.del"))}</button>` : ""}</p></header>
      ${r.status === "check" ? `<p class="rn-warn">${esc(t("rn.checkNote"))}</p>` : ""}
      <section><h2>${esc(t("rn.metrics"))}</h2>${metrics([r])}</section>
      <section><h2>${esc(t("rn.cond"))}</h2><dl class="rn-c">${PARTS.map((k) => `<div><dt>${esc(t("rn.c." + k))}</dt><dd>${k === "parameters" ? params(r.conditions) : lines(r, k).map(([a, b]) => `<p>${a ? `<b>${esc(a)}</b>` : ""}${esc(b)}</p>`).join("")}</dd></div>`).join("")}</dl></section>
      ${r.tables.map((x) => `<section><h2>${esc(x.title)}</h2><div class="tbl"><table><thead><tr>${x.columns.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${x.rows.map((l) => `<tr>${l.map((c) => `<td${typeof c === "number" ? ' class="n"' : ""}>${num(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div></section>`).join("")}
      ${r.files.length ? `<section><h2>${esc(t("rn.files"))}</h2><ul class="rn-files">${r.files.map((x) => `<li>${out(x.url, x.name)}<code>SHA-256 ${esc(x.sha256)}</code></li>`).join("")}</ul></section>` : ""}`;
  }

  /* ---------- two to four side by side ---------- */
  const headRow = (runs) => `<thead><tr><td></td>${runs.map((r) => `<th scope="col"><a href="#reports/runs/${esc(r.id)}">${esc(r.title)}</a><span class="rn-m">${meta(r)}</span></th>`).join("")}</tr></thead>`;
  function metrics(runs) {
    const keys = [];
    for (const r of runs) for (const m of r.metrics) if (!keys.some((k) => k.name === m.name && k.case === m.case)) keys.push({ name: m.name, case: m.case });
    const names = [...new Set(keys.map((k) => k.name))];
    const sub = (m) => [m.error !== undefined ? `± ${num(m.error, rate(m))}` : "", m.limit !== undefined ? `${esc(t("rn.limit"))} ${num(m.limit, rate(m))}` : "", esc(againstOf(m, LANG))].filter(Boolean).map((x) => `<small>${x}</small>`).join("");
    return `<div class="tbl"><table class="rn-t">${runs.length > 1 ? headRow(runs) : ""}<tbody>${names.map((n) => keys.filter((k) => k.name === n).map((k) => `<tr><th scope="row">${esc(name(n))}${k.case ? `<small>${esc(k.case)}</small>` : ""}</th>${runs.map((r) => { const m = r.metrics.find((x) => x.name === n && x.case === k.case); return `<td>${m ? value(m) + sub(m) : '<span class="rn-no">–</span>'}</td>`; }).join("")}</tr>`).join("")).join("")}</tbody></table></div>`;
  }
  function compare(runs) {
    const rows = []; // { label, small, cells: [html], same }
    const add = (label, small, raw, html) => rows.push({ label, small, html, same: raw.every((x) => x === raw[0]) });
    const symbols = [...new Set(runs.flatMap((r) => r.conditions.parameters.map((p) => p.symbol)))];
    for (const s of symbols) {
      const l = runs.map((r) => r.conditions.parameters.find((p) => p.symbol === s));
      add(s, l.find(Boolean).meaning, l.map((p) => (p ? JSON.stringify([p.value, p.unit]) : "")), l.map((p) => (p ? `${num(p.value)}${unit(p.unit)}` : '<span class="rn-no">–</span>')));
    }
    // the terms of the model one by one: on, off or not named
    const terms = [...new Set(runs.flatMap((r) => [...r.conditions.model_on, ...r.conditions.model_off]))].filter((x) => x !== "none");
    for (const x of terms) { const l = runs.map((r) => (r.conditions.model_on.includes(x) ? "on" : r.conditions.model_off.includes(x) ? "off" : "")); add(x, t("rn.c.model"), l, l.map((v) => (v ? esc(t("rn." + v)) : '<span class="rn-no">–</span>'))); }
    for (const k of PARTS) {
      if (["model", "parameters"].includes(k)) continue;
      const l = runs.map((r) => lines(r, k));
      const heads = [...new Set(l.flat().map((x) => x[0]))];
      for (const h of heads) { const c = l.map((x) => { const y = x.find((z) => z[0] === h); return y ? String(y[1]) : ""; }); add(t("rn.c." + k), h, c, c.map((v) => (v ? esc(v) : '<span class="rn-no">–</span>'))); }
    }
    const tr = (r) => `<tr><th scope="row">${esc(r.label)}${r.small ? `<small>${esc(r.small)}</small>` : ""}</th>${r.html.map((h) => `<td>${h}</td>`).join("")}</tr>`;
    const diff = rows.filter((r) => !r.same), same = rows.filter((r) => r.same);
    return `${back()}<h1 class="page-h">${esc(t("rn.h", { n: runs.length }))}</h1>
      <section><h2>${esc(t("rn.metrics"))}</h2>${metrics(runs)}</section>
      <section><h2>${esc(t("rn.diff"))}</h2>${diff.length ? `<div class="tbl"><table class="rn-t">${headRow(runs)}<tbody>${diff.map(tr).join("")}</tbody></table></div>` : `<p>${esc(t("rn.nodiff"))}</p>`}</section>
      ${same.length ? `<details class="rn-same"><summary>${esc(t("rn.same", { n: same.length }))}</summary><div class="tbl"><table class="rn-t"><tbody>${same.map((r) => `<tr><th scope="row">${esc(r.label)}${r.small ? `<small>${esc(r.small)}</small>` : ""}</th><td>${r.html[0]}</td></tr>`).join("")}</tbody></table></div></details>` : ""}`;
  }

  async function paint() {
    const my = ++seq, ids = at.split(",").filter(Boolean).slice(0, MOST);
    const again = async () => { await load(); await paint(); };
    if (!ids.length) { if (items) list(); else notLoaded(box, again); return; }
    let runs = null;
    try { runs = await need(ids); } catch (e) { /* said below */ }
    if (my !== seq) return;
    if (!runs) { notLoaded(box, again); return; }
    box.innerHTML = runs.length > 1 ? compare(runs) : runs.length ? one(runs[0]) : `${back()}<p class="rn-none">${esc(t("rn.gone"))}</p>`;
  }

  box.addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.k) { f[b.dataset.k] = b.dataset.v; list(); $(`[data-k="${b.dataset.k}"][data-v="${CSS.escape(b.dataset.v)}"]`, box).focus(); }
    if ("clear" in b.dataset) { pick.clear(); list(); }
    if ("compare" in b.dataset) location.hash = "#reports/runs/" + [...pick].join(",");
    if (b.dataset.copy) {
      const r = full.get(b.dataset.copy).conditions.run;
      try { await navigator.clipboard.writeText(r.command); b.textContent = t("rn.copied"); } catch (err) { b.textContent = r.command; }
      setTimeout(() => { b.textContent = t("rn.copy"); }, 1600);
    }
    if (b.dataset.del) {
      if (!b.classList.contains("sure")) { b.classList.add("sure"); b.textContent = t("rn.sure"); setTimeout(() => { b.classList.remove("sure"); b.textContent = t("rn.del"); }, 4000); return; }
      b.disabled = true;
      try { await api("/api/runs?id=" + encodeURIComponent(b.dataset.del), { method: "DELETE" }); full.delete(b.dataset.del); pick.delete(b.dataset.del); await load(); location.hash = "#reports/runs"; } catch (err) { b.disabled = false; b.textContent = t("rn.fail"); }
    }
  });
  box.addEventListener("change", (e) => {
    const id = e.target.dataset.id;
    if (!id) return;
    if (e.target.checked) pick.add(id); else pick.delete(id);
    $$("input[data-id]", box).forEach((x) => { x.disabled = pick.size >= MOST && !x.checked; });
    $(".rn-bar", box).outerHTML = bar();
  });
  window.addEventListener("site:lang", () => { if (!box.hidden && (items || at)) paint(); });

  return {
    /** Shows or hides the row "Reports · Runs": it is there once a run is. */
    async ready() { if (!items) await load(); tabs.parentElement.hidden = !(items || []).length && !failed; return (items || []).length > 0; },
    async show(ids) { at = ids || ""; waiting(box); await load(); await paint(); },
    hide() { seq++; },
  };
}
