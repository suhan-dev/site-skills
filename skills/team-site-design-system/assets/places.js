// Each tab of the header keeps its own place. The page has one scroll position for all of them, so without this a tab opens as far
// down as the last one was, or is put right after its first paint, and the whole page seems to twitch.
//
//   const places = createPlaces(["refs"]);          the tabs whose bare address ("refs") opens their first view; the bare address
//                                                   of the others opens what was open there last
//   function route() {
//     const at = decodeURIComponent(location.hash.slice(1)), next = at.split("/")[0], y = scrollY;
//     $$("[data-pane]").forEach((p) => { p.hidden = p.dataset.pane !== next; });
//     if (next !== active) {
//       if (active) places.leave(active, here, y);  y is read before the panes are swapped: a short pane cuts it off
//       scrollTo({ top: places.of(next, at), behavior: "instant" });
//     }
//     active = next; here = at;
//   }
//   addEventListener("site:lang", places.forget);   the texts have another length now
//
// All in one step, before anything is drawn. What a tab does within itself (a chapter, a section) stays with the tab.
export function createPlaces(first = []) {
  const left = new Map(); // tab → { at: its address when it was left, y }
  return {
    leave(tab, at, y) { left.set(tab, { at, y: Math.max(0, Math.round(y) || 0) }); },
    /** How far down the tab opens: where it was left when the same thing comes back, else at the top. */
    of(tab, at) {
      const was = left.get(tab);
      return was && (was.at === at || (at === tab && !first.includes(tab))) ? was.y : 0;
    },
    forget() { left.clear(); },
  };
}
