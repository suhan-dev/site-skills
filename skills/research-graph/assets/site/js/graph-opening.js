// A visible network in its saved layout, with a brief motion through its links when it opens or a point is held.
// Links have fixed rest lengths. Close points push back only when they come closer than in the saved layout.
export const STEP = 1000 / 60;
export const HOLD_DELAY = 260;
export const OPEN = { end: 3000, pop: 340, fade: 150, line: [45, 420], names: 400 };
const RELEASE = 1750;

export const rise = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
/** Reveal a point in place, with a small lift in its radius. It is visible from the first frame. */
export function popScale(age) {
  const k = Math.max(0, Math.min(1, age / OPEN.pop)) - 1;
  return 1 + 0.30 * k * k * (3.2 * k + 2.2);
}

export class Opening {
  /** x, y: saved positions; links: [[a, b, strength 0 to 1]]; groups: one topic per point. */
  constructor(x, y, links, groups = [], { intro = true, fromX = x, fromY = y } = {}) {
    const n = x.length, w = Math.max(1, (Math.max(...x) - Math.min(...x)) / 2), h = Math.max(1, (Math.max(...y) - Math.min(...y)) / 2);
    Object.assign(this, { tx: x, ty: y, end: OPEN.end, intro, t: 0, unit: Math.sqrt(w * h), lastHeld: -Infinity, focus: -1, holdStart: 0 });
    this.x = Float64Array.from(fromX); this.y = Float64Array.from(fromY);
    this.ox = this.x.slice(); this.oy = this.y.slice();
    [this.vx, this.vy, this.fx, this.fy, this.at, this.influence] = Array.from({ length: 6 }, () => new Float64Array(n));
    this.near = Array.from({ length: n }, () => []);
    this.links = links.map(([p, q, w]) => {
      this.near[p].push(q); this.near[q].push(p);
      return { p, q, strength: 0.029 + 0.041 * w, length: Math.hypot(x[p] - x[q], y[p] - y[q]) };
    });
    this.mass = Float64Array.from(this.near, (l) => Math.sqrt(1 + 0.18 * l.length));
    this.pulses = []; this.nextPulse = 0;
    if (!intro) return;
    const clusters = new Map();
    for (let i = 0; i < n; i++) {
      const topic = groups[i];
      if (!clusters.has(topic)) clusters.set(topic, []);
      clusters.get(topic).push(i);
    }
    let group = 0;
    for (const nodes of clusters.values()) {
      const wave = ((group * 577) % 997) / 997, at = 60 + 320 * wave, angle = group++ * 2.39996323;
      const cx = nodes.reduce((sum, i) => sum + x[i], 0) / nodes.length, cy = nodes.reduce((sum, i) => sum + y[i], 0) / nodes.length;
      const direction = group % 2 ? 1 : -1;
      for (const i of nodes) {
        this.at[i] = at + 65 * ((i * 7919) % 997) / 997;
        // A local twist around each topic's own centre gives the opening motion without changing the graph's scale.
        const dx = x[i] - cx, dy = y[i] - cy, span = Math.max(0.060 * this.unit, Math.hypot(dx, dy));
        this.pulses.push({ at: this.at[i], i, dx: -0.57 * direction * dy / span, dy: 0.57 * direction * dx / span });
      }
      nodes.sort((a, b) => this.near[b].length - this.near[a].length || a - b);
      const hub = nodes[0], other = nodes.find((i) => Math.hypot(x[i] - x[hub], y[i] - y[hub]) > this.unit * 0.09);
      this.pulses.push({ at, i: hub, dx: Math.cos(angle), dy: Math.sin(angle) });
      if (other !== undefined) this.pulses.push({ at: at + 160, i: other, dx: -Math.cos(angle) * 0.72, dy: -Math.sin(angle) * 0.72 });
    }
    this.pulses.sort((a, b) => a.at - b.at);
  }

  get done() { return (!this.intro || this.t >= OPEN.end) && this.t - this.lastHeld >= RELEASE; }

  between(i, s) { return [this.ox[i] + (this.x[i] - this.ox[i]) * s, this.oy[i] + (this.y[i] - this.oy[i]) * s]; }

  /** A held point affects its links first. Each step along the network passes a smaller part of the pull. */
  held(i) {
    this.lastHeld = this.t;
    if (i === this.focus) return;
    this.focus = i; this.holdStart = this.t;
    const field = this.influence;
    field.fill(0); field[i] = 1;
    let ring = [i];
    for (const strength of [0.58, 0.30, 0.12]) {
      const next = [];
      for (const p of ring) for (const q of this.near[p]) if (!field[q]) { field[q] = strength; next.push(q); }
      ring = next;
    }
  }

  /** Near neighbours push apart only when they get closer than they normally stand. */
  repel(heat) {
    const { x, y, tx, ty, fx, fy, unit } = this, space = 0.082 * unit;
    const byX = [...x.keys()].sort((p, q) => x[p] - x[q]);
    for (let i = 0; i < byX.length; i++) {
      const p = byX[i];
      for (let j = i + 1; j < byX.length; j++) {
        const q = byX[j], dx = x[q] - x[p], dy = y[q] - y[p];
        if (dx >= space) break;
        if (Math.abs(dy) >= space) continue;
        const d = Math.hypot(dx, dy), gap = Math.min(space, Math.hypot(tx[q] - tx[p], ty[q] - ty[p])) - d;
        if (gap <= 0 || d < 0.001) continue;
        const f = gap * 0.24 * heat / d;
        fx[p] -= dx * f; fy[p] -= dy * f;
        fx[q] += dx * f; fy[q] += dy * f;
      }
    }
  }

  /** One fixed step. The renderer pins the held point under the pointer. */
  step(held = -1) {
    const { x, y, fx, fy, vx, vy, tx, ty, links, unit, mass, influence } = this;
    const t = (this.t += STEP);
    if (held >= 0) this.held(held);
    const sinceHeld = t - this.lastHeld, holdAge = t - this.holdStart;
    const hold = rise(holdAge / 320) * (1 - rise(sinceHeld / 700));
    const heat = Math.max(this.intro ? 1 - rise((t - 650) / 1220) : 0, 1 - rise(sinceHeld / 1100));
    const anchor = 0.020 + (1 - heat) * 0.072, breath = (0.86 + 0.14 * Math.sin(holdAge / 160)) * hold;
    while (this.nextPulse < this.pulses.length && this.pulses[this.nextPulse].at <= t) {
      const { i, dx, dy } = this.pulses[this.nextPulse++];
      if (i !== held) { vx[i] += dx * unit * 0.052; vy[i] += dy * unit * 0.052; }
    }
    this.ox.set(x); this.oy.set(y);
    for (let i = 0; i < x.length; i++) {
      fx[i] = (tx[i] - x[i]) * anchor;
      fy[i] = (ty[i] - y[i]) * anchor;
    }
    if (heat > 0) {
      for (const { p, q, strength, length } of links) {
        const dx = x[q] - x[p], dy = y[q] - y[p], d = Math.hypot(dx, dy) || 1;
        const rest = length * (1 - 0.38 * breath * Math.max(influence[p], influence[q]));
        const f = strength * heat * (d - rest) / d;
        fx[p] += dx * f; fy[p] += dy * f;
        fx[q] -= dx * f; fy[q] -= dy * f;
      }
      this.repel(heat);
    }
    const damp = 0.70 + 0.19 * heat, speedLimit = 0.016 * unit;
    for (let i = 0; i < x.length; i++) {
      if (i === held) { vx[i] = vy[i] = 0; continue; }
      vx[i] = (vx[i] + fx[i] / mass[i]) * damp;
      vy[i] = (vy[i] + fy[i] / mass[i]) * damp;
      const speed = Math.hypot(vx[i], vy[i]);
      if (speed > speedLimit) { vx[i] *= speedLimit / speed; vy[i] *= speedLimit / speed; }
      x[i] += vx[i]; y[i] += vy[i];
    }
  }
}
