// Demo wiring: the References tab exactly as a site starts it, with the demo's own data (a made-up project, "Heat flow in a rod").
// data/ is made from ./references by the real build step (inside assets/demo):
//   python3 ../build_refs.py --root . --out data
// Addresses: # (Overview) · #refs/papers · #refs/papers/2014-quill-filling-the-gap · #refs/surveys/sandmoor, with /ko or /en behind.
// ?q=hart searches · ?f=Calculating picks a topic · ?at=sec-tools jumps to a section of the overview.
import { createRefs } from "../site/js/refs.js";
import { MD_VENDOR } from "../site/js/md.js";
import { initTheme } from "../../../team-site-design-system/assets/theme.js";
import { wireLangButton } from "../../../team-site-design-system/assets/i18n.js";
import { createPlaces } from "../../../team-site-design-system/assets/places.js";

const $ = (s) => document.querySelector(s);
MD_VENDOR.katex = "./vendor/katex/katex.min.js";
const team = await (await fetch("./site/data/team.json")).json();
const q = new URLSearchParams(location.search);

// what the skill catch-up would say: two notes were ticked there
const ticks = { "note-2009-oster-rods-that-sag": 1, "note-2011-arden-gap": 1 };
const reading = { mine: () => ticks, look: () => {} };
globalThis.demoTicks = ticks; // the test adds one

const refs = createRefs({
  team, dataUrl: "./data", overviewUrl: "./site/data/problem.json", base: "./", reading,
  highlight: { names: ["B. Hart", "C. Lin"], label: { en: "our advisors", ko: "지도 교수" } }, // made-up names
});

// the site's own router: every tab keeps its place, also when another one was open in between
const places = createPlaces(["refs"]);
let active = "", here = "";
async function route() {
  const at = decodeURIComponent(location.hash.slice(1)) || "refs", [next, ...rest] = at.split("/"), ours = next === "refs", y = scrollY;
  $("#pane-refs").hidden = !ours;
  $("#pane-other").hidden = ours;
  document.querySelectorAll(".tabs a").forEach((a) => a.setAttribute("aria-selected", String(a.getAttribute("href").slice(1).split("/")[0] === next)));
  if (next !== active) {
    if (active) places.leave(active, here, y);
    scrollTo({ top: places.of(next, at), behavior: "instant" });
  }
  active = next; here = at;
  if (ours) await refs.show(...rest);
}
addEventListener("site:lang", places.forget);
addEventListener("hashchange", route);
if (q.get("at") === "sec-papers" || q.get("q") || q.get("f")) history.replaceState(null, "", "#refs/papers");
await route();
if (q.get("q")) { const i = $("#pp-q"); i.value = q.get("q"); i.dispatchEvent(new Event("input", { bubbles: true })); }
if (q.get("f")) document.querySelector(`#pp-side [data-k="topic"][data-v="${CSS.escape(q.get("f"))}"]`)?.click();
if (q.get("at")) document.getElementById(q.get("at"))?.scrollIntoView({ block: "start" });
window.demoRefs = refs;

initTheme({ button: $("#theme-btn") });
wireLangButton();
