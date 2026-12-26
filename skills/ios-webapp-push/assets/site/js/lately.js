// "Lately" in the bell's sheet: what happened in the last seven days, newest first, at most 12 lines. New, changed and
// cancelled events and new polls come from /api/lately (lib/lately.js), one request when the sheet opens; the site may add lines
// of its own that the page knows already (setOwn: new reports, pages, notes, …). push.js makes this when the markup has
// #push-late.
// Nothing under the list may move when the answer comes: the list keeps the room it needed last time (ROOM, a number of lines,
// 2 to 4) and shows no more than fits; the rest waits behind "… more". Every line is equally high (css/push.css).
import { t } from "./i18n.js";
import { $, api, esc, getPref, setPref, dayText, L, todayYMD, TZ } from "./push-util.js";

const MAX = 12, FEW = 2, MANY = 4, AGAIN = 30e3; // opened again within AGAIN: what was read a moment ago is good enough
const ROOM = "site_lately";
// the words under each line, by kind (one key each, so that tools/test-words finds them)
const KIND = { new: "late.new", changed: "late.changed", cancelled: "late.cancelled", poll: "late.poll" };

/** When an event is: "12/29 (화) 15:00–16:00", "12/29 (화) – 12/31 (목)", "12/29 (화) 22:00 – 12/30 (수) 01:00". */
export function whenOf(x) {
  if (!x.start) return "";
  const from = [dayText(x.start), x.startTime].filter(Boolean).join(" ");
  if (x.end && x.end !== x.start) return `${from} – ${[dayText(x.end), x.endTime].filter(Boolean).join(" ")}`;
  return from + (x.startTime && x.endTime ? `–${x.endTime}` : "");
}
/** Where a line leads: the same addresses as a notification's, a line of the site's own by its href. */
export function hrefOf(x) {
  if (x.kind === "own") return x.href || "/";
  if (x.kind === "poll") return `/?poll=${encodeURIComponent(x.id)}#calendar`;
  return x.start ? `/?${x.id ? `event=${encodeURIComponent(x.id)}&` : ""}date=${x.start}#calendar` : "/#calendar";
}
// 00:00 of a day in the team's zone (a line of the site's own has only a day): found from what that zone shows at 00:00 UTC
const PARTS = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
function midnight(ymd) {
  const at = Date.parse(ymd + "T00:00:00Z"), p = Object.fromEntries(PARTS.formatToParts(at).map((x) => [x.type, x.value]));
  return at - (Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00Z`) - at);
}
/** The server's lines and the site's own lines of these seven days ({ title, date, href, label }), newest first. An own line has
 *  only a day, no hour: it stands under the events of that day. More than two of one day are one line ({ n, titles }), or
 *  nothing else would have room; it leads where the first of them does. */
export function mix(items, own, now) {
  const days = new Map();
  for (const r of own || []) if (r && r.date) days.set(r.date, [...(days.get(r.date) || []), r]);
  const lines = [...days].flatMap(([day, rs]) => {
    const at = midnight(day);
    return rs.length > 2 ? [{ kind: "own", n: rs.length, titles: rs.map((r) => r.title), href: rs[0].href, label: rs[0].label, start: "", at }]
      : rs.map((r) => ({ kind: "own", title: r.title, href: r.href, label: r.label, start: "", at }));
  }).filter((r) => r.at > now - 7 * 864e5);
  return [...(items || []), ...lines].sort((a, b) => b.at - a.at).slice(0, MAX);
}
/** How many lines are drawn in this room, and how many wait behind the button (which takes the last one). */
export const share = (n, room, all) => (all || n <= room ? [n, 0] : [room - 1, n - room + 1]);

export function createLately({ dlg, go }) {
  const box = $("#push-late"), ol = $("ol", box), more = $(".late-more", box);
  let got = null, failed = false, own = [], readAt = 0, all = false, room = 0;

  const roomFor = (n) => Math.min(MANY, Math.max(FEW, n));
  function paint() {
    const list = got || failed ? mix(got, own, Date.now()) : null; // null: not known yet
    const rows = (list || []).map((x) => {
      const title = x.n ? t("late.many", { n: x.n }) : L(x.title) || t(x.kind === "poll" ? "late.poll" : "late.series");
      const under = x.n ? x.titles.map(L).join(" · ") : [x.kind === "own" ? L(x.label) : t(KIND[x.kind]), whenOf(x)].filter(Boolean).join(" · ");
      const day = todayYMD(x.at);
      return `<li><a href="${esc(hrefOf(x))}" data-late="${esc(x.kind)}"><b>${esc(title)}</b><time datetime="${day}">${esc(dayText(day))}</time><small>${esc(under)}</small></a></li>`;
    });
    if (failed) rows.unshift(`<li class="late-note"><span>${esc(t("late.err"))}</span><button type="button" data-late-again>${esc(t("late.again"))}</button></li>`);
    else if (list && !list.length) rows.push(`<li class="late-note"><span>${esc(t("late.none"))}</span></li>`);
    const [shown, rest] = share(rows.length, room, all);
    ol.style.setProperty("--n", rest ? room - 1 : room);
    ol.innerHTML = rows.slice(0, shown).join("");
    more.hidden = !rest;
    more.textContent = rest ? t("late.more", { n: rest }) : "";
    return rows.length;
  }
  async function load() {
    failed = false;
    try {
      const r = await api("/api/lately");
      got = Array.isArray(r.items) ? r.items : [];
      failed = !!r.failed;
      readAt = failed ? 0 : Date.now();
    } catch (e) {
      if (e.code === "no-api") got = []; else failed = true;
    }
    const n = paint();
    if (!failed) setPref(ROOM, String(roomFor(n)));
  }

  function open() {
    all = false;
    room = roomFor(Number(getPref(ROOM)) || MANY);
    paint();
    if (Date.now() - readAt > AGAIN) load();
  }
  box.addEventListener("click", (e) => {
    if (e.target.closest(".late-more")) { all = true; paint(); $(`li:nth-child(${room}) a`, ol)?.focus({ preventScroll: true }); return; }
    const again = e.target.closest("[data-late-again]");
    if (again) { again.disabled = true; load(); return; }
    const a = e.target.closest("a[data-late]");
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    dlg.close();
    const href = a.getAttribute("href");
    if (href.startsWith("#")) return; // a tab's own address
    e.preventDefault();
    setTimeout(() => go(href), 120); // once the sheet is gone, as with a poll in it
  });
  window.addEventListener("site:lang", () => { if (dlg.open) paint(); });
  return { open, setOwn: (list) => { own = Array.isArray(list) ? list : []; if (dlg.open) paint(); } };
}
