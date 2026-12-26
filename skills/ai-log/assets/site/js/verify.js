// AI log tab, "Verification": every result the team took from an AI tool or a paper, and how it was checked. Rows come from
// verification/<id>/<id>-<topic>.csv through the build (build_verification.py → /data/verification.json); the format is in
// verification/README.md. "Copy table" and "CSV" give the rows on screen for a report's appendix.
// Deep links: #ai/checks · #ai/checks/<row id> (a report cites it) · #ai/checks/<topic or conversation>
import { $, esc, GCOLORS, fileOf, notLoaded, waiting } from "./ailog-util.js";
import { t, LANG } from "./i18n.js";
import { dayText } from "./ailog-strings.js";
import { TOOLS } from "./ailog-parse.js";

const STATUS = ["verified", "pending", "rejected"], KINDS = ["ai", "literature"];
const MARK = { verified: "M4.4 8.3 7 10.8l4.8-5.4", pending: "M5 8h6", rejected: "m5.4 5.4 5.2 5.2M10.6 5.4l-5.2 5.2" };
const mark = (s) => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${MARK[s]}"/></svg>`;
// a file name or a conversation id as a title: "heat-model-check" → "Heat model check" (and "ai" as "AI")
const titleOf = (id) => { const s = id.replace(/-/g, " "); return s.charAt(0).toUpperCase() + s.slice(1).replace(/\bai\b/gi, "AI"); };

/** team: team.json (repo, branch, members) · data: where the build puts the rows */
export function createVerify({ team, data = "/data/verification.json" }) {
  const box = $("#ai-checks");
  let topics = null, only = "", mark1 = "";
  const f = { status: "", kind: "", member: "", q: "" };

  const file = fileOf(data, (d) => Array.isArray(d.topics));
  const load = async () => { const d = await file(); topics = d && d.topics; return !!d; }; // topics: null when they didn't come
  const person = (id) => team.members.find((m) => m.id === id) || { id, colorId: "8" };
  const nm = (m) => (LANG === "ko" && m.ko) || m.name || m.id;
  const all = () => topics.flatMap((x) => x.rows.map((r) => ({ ...r, topic: x.id, member: x.member })));
  const words = (r) => `${r.id} ${r.tool} ${r.asked} ${r.result} ${r.how} ${r.refs.map((x) => x.t).join(" ")}`.toLowerCase();
  // `but`: leave one filter out, to count what its buttons would show
  const pass = (r, but) => (!only || r.topic === only || r.conversation.split("/")[1] === only)
    && ["status", "kind", "member"].every((k) => k === but || !f[k] || r[k] === f[k])
    && f.q.trim().toLowerCase().split(/\s+/).every((w) => words(r).includes(w));

  // a reference: a web address, a file of the repository (p), or a commit (c); anything else is words
  const ref = (x) => {
    const u = x.u || (x.p ? `https://github.com/${team.repo}/${/\/$/.test(x.p) ? "tree" : "blob"}/${team.branch || "main"}/${x.p}` : x.c ? `https://github.com/${team.repo}/commit/${x.c}` : "");
    return u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(x.t)}</a>` : `<span>${esc(x.t)}</span>`;
  };
  // a topic without the member's id its file name starts with: their name stands beside it
  const topicTitle = (id) => { const x = topics.find((y) => y.id === id); return titleOf(x && id.startsWith(x.member + "-") ? id.slice(x.member.length + 1) : id); };
  const talk = (key, words) => { const [m, id] = key.split("/"); return `<a href="#ai/${esc(m)}/${encodeURIComponent(id)}">${esc(words)}</a>`; };

  function row(r, conv) {
    const cls = r.tool === TOOLS["claude-code"] ? "cc" : r.tool === TOOLS.codex ? "cx" : "";
    const tool = `<span${r.kind === "ai" && cls ? ` class="${cls}"` : ""}>${esc(r.tool)}</span>`;
    const by = r.checked_by && r.checked_by !== r.tool ? `<span>${esc(t("vf.by", { who: team.members.some((m) => m.id === r.checked_by) ? nm(person(r.checked_by)) : r.checked_by }))}</span>` : "";
    return `<article class="vf-r${r.id === mark1 ? " on" : ""}" id="vf-${esc(r.id)}">
      <p class="vf-s ${esc(r.status)}">${mark(r.status)}<b>${esc(t("vf." + r.status))}</b><a href="#ai/checks/${esc(r.id)}">${esc(r.id)}</a></p>
      <div class="vf-q"><h3>${esc(r.asked)}</h3><p>${esc(r.result)}</p><p class="vf-m">${tool}<time datetime="${esc(r.date)}">${esc(dayText(r.date))}</time></p></div>
      <div class="vf-c"><p>${r.check !== "none" || !r.how ? `<b>${esc(t("vf.c." + r.check))}</b>` : ""}${esc(r.how)}</p><p class="vf-m">${by}${r.refs.map(ref).join("")}${conv && r.conversation ? talk(r.conversation, t("vf.conv")) : ""}</p></div></article>`;
  }

  // a row of filters with counts. The status row starts with "All"; in the others a second tap on the same one clears it
  function chips(key, list, label) {
    const rows = all().filter((r) => pass(r, key));
    const n = (v) => rows.filter((r) => !v || r[key] === v).length;
    return `<div class="ai-chips" role="group">${(key === "status" ? ["", ...list] : list).map((v) => `<button type="button" data-k="${key}" data-v="${esc(v)}" aria-pressed="${f[key] === v}">${esc(v ? label(v) : t("ai.all"))}<small>${n(v)}</small></button>`).join("")}</div>`;
  }
  function paint() {
    const rows = all();
    if (!rows.length) { box.innerHTML = `<p class="ai-none">${esc(t("vf.empty"))}</p>`; return; }
    const people = [...new Set(rows.map((r) => r.member))];
    if (!box.querySelector(".vf-bar")) {
      box.innerHTML = `<div class="vf-bar"><div class="vf-f"></div><input class="ai-q" type="search" placeholder="${esc(t("ai.search"))}" aria-label="${esc(t("ai.search"))}" value="${esc(f.q)}">
        <span class="vf-x"><button type="button" class="btn ghost small" data-copy>${esc(t("vf.copy"))}</button><button type="button" class="btn ghost small" data-csv>CSV</button></span></div><div class="vf-list"></div>`;
    }
    $(".vf-f", box).innerHTML = (only ? `<button type="button" class="vf-only" data-clear aria-label="${esc(t("vf.clear"))}">${esc(topicTitle(only))}<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${MARK.rejected}"/></svg></button>` : "")
      + chips("status", STATUS, (v) => t("vf." + v)) + chips("kind", KINDS, (v) => t("vf." + v)) + (people.length > 1 ? chips("member", people, (v) => nm(person(v))) : "");
    let html = "";
    for (const x of topics) {
      const mine = rows.filter((r) => r.topic === x.id && r.member === x.member && pass(r));
      if (!mine.length) continue;
      const conv = new Set(x.rows.map((r) => r.conversation)); // one conversation for the whole topic: a single link by its title
      const one = conv.size === 1 ? [...conv][0] : "";
      html += `<section><h2 class="vf-h">${esc(topicTitle(x.id))}<small style="--c:${GCOLORS[person(x.member).colorId] || "var(--ink4)"}">${esc(nm(person(x.member)))}</small>${one ? talk(one, t("vf.conv")) : ""}</h2>${mine.map((r) => row(r, !one)).join("")}</section>`;
    }
    $(".vf-list", box).innerHTML = html || `<p class="ai-none">${esc(t("vf.nomatch"))}</p>`;
  }

  /* ---------- the appendix table: always English, as the rows are ---------- */
  const shownRows = () => all().filter((r) => pass(r));
  const cell = (s) => String(s).replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();
  const EN = { paper: "Paper", script: "Script", derivation: "Derivation", test: "Test", none: "Not checked", verified: "Verified", pending: "Pending", rejected: "Rejected" };
  const markdown = (rows) => ["| ID | Tool or source | Question | Result | How it was checked | Status |", "|---|---|---|---|---|---|",
    ...rows.map((r) => "| " + [r.id, r.tool, r.asked, r.result, `${EN[r.check]}. ${r.how}`, EN[r.status]].map(cell).join(" | ") + " |")].join("\n") + "\n";
  // a reference as it was written in the CSV: path, commit:<sha>, doi:<doi>, or the address
  const raw = (x) => (x.p ? x.p : x.c ? "commit:" + x.c : x.u ? (/^https:\/\/doi\.org\//.test(x.u) && x.u.endsWith(x.t) && !x.t.startsWith("doi.org") ? "doi:" + x.t : x.u) : x.t);
  const COLS = ["id", "date", "kind", "tool", "asked", "result", "check", "how", "status", "checked_by", "refs", "conversation"];
  const csv = (rows) => [COLS.join(","), ...rows.map((r) => COLS.map((k) => { const s = k === "refs" ? r.refs.map(raw).join(" ") : String(r[k] ?? ""); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(","))].join("\r\n") + "\r\n";

  box.addEventListener("input", (e) => { if (e.target.matches(".ai-q")) { f.q = e.target.value; paint(); } });
  box.addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.k) { f[b.dataset.k] = f[b.dataset.k] === b.dataset.v ? "" : b.dataset.v; paint(); } else if ("clear" in b.dataset) location.hash = "#ai/checks";
    else if ("copy" in b.dataset) {
      try { await navigator.clipboard.writeText(markdown(shownRows())); b.textContent = t("ai.copied"); setTimeout(() => { if (b.isConnected) b.textContent = t("vf.copy"); }, 2000); } catch (x) { /* the CSV button still works */ }
    } else if ("csv" in b.dataset) {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob(["\ufeff" + csv(shownRows())], { type: "text/csv" })); // the mark lets Excel read it as UTF-8
      a.download = "verification.csv";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
  });

  return {
    /** How many rows came from a conversation ("<member>/<id>"). */
    async count(conv) { return (await load()) ? all().filter((r) => r.conversation === conv).length : 0; },
    async show(arg) {
      waiting(box);
      if (!(await load())) { notLoaded(box, () => this.show(arg)); return; }
      const hit = arg && all().find((r) => r.id === arg);
      if (hit) { Object.assign(f, { status: "", kind: "", member: "", q: "" }); box.innerHTML = ""; }
      mark1 = hit ? hit.id : "";
      only = arg && !hit && all().some((r) => r.topic === arg || r.conversation.split("/")[1] === arg) ? arg : "";
      paint();
      if (hit) $("#vf-" + CSS.escape(hit.id)).scrollIntoView({ block: "center" });
    },
    redraw() { if (topics) { box.innerHTML = ""; paint(); } },
  };
}
