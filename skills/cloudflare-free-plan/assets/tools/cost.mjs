#!/usr/bin/env node
// What a busy day of the site costs, feature by feature, against Cloudflare's free limits. CALCULATED from how often the shipped code
// asks and from what its queries read, not measured: measure with lib/meter.js and in the dashboard (references/measuring.md).
//   node tools/cost.mjs                                        three members, two devices each, four hours in view
//   node tools/cost.mjs members=6 hours=8 live=1               other numbers; every name in TEAM below can be given
// A new feature gets a line in FEATURES before it is built. A line that is over 5 % of anything is thought through again.
import { pathToFileURL } from "node:url";

export const TEAM = {
  members: 3, devices: 2, // devices of each member on which the site is open
  hours: 4,     // that a page is in view, on each of these devices
  openings: 10, // of the site, on each device
  files: 45,    // of an opening that go through functions/_middleware.js: page, scripts, styles, data
  chat: 0.25,   // the part of the time in which the chat is open
  messages: 60, // in the chat, all members together
  live: 0,      // 1: the chat has its live line (team-chat, tools/live)
  polls: 3,     // open at the same time
  ticks: 40,    // that each member sets in Catch up
  read: 200,    // items that each member has read there before
  events: 6,    // new events of the day
  steps: 20,    // of the site guide that each member looks at (chapters, new features)
};
export const FREE = { requests: 100_000, read: 5_000_000, written: 100_000, live: 100_000 }; // a day, for the whole account: references/limits.md

// → { requests, read, written, live }: requests to functions, rows of D1, requests to Durable Objects
export const FEATURES = {
  "opening the site": (t) => ({ requests: t.pages * t.openings * t.files, read: t.pages * t.openings }), // the session once per isolate and minute
  "calendar": (t) => ({ requests: t.inView * 60 + t.pages * t.openings }), // Google holds the events: no rows
  "polls": (t) => ({ requests: t.inView * 60, read: t.inView * 60 * 2 * (t.polls + t.polls * t.members), written: t.polls * (2 + t.members) }),
  "chat": (t) => {
    const often = t.live ? [60, 12] : [900, 80], asked = t.inView * (t.chat * often[0] + (1 - t.chat) * often[1]);
    return { requests: asked + t.messages, read: 2 * asked + t.messages * (t.live ? 1 : t.pages), written: 2 * t.messages,
      live: t.live ? t.messages + t.pages * t.hours + (t.inView * 144) / 20 : 0 }; // telling, opening again every hour, pings (20 count as one)
  },
  "catch up": (t) => ({ requests: t.inView * 120, written: 3 * t.members * t.ticks,
    read: t.inView * 120 * t.members + t.ticks * t.members * (2 * t.members + 8) + t.ticks * t.members * (t.pages - 1) * (t.read + t.ticks / 2) }),
  "site guide": (t) => ({ requests: t.pages * t.openings + t.members * t.steps, read: t.pages * t.openings + t.members * t.steps, written: t.members * t.steps }),
  "notifications, the minute tick": (t) => { // the cron Worker calls the site: two requests a minute; jobs of two days are kept
    const jobs = 3 * t.events * t.pages;
    return { requests: 2 * 1440, read: 1440 * (8 + 2 * t.pages) + 24 * 2 * jobs, written: 3 * jobs + 2 * t.events };
  },
};

export function day(given = {}) {
  const t = { ...TEAM, ...given };
  t.pages = t.members * t.devices;
  t.inView = t.pages * t.hours;
  const lines = Object.entries(FEATURES).map(([name, f]) => ({ name, requests: 0, read: 0, written: 0, live: 0, ...f(t) }));
  const all = lines.reduce((a, l) => ({ name: "all together", ...Object.fromEntries(Object.keys(FREE).map((k) => [k, (a[k] || 0) + l[k]])) }), {});
  return { t, lines, all };
}
/** 1234.5 of 100,000 → "1,235 (1.2 %)" */
export const share = (n, of) => (n ? `${Math.round(n).toLocaleString("en-US")} (${((n / of) * 100).toFixed(1)} %)` : "0");

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const given = Object.fromEntries(process.argv.slice(2).map((a) => a.split("=")).map(([k, v]) => [k, Number(v)]));
  for (const k of Object.keys(given)) if (!(k in TEAM) || !(given[k] >= 0)) { console.error(`${k}: not one of ${Object.keys(TEAM).join(", ")}, or not a number`); process.exit(1); }
  const { t, lines, all } = day(given);
  console.log(`${t.members} members, ${t.devices} devices each, ${t.hours} h in view, a day (calculated)\n`);
  const cols = [["", (l) => l.name], ["requests", (l) => share(l.requests, FREE.requests)], ["rows read", (l) => share(l.read, FREE.read)], ["rows written", (l) => share(l.written, FREE.written)], ...(t.live ? [["Durable Object requests", (l) => share(l.live, FREE.live)]] : [])];
  console.log(`| ${cols.map(([h]) => h).join(" | ")} |\n|${cols.map(() => "---").join("|")}|`);
  for (const l of [...lines, all]) console.log(`| ${cols.map(([, f]) => f(l)).join(" | ")} |`);
}
