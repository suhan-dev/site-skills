import { initTheme, lockPhoneZoom, paintStatusBar } from "./theme.js";
import { wireLangButton } from "./i18n.js";
import { sheetDialogs } from "./sheet.js";
import { keepFresh } from "./fresh.js";

initTheme({ button: document.getElementById("theme-btn") });
wireLangButton();     // after every feature has added its words
lockPhoneZoom();
sheetDialogs();       // after the dialogs are in the page: the page behind holds still, a press outside closes
paintStatusBar();     // the installed app: the strip with the clock gets the colour of what is under it
keepFresh();          // a page left open takes the new version when it comes back to the front

// show which settings this deployment has (names only)
fetch("/api/health").then((r) => r.json()).then((h) => {
  const on = Object.entries({ ...h.vars, ...h.bindings }).map(([k, v]) => `${k} ${v ? "✓" : "–"}`).join(" · ");
  document.getElementById("health").textContent = on;
}).catch(() => {});
