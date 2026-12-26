// The demo of the AI log: made-up conversations of three made-up members about a made-up project, "Heat flow in a rod"
// (demo-data.js), and a made-up verification log (data/verification.json). The API lives inside the page (fake-api.js).
import { member } from "./fake-api.js"; // before anything asks /api/… or reads what this browser has seen
import { initTheme, lockPhoneZoom, paintStatusBar } from "../../../team-site-design-system/assets/theme.js";
import { wireLangButton } from "../../../team-site-design-system/assets/i18n.js";
import { sheetDialogs } from "../../../team-site-design-system/assets/sheet.js";
import "../site/js/ailog-strings.js";
import { createAiLog } from "../site/js/ailog.js";

const $ = (s) => document.querySelector(s);
const team = {
  repo: "example-lab/research", branch: "main",
  members: [{ id: "alex", name: "Alex", colorId: "7" }, { id: "blair", name: "Blair", colorId: "10" }, { id: "casey", name: "Casey", colorId: "6" }],
  program: { timeZone: "Asia/Seoul" },
};

// checks: the demo's rows lie beside this page; a site takes the default (/data/verification.json, made by build_verification.py)
const ailog = createAiLog({ team, me: () => ({ id: member }), checks: "./data/verification.json" });

// the site's own router: whatever is not the AI log's is another tab
function route() {
  const hash = location.hash || "#ai", ours = ailog.route(hash);
  $("#pane-ai").hidden = !ours;
  $("#pane-other").hidden = ours;
  document.querySelectorAll(".tabs a").forEach((a) => a.setAttribute("aria-selected", String(ours ? a.hash === "#ai" : a.hash === hash)));
}
initTheme({ button: $("#theme-btn") });
wireLangButton(); // after every module has added its words
lockPhoneZoom();
paintStatusBar();
sheetDialogs();
addEventListener("hashchange", route);
route();
