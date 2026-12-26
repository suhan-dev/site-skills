// Draws the research graph (js/graph-space.js) on WebGL 2 or, without it, on a plain canvas: the papers around ours with the lines to those
// of ours that they are joined to, the lines between our papers, and our papers. Ours arrive in the pixels of the page; the cited works, many thousands, are
// sent once and turned on the graphics card.
//
// Nothing in this file knows what the research is about: another site can take it as it is.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const CAMERA = `uniform mat3 turn; uniform vec4 view; uniform vec2 size; uniform float reach;
vec4 seen(vec3 p, out float near) { vec3 q = turn * p; near = reach / (reach - q.z); vec2 s = view.xy + vec2(q.x, -q.y) * near * view.z; return vec4(s / size * vec2(2., -2.) + vec2(-1., 1.), -q.z / 8., 1.); }`;
const SOLID = [`#version 300 es
${CAMERA} in vec3 p; void main() { float k; gl_Position = seen(p, k); gl_Position.z += .0012; }`, `#version 300 es
precision mediump float; out vec4 c; void main() { c = vec4(0.); }`];
const WORK = [`#version 300 es
${CAMERA} in vec3 p; in vec3 normal; in vec2 more; in vec4 tone; uniform float dpr, unit, light, deep, behind; out vec4 c; out float r;
void main() {
  float k; gl_Position = seen(p, k); float z = (turn * p).z, face = dot(normal, normal) > .1 ? (turn * normal).z : 2.;
  float lum = face > 1.5 ? 1. : mix(behind, .66 + .28 * face + .46 * pow(1. - min(1., abs(face)), 2.5), smoothstep(-.12, .04, face));
  lum *= mix(1., clamp(.80 + .26 * z, .34, 1.1), deep);
  r = dpr * clamp(k * more.x * unit, .8, 14.); gl_PointSize = more.y < .004 ? 0. : r + 1.; c = vec4(tone.rgb, clamp(more.y * lum * light, 0., 1.));
}`, `#version 300 es
precision mediump float; in vec4 c; in float r; uniform float add; out vec4 o;
void main() { float d = length(gl_PointCoord - .5) * (r + 1.), a = c.a * clamp(r * .5 + .5 - d, 0., 1.); if (a <= 0.) discard; o = vec4(c.rgb * a, a * (1. - add)); }`];
const SPOKE = [`#version 300 es
${CAMERA} in vec2 corner; in vec3 a; in vec3 b; in float fade; in vec4 one; in vec4 two; uniform float light, wide, deep; out vec4 c; out float off;
void main() {
  float k; vec4 u = seen(a, k), v = seen(b, k); vec2 s = u.xy * size * .5, e = v.xy * size * .5, d = e - s; float l = max(length(d), .001); vec2 n = vec2(-d.y, d.x) / l;
  float z = (turn * mix(a, b, corner.x)).z; off = corner.y * 1.25; vec2 q = mix(s, e, corner.x) + n * off;
  gl_Position = fade < .003 ? vec4(2., 2., 2., 1.) : vec4(q / size * 2., mix(u.z, v.z, corner.x), 1.);
  c = mix(one, two, corner.x); c.a = clamp(fade * light * wide * mix(1., clamp(.80 + .26 * z, .3, 1.1), deep), 0., 1.);
}`, `#version 300 es
precision mediump float; in vec4 c; in float off; uniform float add; out vec4 o;
void main() { float a = c.a * clamp(1.1 - abs(off), 0., 1.); o = vec4(c.rgb * a, a * (1. - add)); }`];
const LINE = [`#version 300 es
in vec2 corner; in vec4 ends; in float wide; in vec4 one; in vec4 two; uniform vec2 size; out vec4 c; out float off; out float half_;
void main() { vec2 d = ends.zw - ends.xy; float l = max(length(d), .001); vec2 n = vec2(-d.y, d.x) / l; half_ = max(wide, 1.) * .5; float r = half_ + .75; off = corner.y * r;
  vec2 s = mix(ends.xy, ends.zw, corner.x) + n * off; gl_Position = vec4(s / size * vec2(2., -2.) + vec2(-1., 1.), 0., 1.); c = mix(one, two, corner.x); c.a *= min(1., wide); }`, `#version 300 es
precision mediump float; in vec4 c; in float off; in float half_; uniform float add; out vec4 o;
void main() { float a = c.a * clamp(half_ + .6 - abs(off), 0., 1.); o = vec4(c.rgb * a, a * (1. - add)); }`];
const LIGHT = [`#version 300 es
in vec2 corner; in vec4 at; in vec4 tone; uniform vec2 size; out vec2 v; out vec2 r; out vec4 c;
void main() { float full = at.z + 1. + at.w * (4. + at.z * 3.2); v = corner * full; r = vec2(at.z, full); c = tone; c.a = tone.a; vec2 s = at.xy + v; gl_Position = vec4(s / size * vec2(2., -2.) + vec2(-1., 1.), 0., 1.); }`, `#version 300 es
precision mediump float; in vec2 v; in vec2 r; in vec4 c; uniform float add, star; out vec4 o;
void main() { float d = length(v), core = clamp(r.x + .5 - d, 0., 1.), out_ = clamp((d - r.x * .55) / max(.01, r.y - r.x * .55), 0., 1.), halo = r.y > r.x + 1.6 ? .42 * pow(1. - out_, 3.2) * (1. - core) : 0.;
  vec3 k = mix(c.rgb, vec3(1.), star * core * pow(clamp(1. - d / (r.x + .5), 0., 1.), 1.3)); o = vec4((k * core + c.rgb * halo) * c.a, c.a * (core + halo * (1. - add))); }`];

function webgl(canvas) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: true, powerPreference: "high-performance" });
  if (!gl) return null;
  const F = Float32Array.BYTES_PER_ELEMENT;
  let P, corners, works, spokes, solid;
  function program([vs, fs]) {
    const p = gl.createProgram();
    for (const [kind, text] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(kind);
      gl.shaderSource(s, text); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error("graph: " + gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    const u = {}, a = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name); }
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i++) { const { name } = gl.getActiveAttrib(p, i); a[name] = gl.getAttribLocation(p, name); }
    return { p, u, a };
  }
  const buffer = (data) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); if (data) gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
  function layout(prog, parts) { // parts: [buffer, stride, instanced, [name, size, offset, type]...]
    const v = gl.createVertexArray();
    gl.bindVertexArray(v);
    for (const [b, stride, each, ...names] of parts) {
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      for (const [name, n, off, bytes] of names) {
        const at = prog.a[name];
        if (at === undefined || at < 0) continue;
        gl.enableVertexAttribArray(at);
        gl.vertexAttribPointer(at, n, bytes ? gl.UNSIGNED_BYTE : gl.FLOAT, !!bytes, stride, off);
        if (each) gl.vertexAttribDivisor(at, 1);
      }
    }
    gl.bindVertexArray(null);
    return v;
  }
  let lines, lights;
  function begin() {
    P = { solid: program(SOLID), work: program(WORK), spoke: program(SPOKE), line: program(LINE), light: program(LIGHT) };
    corners = [buffer(new Float32Array([0, -1, 1, -1, 0, 1, 1, 1])), buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]))];
    lines = { b: buffer() }; lights = { b: buffer() };
    lines.v = layout(P.line, [[corners[0], 0, false, ["corner", 2, 0]], [lines.b, 7 * F, true, ["ends", 4, 0], ["wide", 1, 4 * F], ["one", 4, 5 * F, true], ["two", 4, 6 * F, true]]]);
    lights.v = layout(P.light, [[corners[1], 0, false, ["corner", 2, 0]], [lights.b, 5 * F, true, ["at", 4, 0], ["tone", 4, 4 * F, true]]]);
    works = { b: buffer(), c: buffer() }; spokes = { b: buffer(), c: buffer() }; solid = { b: buffer() };
    works.v = layout(P.work, [[works.b, 8 * F, false, ["p", 3, 0], ["normal", 3, 3 * F], ["more", 2, 6 * F]], [works.c, 4, false, ["tone", 4, 0, true]]]);
    spokes.v = layout(P.spoke, [[corners[0], 0, false, ["corner", 2, 0]], [spokes.b, 7 * F, true, ["a", 3, 0], ["b", 3, 3 * F], ["fade", 1, 6 * F]], [spokes.c, 8, true, ["one", 4, 0, true], ["two", 4, 4, true]]]);
    solid.v = layout(P.solid, [[solid.b, 0, false, ["p", 3, 0]]]);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.LEQUAL);
  }
  begin();
  canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
  const use = (prog, s) => { gl.useProgram(prog.p); const u = prog.u, c = s.camera; if (u.size) gl.uniform2f(u.size, s.w, s.h); if (u.turn) { gl.uniformMatrix3fv(u.turn, false, c.turn); gl.uniform4f(u.view, c.x, c.y, c.scale, c.zoom); gl.uniform1f(u.reach, c.reach); } return u; };
  /** Sends what has changed since the last picture. */
  function send(on, from) {
    if (on.moved !== from.moved) { on.moved = from.moved; gl.bindBuffer(gl.ARRAY_BUFFER, on.b); gl.bufferData(gl.ARRAY_BUFFER, from.data, gl.DYNAMIC_DRAW); }
    if (on.c && on.tinted !== from.tinted) { on.tinted = from.tinted; gl.bindBuffer(gl.ARRAY_BUFFER, on.c); gl.bufferData(gl.ARRAY_BUFFER, from.tones, gl.DYNAMIC_DRAW); }
  }
  return {
    kind: "webgl",
    restored(f) { canvas.addEventListener("webglcontextrestored", () => { begin(); f(); }); },
    draw(s) {
      if (gl.isContextLost()) return;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(...s.background.map((v) => v / 255), 1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const w = s.works, hides = w.solid && w.closed > 0;
      if (hides) { // the body of a figure is not seen; it hides what stands behind it
        send(solid, w.solid); use(P.solid, s); gl.enable(gl.DEPTH_TEST); gl.colorMask(false, false, false, false);
        gl.bindVertexArray(solid.v); gl.drawArrays(gl.TRIANGLES, 0, w.solid.data.length / 3); gl.colorMask(true, true, true, true);
      }
      gl.depthMask(false);
      if (s.spokes.count && s.spokes.light > 0) {
        const u = use(P.spoke, s); send(spokes, s.spokes); gl.uniform1f(u.add, s.add * 0.8); gl.uniform1f(u.wide, 1); gl.uniform1f(u.deep, w.deep); gl.bindVertexArray(spokes.v);
        if (hides) { gl.uniform1f(u.light, s.spokes.light * w.closed); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, s.spokes.count); gl.disable(gl.DEPTH_TEST); }
        gl.uniform1f(u.light, s.spokes.light * (hides ? 1 - 0.86 * w.closed : 1)); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, s.spokes.count);
      }
      if (w.count && w.light > 0) {
        const u = use(P.work, s); send(works, w); gl.uniform1f(u.add, s.add * 0.6); gl.uniform1f(u.dpr, s.dpr); gl.uniform1f(u.unit, w.unit); gl.uniform1f(u.deep, w.deep); gl.uniform1f(u.behind, w.behind); gl.bindVertexArray(works.v);
        if (hides) { gl.enable(gl.DEPTH_TEST); gl.uniform1f(u.light, w.light * w.closed); gl.drawArrays(gl.POINTS, 0, w.count); }
        gl.disable(gl.DEPTH_TEST); gl.uniform1f(u.light, w.light * (hides ? 1 - 0.80 * w.closed : 1)); gl.drawArrays(gl.POINTS, 0, w.count); // what is hidden still shimmers through
      }
      gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
      if (s.lines.count) {
        const u = use(P.line, s);
        gl.uniform1f(u.add, s.add * 0.8); gl.bindBuffer(gl.ARRAY_BUFFER, lines.b); gl.bufferData(gl.ARRAY_BUFFER, s.lines.f.subarray(0, 7 * s.lines.count), gl.STREAM_DRAW);
        gl.bindVertexArray(lines.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, s.lines.count);
      }
      if (s.lights.count) {
        const u = use(P.light, s);
        gl.uniform1f(u.add, s.add); gl.uniform1f(u.star, s.star); gl.bindBuffer(gl.ARRAY_BUFFER, lights.b); gl.bufferData(gl.ARRAY_BUFFER, s.lights.f.subarray(0, 5 * s.lights.count), gl.STREAM_DRAW);
        gl.bindVertexArray(lights.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, s.lights.count);
      }
      gl.bindVertexArray(null);
    },
  };
}

/** The same picture with fewer means: no glow, and no lines to the cited works. */
function plain(canvas) {
  const c = canvas.getContext("2d", { alpha: false });
  const css = (v, k = 1) => `rgba(${v & 255},${(v >> 8) & 255},${(v >> 16) & 255},${(((v >>> 24) / 255) * k).toFixed(3)})`;
  return {
    kind: "plain", restored() {},
    draw(s) {
      if (!c) return;
      c.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
      c.fillStyle = `rgb(${s.background.join(",")})`; c.fillRect(0, 0, s.w, s.h);
      const { turn: m, x, y, scale, reach } = s.camera;
      const w = s.works;
      if (w.light > 0) for (let i = 0; i < w.count; i++) {
        const o = 8 * i, p = w.data;
        if (p[o + 7] < 0.02) continue;
        const z = m[2] * p[o] + m[5] * p[o + 1] + m[8] * p[o + 2], face = m[2] * p[o + 3] + m[5] * p[o + 4] + m[8] * p[o + 5], k = reach / (reach - z) * scale, r = clamp(p[o + 6] * w.unit, 0.8, 14);
        c.fillStyle = `rgba(${w.tones[4 * i]},${w.tones[4 * i + 1]},${w.tones[4 * i + 2]},${(clamp(p[o + 7] * w.light, 0, 1) * (face < -0.04 ? w.behind : 1)).toFixed(2)})`;
        c.fillRect(x + (m[0] * p[o] + m[3] * p[o + 1] + m[6] * p[o + 2]) * k - r / 2, y - (m[1] * p[o] + m[4] * p[o + 1] + m[7] * p[o + 2]) * k - r / 2, r, r);
      }
      const { f, u, count } = s.lines;
      for (let i = 0; i < count; i++) { const k = 7 * i; c.strokeStyle = css(u[k + 5]); c.lineWidth = f[k + 4]; c.beginPath(); c.moveTo(f[k], f[k + 1]); c.lineTo(f[k + 2], f[k + 3]); c.stroke(); }
      for (let i = 0; i < s.lights.count; i++) { const k = 5 * i, a = s.lights.f; c.fillStyle = css(s.lights.u[k + 4]); c.beginPath(); c.arc(a[k], a[k + 1], a[k + 2], 0, 6.2832); c.fill(); }
    },
  };
}

/** The painter, with the canvas that it paints on: one that WebGL has touched and could not use gives no plain pen any more, so another takes its place. */
export function createPainter(canvas) {
  let p = null;
  try { p = webgl(canvas); } catch (e) { console.warn(e); const bare = canvas.cloneNode(false); canvas.replaceWith(bare); canvas = bare; }
  return Object.assign(p || plain(canvas), { canvas });
}
/** Room for `size` numbers per item, as floats and as packed colours over the same memory. */
export function strip(size, items) { const b = new ArrayBuffer(4 * size * Math.max(1, items)); return { f: new Float32Array(b), u: new Uint32Array(b), count: 0 }; }
