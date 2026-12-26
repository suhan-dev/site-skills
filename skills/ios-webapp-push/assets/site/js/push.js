// App & notifications: the sheet behind the bell in the header, the "Add to Home Screen" sheet, and the installed app's question.
// - Registers /sw.js (notifications only, no caching).
// - Five switches, all on by default, saved per device: "New events", "30 minutes before", "Polls and team news", "Team chat"
//   and "Weekly log". Before notifications are on they are only remembered here (PREFS_KEY) and sent along when the device
//   subscribes. A site without polls, the chat or the weekly log leaves that row out of the markup.
// - Polls waiting for your answer (the site calls setPending): a dot on the bell, and the list at the top of the sheet, so
//   nobody misses a poll even with notifications off.
// - Team notices (notices.js, made here when the markup has #push-notes): above the polls, with a dot while one is unread, and
//   under the switches which members have notifications on.
// - Lately (lately.js, made here when the markup has #push-late): the last seven days at the top of the sheet.
// - iPhone: notifications work only in the app added to the Home Screen (iOS 16.4+). In Safari the sheet shows the four
//   steps; inside KakaoTalk, whose browser can't add to the Home Screen, step 1 is an "Open in Safari" button.
// - The permission is asked from the "Turn on notifications" tap itself (iOS allows it only from a tap).
// - Turning on has four steps: ask (the permission), worker (/sw.js runs), subscribe (the push service), save (our server).
//   Any of them can fail to answer at all on some Android browsers, so each has a time limit; a failed step is tried once
//   more with a new service worker, and then the sheet says what to do, with the step and the error's name in small print
//   (#push-code). A permission given late (a small prompt, the phone's Settings) goes on by itself. Every try is kept on the
//   server (step, error, browser, time; lib/push.js keepTry) without the device's address or keys.
// - Android: the question may never come up (seen in an app installed with Samsung Internet: no prompt, no answer, the
//   permission stays "default"). After ASK_LONG the sheet says what to do while it keeps waiting, and the button asks again.
//   In Samsung Internet, and in an app it installed (which has no entry in the phone's Settings), "Open in Chrome" is the only
//   way shown: there notifications work in an ordinary tab (?notify=1 opens this sheet there).
// - Words about a browser's settings name the browser; "turn on <app>" in the phone's Settings is said only in an app that
//   Chrome installed (deniedText, help).
// - "Add to Home Screen": in an iPhone or iPad browser (Safari, KakaoTalk, …) a sheet with the four steps opens by itself at
//   each new visit (once per browser session), until this member has opened the installed app on such a phone, and the bell
//   opens it there instead of the switches (they can't work before the app is installed). "Not now" puts it away. The app
//   tells the server when it opens (/api/me seen.app_ios, seen.app_android), so any browser of the member knows.
// - Android: the same sheet, and "Install app" at the end of the bell's sheet. Chrome is the way, with one "Install app"
//   button when Chrome offers it (beforeinstallprompt, kept early by head.html), else in words. In Samsung Internet the button
//   is "Open in Chrome", with Samsung Internet's own menu under it. The link carries ?install=1, which opens the sheet there.
// - The installed app on a phone asks for notifications by itself the first time it opens (askInApp, or welcome() for
//   first-visit-spotlight-guide): on Android the system's question at once, on iPhone (which wants a tap) a short sheet with
//   one button. In an app that Samsung Internet installed: that sheet with "Open in Chrome". "Later": not again that day. An
//   iPhone is asked once more on a later day, then never again; Android at every opening until there is an answer.
// - The admin member (createPush's admin) has "Test notification" at the end of the sheet (push-test.js).
// - The foot of the sheet holds the account: the member's name, Site guide (when the site has a guide) and Sign out.
// - A tapped notification: ?test=<n> and ?notice=<id> are told to the server here, then onOpen gets the address.
// Server side: functions/api/push/* and lib/push.js. The bell and its sheets follow EN | KO, and so does what a push says on
// this device: its language goes along when the device is registered, at each opening (?read) and when it changes.
//
// Needs: i18n.js from team-site-design-system (t, D, LANG, apply) and cal-config.js from shared-google-calendar (TIMEZONE)
// next to this file, push-util.js, push-strings.js, lately.js,
// notices.js (push-test.js is loaded on the first press), push.css, and the markup in push-dialogs.html.
import { t, D, LANG, apply } from "./i18n.js";
import { $, $$, api, esc, getPref, setPref, todayYMD } from "./push-util.js";
import { pushStrings } from "./push-strings.js";
import { createLately } from "./lately.js";
import { createNotices } from "./notices.js";

const UA = navigator.userAgent;
const IOS = /iPhone|iPad|iPod/.test(UA) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1); // iPadOS says "Mac"
const IOS_VER = (() => { const m = UA.match(/OS (\d+)[._](\d+)/); return IOS && m ? +m[1] + +m[2] / 100 : 0; })(); // 16.4 → 16.04
const OLD_IOS = IOS_VER > 0 && IOS_VER < 16.04;
const KAKAO = /KAKAOTALK/i.test(UA);
const ANDROID = /Android/.test(UA);
const SAMSUNG = /SamsungBrowser/.test(UA);
const FIREFOX = ANDROID && /Firefox\//.test(UA);
// the browser inside another app can't install (as on the sign-in page, google-signin-team-gate)
const INAPP = /NAVER\(inapp|Instagram|FBAN|FBAV|Line\/|DaumApps|everytimeApp|; wv\)/i.test(UA);
const CHROME = /Chrome\//.test(UA) && !/SamsungBrowser|EdgA|OPR\/|Whale|; wv\)|KAKAOTALK/i.test(UA);
// the browser's name for the words about its settings ("" when it is another app's browser); the order matters: most say Chrome too
const NAMES = [["; wv)", ""], ["Edg", "Edge"], ["OPR/", "Opera"], ["Whale/", "Whale"], ["Firefox/", "Firefox"], ["Chrome/", "Chrome"], ["Safari/", "Safari"]];
const BROWSER = (NAMES.find(([mark]) => UA.includes(mark)) || ["", ""])[1];
const CAN_PUSH = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const PREFS_KEY = "push_prefs";
// site_app: this window was opened from the app's icon (the manifest's start_url /?app=1, see head.html)
const fromIcon = () => { try { return sessionStorage.getItem("site_app") === "1"; } catch (e) { return false; } };
export const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true || fromIcon();

const PREFS = ["notifyNew", "notifyBefore", "notifyTeam", "notifyChat", "notifyLog"];
// the switches out of anything (a saved answer, the server's answer); a missing one is on
const prefsOf = (v) => Object.fromEntries(PREFS.map((k) => [k, !(v && v[k] === false)]));
function localPrefs() {
  try { return prefsOf(JSON.parse(getPref(PREFS_KEY) || "null")); } catch (e) { return prefsOf(null); }
}
// how long each step may take (ms); get: reading the subscription that is there, which some Samsung Internet versions never answer
const LIMIT = { ask: 60e3, worker: 10e3, get: 3e3, subscribe: 20e3, save: 10e3, api: 10e3 };
const ASK_LONG = 15e3; // Android: no answer to the question by now, so maybe it never came up
const AUTO_EVERY = 10 * 60e3; // a try nobody asked for (the permission is there, the device is not registered): at most this often
const AUTO_KEY = "push_auto";
/** The promise, or an error named "Timeout" when it doesn't settle in ms. */
const limit = (p, ms) => new Promise((done, no) => {
  const timer = setTimeout(() => no(Object.assign(new Error(`no answer in ${ms / 1000} s`), { name: "Timeout" })), ms);
  Promise.resolve(p).then(done, no).finally(() => clearTimeout(timer));
});
const keepPrefs = (p) => setPref(PREFS_KEY, JSON.stringify(prefsOf(p)));
function keyBytes(b64) {
  const s = b64.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(s + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
}
// the server key a subscription was made with, as base64url ("" when the browser doesn't say)
const keyOf = (sub) => { const k = sub.options && sub.options.applicationServerKey; return k ? btoa(String.fromCharCode(...new Uint8Array(k))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") : ""; };

/**
 * appName  the Home Screen name (manifest short_name), used in the steps
 * member   the signed-in member's id ("" when unknown): the install sheet and the test button go by it
 * name     the member's name as it is shown, for the foot of the sheet
 * seen     what GET /api/me answered about { app_ios, app_android } (google-signin-team-gate), or a function that gives it,
 *          or null when the server can't say (then the install sheet never opens by itself)
 * team     { members: [{ id, name, … }] } from /data/team.json: names in the notices, the test window
 * admin    the member who has the test notification ({{ADMIN_MEMBER}}, the same as lib/push.js ADMIN)
 * onOpen   called with an address ("/?date=…&event=…#calendar") when a notification is tapped while the site is open, or a
 *          line of Lately is pressed; without it the page goes there
 * onSignOut  called when Sign out is pressed, before the page leaves for /__logout: the place to forget what this browser has
 *          kept for the member (the calendar's forgetKept()). It may return a promise; after 1.5 s the page leaves anyway.
 */
export function createPush({ appName = "{{SITE_SHORT_NAME}}", member = "", name = "", seen = null, team = { members: [] },
  admin = "{{ADMIN_MEMBER}}", onOpen = null, onSignOut = null } = {}) {
  const words = pushStrings(appName);
  Object.assign(D.en, words.en);
  Object.assign(D.ko, words.ko);
  const seenNow = typeof seen === "function" ? seen : () => seen;
  const dlg = $("#push-dlg"), inst = $("#install-dlg"), ask = $("#ask-dlg");
  [dlg, inst, ask, $("#test-dlg")].forEach((x) => x && apply(x));
  const go = (url) => { if (onOpen) onOpen(url); else location.href = url; };

  const S = {
    server: null,      // { ready, publicKey } from GET /api/push
    sub: null,         // this device's PushSubscription, when there is one
    active: false,     // the server has this device
    prefs: localPrefs(),
    busy: false,
    note: "",          // a passing message under the switches (saved, sent, error)
    fail: null,        // { step, name }: where turning on stopped
    stale: false,      // there is a subscription, but nothing sent to it arrives
    long: false,       // Android: the question has had no answer for ASK_LONG
  };
  let reg = null; // the newest registration of /sw.js (a promise)
  function register() {
    reg = navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
    reg.catch(() => { /* handled where it is awaited */ });
    return reg;
  }
  if (CAN_PUSH) register();

  // what this device can do right now; every state has one status line
  function mode() {
    if (IOS && !standalone()) return KAKAO ? "kakao" : OLD_IOS ? "oldios" : "install";
    if (ANDROID && KAKAO) return "kakao";
    if (OLD_IOS) return "oldios";
    if (!CAN_PUSH) return "nosupport";
    if (!S.server) return "checking";
    if (S.server.lost) return "lost";
    if (!S.server.ready || !S.server.publicKey) return "server";
    if (Notification.permission === "denied") return "denied";
    return S.active ? "on" : "off";
  }
  // an iPhone or iPad browser that could install the app and get notifications there (or KakaoTalk on either phone)
  const installMode = () => ["install", "kakao"].includes(mode());
  // an Android browser that could install the app; its notifications work without it
  const android = () => ANDROID && !standalone() && (KAKAO || !INAPP);
  const STATUS = { kakao: ANDROID ? "push.stKakaoAnd" : "push.stKakao", oldios: "push.stOldIos", install: "push.stInstall", nosupport: "push.stNoSupport",
    checking: "push.stChecking", server: "push.stServer", lost: "push.stLost", off: "push.stOff", on: "push.stOn" };
  const browser = () => BROWSER || t("push.browser");
  const chromeApp = () => ANDROID && CHROME && standalone(); // an app that Chrome installed: it has its own entry in the phone's Settings
  const deniedText = () => t(IOS ? "push.stDeniedIos" : SAMSUNG ? "push.stDeniedSs" : chromeApp() ? "push.stDeniedApp" : ANDROID ? "push.stDeniedAnd" : "push.stDenied", { b: browser() });

  // what to do about the step that stopped
  function advice({ step, name }) {
    if (name === "NotAllowedError") return deniedText();
    if (step === "ask") return t(IOS || ANDROID ? "push.adAskPhone" : "push.adAsk"); // Android: more under it (help)
    if (step === "worker") return t("push.adWorker");
    if (step === "subscribe" || name === "HTTP 400") return t(ANDROID && !CHROME ? "push.adSubOther" : "push.adSub"); // 400: a push service our server doesn't know
    return t("push.adSave");
  }

  // Android: another browser, by its package; what: "install=1" or "notify=1" opens that sheet there, also after signing in;
  // "notify=app": from the app that Samsung Internet installed, which is not needed any more once Chrome has notifications
  const intent = (pkg, what) => `intent://${location.host}/?${what}#Intent;scheme=${location.protocol.slice(0, -1)};package=${pkg};S.browser_fallback_url=${encodeURIComponent("https://play.google.com/store/apps/details?id=" + pkg)};end`;
  const toChrome = (what) => intent("com.android.chrome", what);
  // Android, when the question does not come up: the phone's Settings, then Chrome. In Samsung Internet (and an app it
  // installed) the question may never come up at all and the phone's Settings don't help, so there is only Chrome
  let oldApp = false; // opened in Chrome from that app
  function help(m) {
    if (oldApp && m === "on") return `<p>${esc(t("push.oldApp"))}</p>`;
    if (!ANDROID || KAKAO || !["off", "denied"].includes(m)) return "";
    const chrome = (words, look) => `<p>${esc(t(words))}</p><a class="btn ${look}" href="${esc(toChrome(standalone() ? "notify=app" : "notify=1"))}">${esc(t("install.openChrome"))}</a>`;
    if (SAMSUNG) return chrome(m === "denied" ? "push.helpChrome" : "push.helpSamsung", "primary");
    if (m !== "off" || !(S.long || (!S.busy && S.fail && S.fail.step === "ask"))) return "";
    const steps = `<h3>${esc(t("push.helpH"))}</h3><ol class="push-steps"><li><span>${t(chromeApp() ? "push.help1app" : "push.help1", { b: esc(browser()) })}</span></li><li><span>${t("push.help2")}</span></li></ol>`;
    return steps + (CHROME ? "" : chrome("push.helpChrome", "tint"));
  }
  // Samsung Internet is not asked for the permission; with the permission given the button registers the device as anywhere else
  const canAsk = () => !SAMSUNG || granted();
  function paintHelp(el, html) { if (el.innerHTML !== html) el.innerHTML = html; el.hidden = !html; }

  function paint() {
    const m = mode();
    const st = $("#push-status");
    const fail = !S.note && m === "off" ? S.fail : null;
    st.textContent = S.note || (fail ? advice(fail) : m === "denied" ? deniedText() : t(STATUS[m]));
    st.dataset.state = S.note ? "note" : fail ? "fail" : m;
    const code = $("#push-code");
    code.hidden = !fail;
    code.textContent = fail ? fail.step + " · " + fail.name : "";
    paintHelp($("#push-hint"), help(m));
    const usable = ["on", "off"].includes(m);
    $(".push-rows", dlg).toggleAttribute("data-on", m === "on");
    $$(".push-row[data-pref]", dlg).forEach((b) => {
      b.setAttribute("aria-checked", String(!!S.prefs[b.dataset.pref]));
      b.disabled = !usable || S.busy;
    });
    const onBtn = $("#push-on");
    onBtn.hidden = m !== "off" || !canAsk();
    onBtn.disabled = (S.busy && !S.long) || !PREFS.some((k) => S.prefs[k]);
    // iPhone steps: open in Safari on an iPhone that hasn't installed the app, folded elsewhere, gone inside the app
    const ios = $("#push-ios");
    ios.hidden = standalone() || ANDROID;
    if (!ios.dataset.touched) ios.open = IOS && !standalone();
    $("#push-s1").hidden = KAKAO;
    $("#push-s1k").hidden = !KAKAO;
    $("#push-app").hidden = !android();
    paintAsk();
  }
  $("#push-ios").addEventListener("toggle", (e) => { e.currentTarget.dataset.touched = "1"; });
  // KakaoTalk's in-app browser opens this address in Safari
  const SAFARI = "kakaotalk://web/openExternal?url=" + encodeURIComponent(location.origin + "/");
  $("#push-safari").href = SAFARI;

  const subJson = () => S.sub.toJSON();

  // read where this device stands: the server's key, this device's subscription and its saved switches. A device with the
  // permission that isn't registered (it stopped halfway, or fell out) is registered now, without asking anything.
  let readAt = 0;
  let turn = 0; // a try that starts meanwhile knows better than an answer still on its way
  async function refresh(auto) {
    if (!CAN_PUSH || (IOS && !standalone())) { paint(); return; }
    readAt = Date.now();
    const my = turn;
    try {
      const server = await limit(api("/api/push"), LIMIT.api);
      S.server = server;
      const r = granted() ? await limit(reg, LIMIT.get).catch(() => null) : null; // without the permission nothing can be on
      const sub = r ? await limit(r.pushManager.getSubscription(), LIMIT.get).catch(() => null) : null;
      let saved = null;
      if (sub && server.ready) saved = await limit(api("/api/push?read", { method: "POST", body: JSON.stringify({ ...sub.toJSON(), lang: LANG }) }), LIMIT.api);
      if (my === turn) {
        S.sub = sub;
        S.stale = !!(sub && ((saved && saved.gone) || (keyOf(sub) && keyOf(sub) !== server.publicKey))); // nothing sent there arrives
        S.active = !!(saved && saved.registered) && !S.stale;
        if (S.active) {
          S.prefs = prefsOf(saved);
          keepPrefs(S.prefs);
          // registered before the server kept which key a device has: tell it once
          if (keyOf(sub) && saved.keyed !== true) api("/api/push", { method: "POST", body: JSON.stringify({ ...sub.toJSON(), key: keyOf(sub) }) }).catch(() => { /* next time */ });
        } else if (auto) goOn();
      }
    } catch (e) {
      if (!S.server) S.server = { ready: false, lost: true };
    }
    paint();
  }

  /* ---------- turning on ---------- */
  const granted = () => Notification.permission === "granted";
  // the try as the server keeps it: one row, brought up to date at each step
  let tryId = "", tryAuto = false, tryAt = 0;
  // what the browser says about the permission, and whether the app was in front: only for a question without an answer
  let perm = null, droid = "", left = false;
  if (ANDROID && navigator.userAgentData && navigator.userAgentData.getHighEntropyValues) {
    navigator.userAgentData.getHighEntropyValues(["platformVersion"]).then((v) => { droid = v.platformVersion || ""; }).catch(() => {});
  }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") left = true; });
  // the permission before the question, and once there is an answer (or none in time) after it: "permission default, then denied"
  let before = "";
  const askState = (after) => `permission ${before}${after ? ", then " + Notification.permission : ""}, query ${perm ? perm.state : "none"}, ${document.visibilityState}${document.hasFocus() ? ", focus" : ""}${left ? ", was in the background" : ""}${droid ? ", Android " + droid : ""}`;
  function record(step, error = "", detail = "") {
    if (step === "ask" && !detail) detail = askState(!!error);
    const b = { try: tryId, step, error, detail: String(detail || "").slice(0, 300), app: standalone(), auto: tryAuto, ms: Date.now() - tryAt };
    fetch("/api/push?try", { method: "POST", keepalive: true, credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }).catch(() => { /* only a record */ });
  }
  function begin(auto) {
    turn++;
    tryId = Array.from(crypto.getRandomValues(new Uint8Array(12)), (x) => x.toString(16).padStart(2, "0")).join("");
    tryAuto = !!auto;
    tryAt = Date.now();
    S.busy = true;
    S.fail = null;
    left = false;
    before = Notification.permission;
  }
  const say = (key) => { S.note = t(key); paint(); };

  // "Turn on notifications": ask (straight from the tap, before anything is awaited), then join().
  function turnOn() {
    if (S.busy || mode() !== "off") return Promise.resolve();
    begin(false);
    say("push.stAsk");
    const asked = granted() ? Promise.resolve("granted") : permission();
    record("ask");
    return asked.then((p) => {
      if (p === "granted") return join();
      S.fail = { step: "ask", name: p };
      record("ask", p);
    }).finally(finish);
  }
  function finish() { S.busy = false; S.note = ""; paint(); }

  // The answer to the question, however it comes: from the call itself, or because the permission changed (watch() below).
  let answer = null;
  function permission() {
    let asked = null;
    try { asked = Notification.requestPermission(); } catch (e) { asked = Promise.reject(e); }
    return new Promise((done) => {
      const poll = watching ? 0 : setInterval(moved, 1000); // a browser that can't tell about changes
      const timer = setTimeout(() => answer("Timeout"), LIMIT.ask);
      const long = ANDROID ? setTimeout(() => { S.long = true; record("ask", "NoAnswerYet"); paint(); }, ASK_LONG) : 0;
      answer = (v) => { clearTimeout(timer); clearTimeout(long); clearInterval(poll); S.long = false; answer = null; done(v); };
      const mine = answer, tell = (v) => { if (answer === mine) mine(v); };
      if (asked && asked.then) asked.then((v) => tell(v || Notification.permission), (e) => tell((e && e.name) || "Error"));
    });
  }
  // the permission changed: in the prompt, in the browser's site settings or in the phone's Settings
  function moved() {
    if (answer) { if (Notification.permission !== "default") answer(Notification.permission); return; }
    if (!granted() || S.active) paint();
    else if (S.server && !S.server.lost) goOn(true);
    else refresh().then(() => { if (!S.active) goOn(true); });
  }
  // register a device that has the permission already. now: right after the permission was given, else at most every AUTO_EVERY
  function goOn(now) {
    if (S.busy || !granted() || mode() !== "off") return;
    if (!now && Date.now() - (+getPref(AUTO_KEY) || 0) < AUTO_EVERY) return;
    setPref(AUTO_KEY, String(Date.now()));
    begin(true);
    say("push.stJoin");
    join().finally(finish);
  }

  // worker, subscribe, save; once more with a new service worker when one of the first two fails
  async function join() {
    let step = "worker";
    const at = (s) => { step = s; record(s); };
    try {
      try {
        await connect(at);
      } catch (e) {
        if (step === "save" || (e && e.name === "NotAllowedError")) throw e;
        record(step, (e && e.name) || "Error", e && e.message);
        say("push.stAgain");
        await startOver();
        await connect(at);
      }
      record("on");
    } catch (e) {
      S.fail = { step, name: (e && e.name) || "Error" };
      if (e && e.status) S.fail.name = "HTTP " + e.status;
      record(step, S.fail.name, step === "save" && S.sub ? `${e && e.message} (${new URL(S.sub.endpoint).host})` : e && e.message);
    }
  }
  async function connect(at) {
    at("worker");
    say("push.stJoin");
    const r = await running();
    at("subscribe");
    let sub = await limit(r.pushManager.getSubscription(), LIMIT.get).catch(() => null);
    let old; // the address this one replaces: its switches move over, and the server forgets it
    if (sub && (S.stale || (keyOf(sub) && keyOf(sub) !== S.server.publicKey))) { // dropped by its push service, or made with an older server key
      old = sub.endpoint;
      await limit(sub.unsubscribe(), LIMIT.get).catch(() => { /* subscribe() below says it */ });
      sub = null;
    }
    S.sub = sub || await limit(r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(S.server.publicKey) }), LIMIT.subscribe);
    at("save");
    say("push.stSaving");
    const saved = await limit(api("/api/push", { method: "POST", body: JSON.stringify({ ...subJson(), ...S.prefs, lang: LANG, who: member, key: keyOf(S.sub) || undefined, old }) }), LIMIT.save);
    S.stale = false;
    S.active = !!saved.registered;
    S.prefs = prefsOf(saved);
    keepPrefs(S.prefs);
  }
  // the registration once its service worker is active; a registration that failed is made again (navigator.serviceWorker.ready
  // would wait for ever then)
  async function running() {
    const end = Date.now() + LIMIT.worker, left = () => Math.max(500, end - Date.now());
    let r = await limit(reg, left() / 2).catch(() => limit(register(), left()));
    if (!r.active && !r.installing && !r.waiting) r = await limit(register(), left());
    if (r.active) return r;
    const w = r.installing || r.waiting;
    await limit(new Promise((done, no) => {
      const look = () => { if (r.active || w.state === "activated") done(); else if (w.state === "redundant") no(Object.assign(new Error("the service worker did not install"), { name: "Redundant" })); };
      w.addEventListener("statechange", look);
      look();
    }), left());
    return r;
  }
  // forget the subscription and the service worker of this site, and register again
  async function startOver() {
    try {
      const r = await limit(navigator.serviceWorker.getRegistration("/"), LIMIT.get);
      if (r) {
        const sub = await limit(r.pushManager.getSubscription(), LIMIT.get).catch(() => null);
        if (sub) await limit(sub.unsubscribe(), LIMIT.get).catch(() => {});
        await limit(r.unregister(), LIMIT.get);
      }
    } catch (e) { /* the new registration is what counts */ }
    S.sub = null;
    register();
  }

  /* ---------- at the top of the sheet: polls waiting, team notices ---------- */
  // polls waiting for my answer: [{ id, title, when }]; the rows open the poll (group-poll listens for [data-poll])
  let pending = [];
  let notes = [], reach = null, noteDot = false; // team notices (setNotices below)
  function setPending(list) {
    pending = list || [];
    paintBell();
    const el = $("#push-wait");
    if (!el) return;
    el.hidden = !pending.length;
    el.innerHTML = pending.length ? `<h3>${esc(t("push.waitH"))}</h3><ol>${pending.map((p) => `<li><button type="button" data-poll="${esc(p.id)}"><b>${esc(p.title)}</b><small>${esc(p.when)}</small></button></li>`).join("")}</ol>` : "";
  }
  window.addEventListener("site:lang", () => setPending(pending));

  // team notices: [{ id, title, body, url, fresh }], members: [{ name, on }] or null, dot: one is unread
  function setNotices(list, members, dot) {
    notes = list || [];
    reach = members || null;
    noteDot = !!dot;
    paintBell();
    const el = $("#push-notes");
    if (el) {
      el.hidden = !notes.length;
      el.innerHTML = notes.length ? `<h3>${esc(t("push.notesH"))}</h3><ol>${notes.map((n) => `<li><a href="${esc(n.url)}" data-notice="${esc(n.id)}"${n.fresh ? ' class="fresh"' : ""}><b>${esc(n.title)}</b><small>${esc(n.body)}</small></a></li>`).join("")}</ol>` : "";
    }
    const w = $("#push-reach");
    if (!w) return;
    w.hidden = !reach;
    if (reach) {
      const names = (yes) => reach.filter((m) => m.on === yes).map((m) => m.name).join(", ");
      w.textContent = [names(true) && t("push.whoOn", { on: names(true) }), names(false) && t(names(true) ? "push.whoOff" : "push.whoNone", { off: names(false) })].filter(Boolean).join(" · ");
    }
  }
  function paintBell() { const dot = $(".bell-dot", $("#push-btn")); if (dot) dot.hidden = !pending.length && !noteDot; }
  window.addEventListener("site:lang", () => setNotices(notes, reach, noteDot));
  $("#push-notes")?.addEventListener("click", (e) => { if (e.target.closest("a[data-notice]")) dlg.close(); });

  /* ---------- the foot: the member's name, Site guide, Sign out ---------- */
  const foot = $("#push-me"), who = $("#push-who"), out = $("#push-out");
  if (who) who.textContent = name;
  if (out && onSignOut) out.addEventListener("click", (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // another tab: this page stays as it is
    e.preventDefault();
    const late = new Promise((r) => setTimeout(r, 1500));
    Promise.race([new Promise((r) => r(onSignOut())), late]).catch(() => {}).then(() => { location.href = out.href; });
  });

  const openHooks = [];
  async function open() {
    const install = installMode() && !pending.length && !notes.length;
    if (foot) $(".dlg-in", install ? inst : dlg).append(foot); // it stands in the window that the bell opens here
    if (install) { openInstall(); return; }
    if (!S.busy) { S.note = ""; S.fail = null; }
    paint();
    if (!dlg.open) {
      dlg.showModal();
      dlg.focus({ preventScroll: true }); // the sheet, not its close button: no focus ring after a tap; Tab still reaches it
    }
    openHooks.forEach((f) => f());
    await refresh(true);
  }

  async function toggle(pref) {
    if (S.busy) return;
    const next = { ...S.prefs, [pref]: !S.prefs[pref] };
    if (!S.active) { S.prefs = next; keepPrefs(next); paint(); return; }
    S.busy = true;
    S.prefs = next; // the switch moves at once; it goes back if saving fails
    paint();
    try {
      const saved = await limit(api("/api/push", { method: "POST", body: JSON.stringify({ ...subJson(), [pref]: next[pref] }) }), LIMIT.save);
      S.prefs = prefsOf(saved);
      keepPrefs(S.prefs);
    } catch (e) {
      S.prefs = { ...next, [pref]: !next[pref] };
      S.note = t("push.stErr");
    } finally {
      S.busy = false;
      paint();
    }
  }

  dlg.addEventListener("click", (e) => {
    const row = e.target.closest(".push-row[data-pref]");
    if (row) toggle(row.dataset.pref);
    if (e.target.closest("[data-close]")) dlg.close();
  });
  let trying = Promise.resolve(); // the try that is going on, or the last one
  // the button again while the question has had no answer: it is asked again
  function again(run) {
    if (!S.busy) { run(); return; }
    if (answer) answer("Again");
    trying.then(run);
  }
  $("#push-on").addEventListener("click", () => again(() => { trying = turnOn(); }));
  $$("[data-push-open]").forEach((b) => b.addEventListener("click", open)); // the bell, and a menu entry if you add one
  window.addEventListener("site:lang", () => { if (dlg.open) paint(); });

  // another language: once the member has settled on it, the notifications of this device follow
  let langT = 0;
  window.addEventListener("site:lang", () => {
    clearTimeout(langT);
    langT = setTimeout(() => { if (S.active && S.sub) api("/api/push", { method: "POST", body: JSON.stringify({ ...subJson(), lang: LANG }) }).catch(() => { /* the next opening says it */ }); }, 1500);
  });

  /** The member changed (a shared device, a new name): the server skips the author for events they add. */
  async function whoChanged(id, shown) {
    member = id || "";
    if (who && shown !== undefined) who.textContent = shown;
    if (!S.active || !S.sub) return;
    try { await api("/api/push", { method: "POST", body: JSON.stringify({ ...subJson(), who: member }) }); } catch (e) { /* next save carries it */ }
  }
  // With the permission given: is this device on? At load (a device that stopped halfway goes on from there), when the
  // permission changes, and when the page comes back to the front, for example from the phone's Settings.
  let watching = false, was = CAN_PUSH ? Notification.permission : "";
  if (CAN_PUSH && (!IOS || standalone())) {
    const look = () => { const now = Notification.permission, changed = now !== was; was = now; if (changed || answer) moved(); };
    try {
      navigator.permissions.query({ name: "notifications" }).then((p) => { perm = p; watching = true; p.addEventListener("change", look); }).catch(() => {});
    } catch (e) { /* no such API: permission() looks once a second */ }
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") look(); });
    window.addEventListener("focus", look);
    if (granted()) refresh(true);
    // an app left open for hours: an iPhone never tells a page that its subscription changed
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && granted() && Date.now() - readAt > 3 * 3600e3) refresh(true); });
  }

  /* ---------- the installed app asks ---------- */
  // "done", or the day "Later" was last pressed (the team's zone). Only the installed app reads or writes it: on Android the
  // browser shares this storage, so an answer given in a tab never counts here.
  const ASK_KEY = "push_app_ask";
  const ASK_WAIT = 8000; // Android: the system's question is still open and the page has the focus: maybe it never came up
  let asking = false, answered = false;
  const free = () => !document.querySelector("dialog[open],.guide") && !document.documentElement.matches(".intro-on,.locked");
  function openAsk() {
    if (!ask.open) {
      if (!free()) return; // something else is open by now: the next opening asks again
      answered = false;
      ask.showModal();
      ask.focus({ preventScroll: true });
    }
    // allowed, but the registration stopped: what to do about it, over the button that tries again
    $("#ask-err").textContent = S.fail && S.fail.step !== "ask" ? advice(S.fail) : "";
    paintAsk();
  }
  function closeAsk() {
    answered = true;
    setPref(ASK_KEY, "done");
    if (ask.open) ask.close();
  }
  // from paint(): the button says that the device is being registered; once it is on (also from the phone's Settings) the sheet goes
  function paintAsk() {
    if (!ask.open) return;
    const b = $("#ask-on"), joining = S.busy && !answer;
    b.hidden = !canAsk();
    b.disabled = joining;
    b.textContent = joining ? S.note : t("push.on");
    paintHelp($("#ask-hint"), joining ? "" : help(mode()));
    if (S.active) closeAsk();
  }
  // turn on, then what that means for the sheet: on or refused: gone for good; else it stays, or comes
  function tryOn() {
    $("#ask-err").textContent = "";
    trying = turnOn().then(() => {
      if (S.active || Notification.permission === "denied") closeAsk();
      else if (S.fail && S.fail.name !== "Again") openAsk();
    });
    return trying;
  }
  $("#ask-on").addEventListener("click", () => again(tryOn)); // straight from the tap (iPhone)
  $("#ask-later").addEventListener("click", () => ask.close());
  $("#ask-hint").addEventListener("click", (e) => { if (e.target.closest("a")) closeAsk(); }); // on to Chrome: this app is done
  // "Later", a tap outside, a pull down: not again today. Android asks on until there is an answer, an iPhone once more
  ask.addEventListener("close", () => { if (!answered) setPref(ASK_KEY, IOS && getPref(ASK_KEY) ? "done" : todayYMD()); });
  if (SAMSUNG) for (const b of [$("#ask-on"), $("#push-on")]) { b.classList.remove("primary"); b.classList.add("ghost"); }

  /** The installed app on a phone, once the member is signed in and nothing else is open: ask for notifications if this
   *  device hasn't answered. `rest` runs when there is nothing to ask. */
  function askInApp(rest) {
    const last = getPref(ASK_KEY), skip = () => { if (rest) rest(); };
    if (asking || !(IOS || ANDROID) || !standalone() || !CAN_PUSH || Notification.permission === "denied"
      || last === "done" || last === todayYMD()) { skip(); return; }
    if (granted()) { setPref(ASK_KEY, "done"); skip(); return; } // allowed before: refresh() above registers it
    asking = true;
    refresh().then(async () => {
      if (mode() !== "off") { skip(); return; }
      if (!free()) return;
      if (IOS || SAMSUNG) { openAsk(); return; } // an iPhone needs a tap first; Samsung Internet: only "Open in Chrome"
      const late = setTimeout(() => { if (document.hasFocus()) openAsk(); }, ASK_WAIT);
      await tryOn();
      clearTimeout(late);
    });
  }
  /** For first-visit-spotlight-guide (appWelcome): true if the installed app is about to ask (then the guide waits for the next
   *  opening), false if there is nothing to ask here. */
  function welcome() {
    let none = false;
    askInApp(() => { none = true; });
    return !none;
  }

  /* ---------- Add to Home Screen ---------- */
  const INSTALL_KEY = "site_install"; // sessionStorage: the sheet has come in this visit
  const APP = IOS ? "app_ios" : ANDROID ? "app_android" : ""; // what the server calls the installed app on such a phone
  let afterInstall = null, doneTimer = 0;
  const HERE = location.origin + "/?install=1";
  const OUT = "kakaotalk://web/openExternal?url=" + encodeURIComponent(HERE);
  // Android: the sheet for this browser. steps: the words · go: the one big button · alt: the other way, in one line under it
  function androidWay() {
    if (KAKAO) return { sub: "install.kakao", go: ["install.openBrowser", OUT] };
    if (SAMSUNG) return { sub: "install.ssSub", go: ["install.openChrome", toChrome("install=1")], alt: "install.altSamsung" };
    if (window.siteInstall) return { sub: "install.chSub", go: ["install.app", ""] };
    if (FIREFOX) return { steps: ["install.ff1", "install.ss2", "install.s4and"] };
    return { sub: "install.chSub", steps: ["install.ch1", "install.ch2", "install.s4and"] };
  }
  if (ANDROID) $("#install-dlg-h").dataset.i18n = "install.hAnd"; // Android writes "Home screen"
  function paintInstall() {
    if (!ANDROID || doneTimer) return;
    $("#install-dlg-h").textContent = t("install.hAnd");
    const w = androidWay();
    $("#install-dlg-sub").textContent = t(w.sub || "install.sub");
    $("#install-ios").hidden = true;
    const ol = $("#install-and");
    ol.hidden = !w.steps;
    ol.innerHTML = (w.steps || []).map((k) => `<li><span>${t(k)}</span></li>`).join("");
    const alt = $("#install-alt");
    alt.hidden = !w.alt;
    alt.innerHTML = w.alt ? `<p>${t(w.alt)}</p>` : "";
    $(".install-act", inst)[w.go ? "after" : "before"](alt); // under this browser's own button
    // one big button: install, open outside, or "Got it" under the words
    const goBtn = $("#install-go"), outBtn = $("#install-out");
    goBtn.hidden = !w.go || !!w.go[1];
    outBtn.hidden = !w.go || !w.go[1];
    if (w.go) { goBtn.textContent = outBtn.textContent = t(w.go[0]); if (w.go[1]) outBtn.href = w.go[1]; }
    $("#install-ok").hidden = !!w.go;
  }
  window.addEventListener("site:install", paintInstall); // Chrome may offer it only after a while: the words turn into the button
  window.addEventListener("site:lang", paintInstall);

  // the big button: Chrome's own question. Its event works once; if it can't be used the sheet goes back to the words
  $("#install-go").addEventListener("click", async () => {
    const e = window.siteInstall;
    window.siteInstall = null;
    if (!e) { paintInstall(); return; }
    try {
      await e.prompt();
      if ((await e.userChoice).outcome === "accepted") installed(); else inst.close();
    } catch (err) { paintInstall(); }
  });
  function installed() {
    window.siteInstall = null;
    if (!inst.open || doneTimer || !ANDROID) return;
    $("#install-dlg-sub").textContent = t("install.done");
    ["#install-and", "#install-alt", ".install-act"].forEach((q) => { $(q, inst).hidden = true; });
    doneTimer = setTimeout(() => inst.close(), 2200);
  }
  window.addEventListener("appinstalled", installed);

  function openInstall(after) {
    afterInstall = after || null;
    ["#install-s1", "#install-s2"].forEach((q) => { $(q).hidden = KAKAO; });
    ["#install-s1k", "#install-s2k"].forEach((q) => { $(q).hidden = !KAKAO; });
    paintInstall();
    if (!inst.open) {
      inst.showModal();
      inst.focus({ preventScroll: true }); // the sheet, not its first button: no focus ring on a tap-first screen
    }
  }
  $("#install-safari").href = SAFARI;
  $$("[data-install-close]", inst).forEach((b) => b.addEventListener("click", () => inst.close()));
  // off to another browser: the sheet goes, and what would follow it here waits for the next visit
  inst.addEventListener("click", (e) => { if (e.target.closest("[data-install-out]")) { afterInstall = null; setTimeout(() => inst.close(), 300); } });
  inst.addEventListener("close", () => {
    if (doneTimer) { clearTimeout(doneTimer); doneTimer = 0; $(".install-act", inst).hidden = false; }
    const f = afterInstall;
    afterInstall = null;
    if (f) setTimeout(f, 300);
  });
  $("#push-app").addEventListener("click", () => { dlg.close(); setTimeout(() => openInstall(), 120); });

  // the installed app on a phone was opened: from now on no browser on such a phone offers it to this member
  function appOpened() {
    const s = seenNow();
    if (!APP || !standalone() || !member || !s || s[APP]) return;
    s[APP] = true;
    api("/api/me", { method: "POST", body: JSON.stringify({ seen: APP }) }).catch(() => { /* at the next opening */ });
  }

  // ?install=1: opened from another browser's sheet, so the sheet shows whatever was seen before; ?notify=1: from "Open in
  // Chrome" beside the switches, so this sheet opens
  let sentHere = false, sentOn = false;
  if (/[?&](install=1|notify=(1|app))\b/.test(location.search)) {
    const u = new URL(location.href), has = (k) => u.searchParams.get(k) === "1" && ANDROID && !standalone();
    sentHere = has("install");
    oldApp = u.searchParams.get("notify") === "app" && ANDROID && !standalone();
    sentOn = has("notify") || oldApp;
    u.searchParams.delete("install");
    u.searchParams.delete("notify");
    history.replaceState(null, "", u.pathname + u.search + u.hash);
  }

  /** At each new visit in an iPhone, iPad or Android browser: the sheet now, then `after` when it closes. False if it
   *  doesn't show: inside the app, on computers, for a member who has the app on such a phone, when it has come in this
   *  visit, or when the server can't say. */
  function offerInstall(after) {
    appOpened();
    const s = seenNow();
    let came = false;
    try { came = !!sessionStorage.getItem(INSTALL_KEY); } catch (e) { /* once per page then */ }
    if (sentOn) {
      sentOn = false;
      if (!free()) return false;
      if (after) dlg.addEventListener("close", () => setTimeout(after, 300), { once: true });
      open();
      return true;
    }
    if (!(installMode() || android()) || !member || document.querySelector("dialog[open]")) return false;
    if (!sentHere && (came || !s || s[APP] !== false)) return false;
    sentHere = false;
    const show = () => {
      if (!free()) { if (after) after(); return; }
      try { sessionStorage.setItem(INSTALL_KEY, "1"); } catch (e) { /* the next page asks again */ }
      openInstall(after);
    };
    // Chrome says it can install a moment after the page is up: wait for that a little, so the button comes first
    if (!android() || KAKAO || SAMSUNG || window.siteInstall) { show(); return true; }
    let timer = 0;
    const ready = () => { clearTimeout(timer); window.removeEventListener("site:install", ready); show(); };
    window.addEventListener("site:install", ready);
    timer = setTimeout(ready, 1200);
    return true;
  }

  /* ---------- the test notification: only the admin member sees the button (lib/push-test.js) ---------- */
  let test = null;
  const testBtn = $("#push-test");
  if (testBtn && member && member === admin) {
    testBtn.hidden = false;
    testBtn.addEventListener("click", async () => {
      dlg.close();
      test = test || (await import("./push-test.js")).createPushTest({ team });
      test.open();
    });
  }
  /** A test notification was pressed: tell the server, once. */
  function testOpened(n) {
    api("/api/push/test", { method: "POST", body: JSON.stringify({ opened: n }) }).catch(() => { /* only a report */ });
  }

  /* ---------- Lately and the team notices, where the markup has them ---------- */
  const lately = $("#push-late") ? createLately({ dlg, go }) : null;
  if (lately) openHooks.push(lately.open);
  const api_ = { setNotices, onSheet: (f) => openHooks.push(f) };
  const notices = $("#push-notes") ? createNotices({ push: api_, team, dlg }) : null;

  // a tapped notification, or the page opened from one: the test and the notice are told to the server, then the address goes on
  function arrived(url) {
    const u = new URL(url, location.origin), n = u.searchParams.get("test"), id = u.searchParams.get("notice");
    if (n) testOpened(n);
    if (id && notices) notices.opened(id);
    u.searchParams.delete("test");
    u.searchParams.delete("notice");
    return u.pathname + u.search + u.hash;
  }
  if (/[?&](test|notice)=/.test(location.search)) history.replaceState(null, "", arrived(location.href));
  if (CAN_PUSH) {
    navigator.serviceWorker.addEventListener("message", (e) => {
      const d = e.data || {};
      if (d.type === "app:open" && typeof d.url === "string" && d.url.startsWith("/")) go(arrived(d.url));
    });
  }

  return { open, openInstall, offerInstall, welcome, askInApp, whoChanged, standalone, mode: () => mode(),
    phone: () => IOS || ANDROID, phoneApp: () => (IOS || ANDROID) && standalone(), testOpened,
    setPending, setNotices, setOwn: (list) => lately && lately.setOwn(list), reloadNotices: () => notices && notices.reload(),
    onSheet: (f) => openHooks.push(f) };
}
