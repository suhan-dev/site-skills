// "Test notification" in the bell (the admin member only, createPush's admin; push.js loads this on the first press). Server: GET /api/push?state
// (what is read here) and functions/api/push/test.js (sending).
// - First the devices that would get it: member, whose push service it is, the day it was registered. Nothing is sent
//   until "Send" is pressed under that list, and the server sends only to the list that was shown.
// - After a test, how far it got on each device: the push service's answer with its code and reason, put up by the phone
//   (sw.js reports it) and how long after sending, pressed. Read again each time the window is opened, or with "Refresh".
// - The device list also shows the answer to the last real push, a device registered with an older server key, what a
//   member lost because its registration expired, and a member without any device.
import { t } from "./i18n.js";
import { $, api, esc, dayText, TZ } from "./push-util.js";

const CLOCK = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const DAY = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
const day = (ms) => dayText(DAY.format(ms));
const when = (ms) => `${day(ms)} ${CLOCK.format(ms)}`; // the team's zone
const SERVICE = { apple: "Apple", google: "Google", mozilla: "Mozilla", microsoft: "Microsoft" };
// what kind of device each push service means (one key each, so that tools/test-words finds them)
const KIND = { apple: "test.kApple", google: "test.kGoogle", mozilla: "test.kMozilla", microsoft: "test.kMicrosoft" };

export function createPushTest({ team }) {
  const dlg = $("#test-dlg"), body = $("#test-body");
  let state = null, asking = false, busy = false, err = "";
  const members = () => (team && team.members) || [];

  const name = (id) => { const m = members().find((x) => x.id === id); return m ? m.name || m.id : id || "–"; };
  const svc = (kind) => SERVICE[kind] || "";
  // the push service's answer to one push → [text, "ok" | "bad" | ""]
  function answer(d) {
    if (d.code == null) return ["", ""];
    const v = { s: svc(d.kind), c: [d.code || "", d.reason].filter(Boolean).join(" "), d: when(d.at) };
    if (d.code >= 200 && d.code < 300) return [t("test.accepted", v), ""];
    if (d.code === 404 || d.code === 410) return [t("test.gone", v), "bad"];
    if (!d.code) return [t("test.silent", v), "bad"];
    return [t(d.code === 429 || d.code >= 500 ? "test.busy" : "test.refused", v), "bad"];
  }
  // how far the test got after that: put up by the phone and how long that took, pressed
  function reached(d, sent) {
    const s = Math.max(1, Math.round((d.shown - sent) / 1000));
    const shown = d.shown ? [t("test.shown", { d: when(d.shown), s: s < 100 ? t("test.sec", { n: s }) : t("test.min", { n: Math.round(s / 60) }) }), ""]
      : d.code >= 200 && d.code < 300 && !d.opened ? [t("test.notyet"), ""] : ["", ""];
    return [shown, d.opened ? [t("test.opened", { d: when(d.opened) }), "ok"] : d.shown ? [t("test.unopened"), ""] : ["", ""]];
  }
  const line = ([text, cls]) => (text ? `<small class="${cls}">${esc(text)}</small>` : "");
  const row = (who, kind, ...lines) => `<li><b>${esc(name(who))}</b><span>${esc(KIND[kind] ? t(KIND[kind]) : "")}</span>${lines.map(line).join("")}</li>`;
  // the devices as they are now: when each was registered and the answer to the last push of any kind; what a member
  // lost since; and a member without any
  function devices() {
    const out = [];
    for (const m of members()) {
      const mine = state.devices.filter((d) => d.who === m.id), gone = state.gone.find((g) => g.who === m.id);
      mine.forEach((d) => out.push(row(d.who, d.kind, [t("test.added", { d: when(d.since) }), ""], answer(d), d.oldKey ? [t("test.oldKey"), "bad"] : ["", ""])));
      if (gone && !mine.some((d) => d.since > gone.at)) out.push(row(m.id, gone.kind, answer(gone)));
      else if (!mine.length) out.push(row(m.id, "", [t("test.nodev"), "bad"]));
    }
    return `<ul class="test-list">${out.join("")}</ul>`;
  }

  // the last test: the deliveries of kind "test" with the same time, in the order of the team; null before the first one
  function lastTest() {
    const all = state.sent.filter((x) => x.kind === "test"), first = all[0];
    return first ? { at: first.sent_at, devices: members().flatMap((m) => all.filter((x) => x.who === m.id && x.event_id === first.event_id)
      .map((x) => ({ who: x.who, kind: x.service, code: x.code, reason: x.reason, at: x.sent_at, shown: x.got_at, opened: x.opened_at }))) } : null;
  }
  // members the test did not reach at all: no device then; one registered since is said
  const without = (last) => members().filter((m) => !last.devices.some((d) => d.who === m.id)).map((m) => {
    const d = state.devices.find((x) => x.who === m.id);
    return row(m.id, d ? d.kind : "", d ? [t("test.added", { d: when(d.since) }), ""] : [t("test.nodev"), "bad"]);
  }).join("");

  function paint() {
    if (!state) { body.innerHTML = `<p class="test-line">${esc(err || t("push.stChecking"))}</p>`; return; }
    const last = lastTest(), n = state.devices.length;
    const oops = `<p class="dlg-err" role="alert">${esc(err)}</p>`;
    if (asking || !last) {
      body.innerHTML = `<p class="test-line">${esc(n ? t("test.q", { n }) : t("test.none"))}</p>${devices()}${oops}${n ? `<div class="test-act"><button type="button" class="btn install-later" data-t="cancel">${esc(t("test.cancel"))}</button><button type="button" class="btn primary" data-t="send"${busy ? " disabled" : ""}>${esc(t(busy ? "test.sending" : "test.send"))}</button></div>` : ""}`;
    } else {
      body.innerHTML = `<p class="test-line">${esc(t("test.sentAt", { d: when(last.at) }))}</p>
        <ul class="test-list">${last.devices.map((d) => row(d.who, d.kind, d.code == null ? [t("test.pending"), ""] : answer(d), ...reached(d, last.at))).join("")}${without(last)}</ul>${oops}
        <div class="test-act"><button type="button" class="btn install-later" data-t="again">${esc(t("test.again"))}</button><button type="button" class="btn ghost" data-t="refresh">${esc(t("test.refresh"))}</button></div>`;
    }
  }

  async function load() {
    try { state = await api("/api/push?state"); err = ""; } catch (e) { state = null; err = t("test.err"); }
    paint();
  }
  async function send() {
    if (busy) return;
    busy = true; err = "";
    paint();
    try {
      state = await api("/api/push/test", { method: "POST", body: JSON.stringify({ send: state.list }) });
      asking = false;
    } catch (e) {
      const known = { wait: "test.wait", changed: "test.changed", none: "test.none" }[e.code];
      if (e.code === "changed" || e.code === "none") await load(); // the list as it is now, to look at again
      err = t(known || "test.err");
    }
    busy = false;
    paint();
  }
  body.addEventListener("click", (e) => {
    const b = e.target.closest("[data-t]");
    if (!b) return;
    if (b.dataset.t === "send") send();
    else if (b.dataset.t === "refresh") load();
    else if (b.dataset.t === "again") { asking = true; err = ""; paint(); }
    else dlg.close();
  });
  dlg.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) dlg.close(); });
  window.addEventListener("site:lang", () => { if (dlg.open) paint(); });

  return {
    open() {
      state = null; asking = false; err = "";
      paint();
      if (!dlg.open) {
        dlg.showModal();
        dlg.focus({ preventScroll: true }); // the window, not its close button: no focus ring after a tap (as push.js does)
      }
      load();
    },
  };
}
