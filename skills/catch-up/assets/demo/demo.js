// The demo of Catch up: a made-up project, "Heat flow in a rod", with made-up papers, people and numbers (demo/research/).
import { member } from "./fake-api.js"; // before anything asks /api/catchup
import { renderMd } from "../../../lecture-notes-reader/assets/site/js/md.js";
import { initTheme, lockPhoneZoom, paintStatusBar, DIMS } from "../../../team-site-design-system/assets/theme.js";
import { wireLangButton } from "../../../team-site-design-system/assets/i18n.js";
import { createCatchup } from "../site/js/catchup.js";

const $ = (s) => document.querySelector(s);
const team = { members: [{ id: "alex", name: "Alex", colorId: "7" }, { id: "blair", name: "Blair", colorId: "10" }, { id: "casey", name: "Casey", colorId: "6" }] };

// base and data: the demo's texts lie beside this page; a site takes the defaults (/repo/, /data/catchup.json)
const catchup = createCatchup({ host: $("#pane-catchup"), team, me: () => ({ id: member }), renderMd, base: "./", data: "./data/catchup.json", timeZone: "Asia/Seoul" });

// the site's own router: whatever is not Catch up's is another tab
function route() {
  const hash = location.hash || "#catchup", ours = catchup.route(hash);
  $("#pane-catchup").hidden = !ours;
  $("#pane-other").hidden = ours;
  document.querySelectorAll(".tabs a").forEach((a) => a.setAttribute("aria-selected", String(!ours && a.hash === hash)));
  if (ours) $("#catchup-btn").setAttribute("aria-current", "page"); else $("#catchup-btn").removeAttribute("aria-current");
}
initTheme({ button: $("#theme-btn") });
wireLangButton(); // after every module has added its words
lockPhoneZoom();
paintStatusBar({ dims: DIMS + ",.cu-scrim:not([hidden])" }); // the guide's sheet dims the page too
globalThis.catchup = catchup; // for the console and test-page.mjs
catchup.start();
addEventListener("hashchange", route);
route();
