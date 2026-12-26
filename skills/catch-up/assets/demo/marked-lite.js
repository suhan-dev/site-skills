// Demo only: the few pieces of Markdown that the made-up texts use, under the name and shape md.js expects from marked, so
// that this page runs from any static server with nothing downloaded. A real site uses marked itself (vendor/marked, fetched by
// lecture-notes-reader/assets/fetch-vendor.sh); the import map in index.html is the only place that says otherwise.
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export class Marked {
  use({ walkTokens }) { this.walk = walkTokens; }
  inline(s) {
    return esc(s)
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/(!?)\[([^\]]*)\]\(([^)\s]+)\)/g, (_, img, text, href) => {
        const tok = { type: img ? "image" : "link", href };
        if (this.walk) this.walk(tok);
        const to = encodeURI(tok.href).replace(/%25/g, "%").replace(/"/g, "%22");
        return img ? `<img src="${to}" alt="${text}">` : `<a href="${to}">${text}</a>`;
      })
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>");
  }
  parse(src) {
    return src.replace(/\s*<!--.*?-->/g, "").trim().split(/\n{2,}/).map((b) => {
      const h = b.match(/^(#{1,6})\s+(.*)$/), rows = b.split("\n");
      if (h) return `<h${h[1].length}>${this.inline(h[2])}</h${h[1].length}>`;
      if (/^[-*]\s/.test(b)) return `<ul>${b.split(/\n(?=[-*]\s)/).map((li) => `<li>${this.inline(li.replace(/^[-*]\s+/, ""))}</li>`).join("\n")}</ul>`;
      if (/^\|/.test(b) && /^\|[\s:|-]+$/.test(rows[1] || "")) {
        const cells = (r, tag) => `<tr>${r.replace(/^\||\|\s*$/g, "").split("|").map((c) => `<${tag}>${this.inline(c.trim())}</${tag}>`).join("")}</tr>`;
        return `<table><thead>${cells(rows[0], "th")}</thead><tbody>${rows.slice(2).map((r) => cells(r, "td")).join("")}</tbody></table>`;
      }
      return `<p>${this.inline(b)}</p>`;
    }).join("\n");
  }
}
