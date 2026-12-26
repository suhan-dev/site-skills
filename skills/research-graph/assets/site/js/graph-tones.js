// The colours of the research graph. Topics that have many links with each other get colours that lie side by side, and a
// paper takes some of the colour of the papers it is joined to: so colours run into each other where the research does. The
// arithmetic is OKLab (Ottosson 2020), in which equal steps look equal, so no topic shouts and none is lost.
//
// Nothing in this file knows what the research is about: another site can take it as it is.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const toLinear = (s) => (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4), toGamma = (l) => (l <= 0.0031308 ? 12.92 * l : 1.055 * l ** (1 / 2.4) - 0.055);

export function labOf(css) {
  const m = String(css).trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i), v = m ? (m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1]) : null;
  const n = v ? [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16)) : (String(css).match(/[\d.]+/g) || [128, 128, 128]).slice(0, 3).map(Number);
  const [r, g, b] = n.map((x) => toLinear(clamp(x / 255, 0, 1)));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), a = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * a - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * a + 0.4505937099 * s, 0.0259040371 * l + 0.7825923 * a - 0.8086757660 * s];
}
function linear([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}
/** [r, g, b], 0 to 255. A colour the screen does not have loses chroma, not its hue. */
export function rgbOf([L, a, b]) {
  let k = 1, c = linear([L, a, b]);
  while (k > 0.05 && c.some((v) => v < -0.0005 || v > 1.0005)) { k -= 0.05; c = linear([L, a * k, b * k]); }
  return c.map((v) => Math.round(255 * toGamma(clamp(v, 0, 1))));
}
export const cssOf = (lab) => `rgb(${rgbOf(lab).join(",")})`;
export const mixLab = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);

// From sea green over blue, violet and rose to gold: hue, lightness, chroma on dark
const RAMP = [[172, 0.79, 0.125], [212, 0.78, 0.125], [252, 0.71, 0.150], [288, 0.68, 0.165], [328, 0.70, 0.175], [368, 0.71, 0.165], [408, 0.75, 0.145], [446, 0.83, 0.140]];
// The quiet set: the six colours of the first graph of papers (the team asked for them back), green, sea, violet, rose, apricot and gold, a little softer
const CALM = [[145, 0.73, 0.100], [215, 0.78, 0.088], [292, 0.72, 0.105], [355, 0.73, 0.110], [415, 0.78, 0.102], [446, 0.82, 0.095]];
// The deeper set, one more to choose (the team asked for it). Light and dark have their own numbers: any two of the six stay
// apart by 8 or more (OKLab, times 100), also for eyes that do not tell red, green or blue apart (Machado 2009)
const DEEP = {
  dark: [[174, 0.80, 0.100], [246, 0.718, 0.106], [289, 0.621, 0.119], [355, 0.62, 0.128], [405, 0.711, 0.107], [452, 0.813, 0.117]],
  light: [[187, 0.61, 0.086], [253, 0.529, 0.107], [293, 0.441, 0.125], [355, 0.489, 0.122], [393, 0.606, 0.131], [440, 0.692, 0.128]],
};
/** The first one is what a newcomer sees (the team chose neon). Who chose a set by hand keeps it: see js/graph.js, colours. */
export const PALETTES = ["neon", "colour", "calm", "deep"];
/** t from 0 to 1 along the ramp. */
export function rampAt(t, { dark = true, palette = PALETTES[0] } = {}) {
  const own = palette === "deep", set = own ? DEEP[dark ? "dark" : "light"] : palette === "calm" ? CALM : RAMP, neon = palette === "neon";
  const x = clamp(t, 0, 1) * (set.length - 1), i = Math.min(set.length - 2, Math.floor(x)), k = x - i, [h, l, c] = set[i].map((v, j) => v + (set[i + 1][j] - v) * k);
  const L = own ? l : dark ? l + (neon ? 0.035 : 0) : 0.40 + 0.26 * l, C = c * (neon ? 1.28 : 1) * (dark || own ? 1 : 1.02), a = h * Math.PI / 180;
  return [L, C * Math.cos(a), C * Math.sin(a)];
}
export const ownTone = (dark) => (dark ? [0.90, 0.004, 0.034] : [0.36, -0.004, -0.030]);

/** Topics in the row in which linked ones stand side by side. groups: topic of each point (or -1); edges: [{ a, b, w }] */
export function topicRow(count, groups, edges) {
  const tie = Array.from({ length: count }, () => new Float64Array(count)), size = new Float64Array(count);
  groups.forEach((g) => { if (g >= 0) size[g]++; });
  for (const { a, b, w } of edges) { const p = groups[a], q = groups[b]; if (p >= 0 && q >= 0 && p !== q) { const v = w / Math.sqrt(size[p] * size[q]); tie[p][q] += v; tie[q][p] += v; } }
  const row = [...size.keys()], place = Int32Array.from(row), cost = (g, at, not) => { let s = 0; for (let k = 0; k < count; k++) if (k !== g && k !== not) s += tie[g][k] * Math.abs(at - place[k]); return s; };
  for (let better = true, round = 0; better && round < 60; round++) {
    better = false;
    for (let i = 0; i < count; i++) for (let j = i + 1; j < count; j++) {
      const p = row[i], q = row[j];
      if (cost(p, j, q) + cost(q, i, p) < cost(p, i, q) + cost(q, j, p) - 1e-9) { row[i] = q; row[j] = p; place[p] = j; place[q] = i; better = true; }
    }
  }
  return row;
}
