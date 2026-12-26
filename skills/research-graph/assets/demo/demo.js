// The demo of the research graph: a made-up project, "Heat flow in a rod", with made-up papers, people and numbers (demo/repo/, built
// into demo/data/ by build_graph.py). The small points are made-up works with numbers that begin with zeros: no real OpenAlex number.
import "./fake-api.js"; // before anything asks /api/prefs
import { initTheme, lockPhoneZoom, paintStatusBar } from "../../../team-site-design-system/assets/theme.js";
import { wireLangButton } from "../../../team-site-design-system/assets/i18n.js";
import "../site/js/graph-strings.js";
import "../site/js/graph-figure-ring.js"; // the example of a shape of the site's own
import { fromServer } from "../site/js/prefs.js";
import { createResearchGraph } from "../site/js/graph.js";

const $ = (s) => document.querySelector(s);
const enc = encodeURIComponent;
// data: the demo's files lie beside this page; a site takes the default (/data). The note, the report and the check open the made-up
// files of demo/repo here; in a site they open the References tab, the report and the AI log (the defaults).
const graph = createResearchGraph({
  repo: "example-org/example-lab", data: "./data", shapes: ["disc", "sphere", "ring"],
  noteHref: (id) => `./repo/references/notes/${enc(id)}.md`, reportHref: (id) => `./repo/research/reports/${enc(id)}.md`,
  checkHref: (id) => `./repo/verification/${enc(id.split("-")[0])}/bench.csv`,
});

// the site's own router: #map and #map/graph/… are the graph, whatever else is another tab
function route() {
  const hash = decodeURIComponent(location.hash || "#map"), ours = hash === "#map" || hash.startsWith("#map/");
  $("#pane-map").hidden = !ours;
  $("#pane-other").hidden = ours;
  document.querySelectorAll(".tabs a").forEach((a) => a.setAttribute("aria-selected", String(ours ? a.hash === "#map" : a.hash === hash)));
  if (!ours) { graph.hide(); return; }
  const [, , a, b] = hash.slice(1).split("/"); // map / graph / a / b
  graph.show(a || null, b || null);
}
$('.tabs a[href="#map"]').addEventListener("pointerdown", () => graph.warm(), { once: true }); // the data is on its way before the click ends
initTheme({ button: $("#theme-btn") });
wireLangButton(); // after every module has added its words
lockPhoneZoom();
paintStatusBar();
fetch("/api/prefs").then((r) => (r.ok ? r.json() : null)).then((d) => fromServer(d && d.prefs)).catch(() => fromServer(null));
addEventListener("hashchange", route);
route();
