// Demo only: the few pieces of Markdown that the made-up conversations use, under the name and shape ailog-md.js expects
// from marked (new Marked(options), use({ renderer: { html, image, link } }), parse), so that this page runs from any
// static server with nothing downloaded. A real site uses marked 15.0.12 itself (vendor/marked, fetched by
// lecture-notes-reader/assets/fetch-vendor.sh); the import map in index.html is the only place that says otherwise.
// tools/test-ailog-md.mjs runs the same checks against both.
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const LIST = /^\s*([-*+]|\d+\.)\s+/;

export class Marked {
  constructor(opt = {}) { this.opt = opt; this.r = {}; }
  use({ renderer } = {}) { if (renderer) Object.assign(this.r, renderer); return this; }
  inline(s) {
    const keep = [], put = (html) => { keep.push(html); return `\u0001${keep.length - 1}\u0002`; };
    const ctx = { parser: { parseInline: (tokens) => tokens.map((x) => this.inline(x.text)).join("") } };
    const text = (t) => [{ type: "text", raw: t, text: t }];
    s = s.replace(/`([^`\n]+)`/g, (_, c) => put(`<code>${esc(c)}</code>`))
      .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, t, href) => put(this.r.image ? this.r.image.call(ctx, { href, text: t, tokens: text(t) }) : `<img src="${esc(href)}" alt="${esc(t)}">`))
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, href) => put(this.r.link ? this.r.link.call(ctx, { href, text: t, tokens: text(t) }) : `<a href="${esc(href)}">${this.inline(t)}</a>`))
      .replace(/<\/?[A-Za-z][^>\n]*>/g, (m) => put(this.r.html ? this.r.html.call(ctx, { text: m }) : m));
    s = esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/(^|[^*\w])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>");
    if (this.opt.breaks) s = s.replace(/\n/g, "<br>\n");
    return s.replace(/\u0001(\d+)\u0002/g, (_, i) => keep[+i]);
  }
  parse(src) {
    const lines = String(src).replace(/\r\n?/g, "\n").split("\n"), out = [];
    const cells = (r, tag) => `<tr>${r.trim().replace(/^\||\|$/g, "").split("|").map((c) => `<${tag}>${this.inline(c.trim())}</${tag}>`).join("")}</tr>`;
    for (let i = 0; i < lines.length;) {
      const l = lines[i];
      if (/^```/.test(l)) {
        const lang = l.slice(3).trim(), buf = [];
        for (i++; i < lines.length && !/^```/.test(lines[i]); i++) buf.push(lines[i]);
        i++;
        out.push(`<pre><code${lang ? ` class="language-${esc(lang)}"` : ""}>${esc(buf.join("\n"))}\n</code></pre>`);
      } else if (!l.trim()) i++;
      else if (/^#{1,6}\s/.test(l)) {
        const n = l.match(/^#+/)[0].length;
        out.push(`<h${n}>${this.inline(l.slice(n).trim())}</h${n}>`);
        i++;
      } else if (LIST.test(l)) {
        const tag = /^\s*\d/.test(l) ? "ol" : "ul", items = [];
        for (; i < lines.length && LIST.test(lines[i]); i++) items.push(`<li>${this.inline(lines[i].replace(LIST, ""))}</li>`);
        out.push(`<${tag}>\n${items.join("\n")}\n</${tag}>`);
      } else if (/^\|/.test(l) && /^\|[\s:|-]+\|?\s*$/.test(lines[i + 1] || "")) {
        const head = cells(l, "th"), body = [];
        for (i += 2; i < lines.length && /^\|/.test(lines[i]); i++) body.push(cells(lines[i], "td"));
        out.push(`<table>\n<thead>\n${head}\n</thead>\n<tbody>${body.join("\n")}</tbody>\n</table>`);
      } else if (/^>\s?/.test(l)) {
        const buf = [];
        for (; i < lines.length && /^>\s?/.test(lines[i]); i++) buf.push(lines[i].replace(/^>\s?/, ""));
        out.push(`<blockquote>\n${this.parse(buf.join("\n"))}\n</blockquote>`);
      } else {
        const buf = [];
        for (; i < lines.length && lines[i].trim() && !(buf.length && /^(```|#{1,6}\s|>|\|)/.test(lines[i])) && !(buf.length && LIST.test(lines[i])); i++) buf.push(lines[i]);
        out.push(`<p>${this.inline(buf.join("\n"))}</p>`);
      }
    }
    return out.join("\n") + "\n";
  }
}
