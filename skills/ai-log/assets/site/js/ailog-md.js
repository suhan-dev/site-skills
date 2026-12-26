// Markdown → HTML for the text of a conversation. People and AI tools wrote it elsewhere, so nothing in it may act on the
// page: HTML in it is shown as typed, a link stays only to an http(s) page or to another conversation (#ai/<member>/<id>),
// an image becomes its words, and a line break is a line break (a chat is written that way). Math ($…$ and $$…$$) goes
// through KaTeX when the site has it (/vendor/katex/, lecture-notes-reader/assets/fetch-vendor.sh), else it stays as typed.
//
// This is lecture-notes-reader's md.js with what the source site called its `safe` switch always on, kept in a file of its
// own so that the reader's links into the repository never apply to a conversation. marked 15.0.12 comes from /vendor/marked/,
// fetched by the same fetch-vendor.sh. The demo maps that path to a small stand-in (demo/marked-lite.js).
import { Marked } from "/vendor/marked/marked.esm.js";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

let katexP = null;
function ensureKatex() {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (window.katex) return Promise.resolve(window.katex);
  if (!katexP) {
    katexP = new Promise((res) => {
      const s = document.createElement("script");
      s.src = "/vendor/katex/katex.min.js";
      s.onload = () => res(window.katex);
      s.onerror = () => res(null);
      document.head.appendChild(s);
    });
  }
  return katexP;
}

// Markdown ends bold text only where a word ends, so "**폭(width)**은" would keep its stars: Korean puts the particle right
// after a bracket or a quote. Such pairs become marks here and <strong> after the parse. Other bold text is left to marked.
const boldKo = (text) => text.split("\n").map((line) => {
  const p = line.split("**");
  if (p.length < 3 || p.length % 2 === 0) return line;
  let out = p[0];
  for (let i = 1; i < p.length; i += 2) {
    const b = p[i];
    const fix = b && b === b.trim()
      && ((/[\p{P}\p{S}]$/u.test(b) && /^[가-힣]/.test(p[i + 1])) || (/^[\p{P}\p{S}]/u.test(b) && /[가-힣]$/.test(p[i - 1])));
    out += (fix ? "\ue000" + b + "\ue001" : "**" + b + "**") + p[i + 1];
  }
  return out;
}).join("\n");

// a link may go to a web page, or to another conversation on this site; anything else (javascript:, data:, a file) is words
export const SAFE_LINK = /^(https?:\/\/|#ai\/[\w.-]+\/[\w.-]+$)/i;

const md = new Marked({ gfm: true, breaks: true });
md.use({
  renderer: {
    html: ({ text }) => esc(text),
    image: ({ text }) => esc(text),
    link({ href, tokens }) {
      const words = this.parser.parseInline(tokens);
      return SAFE_LINK.test(href) ? `<a href="${esc(href)}"${/^https?:/i.test(href) ? ' target="_blank" rel="noopener"' : ""}>${words}</a>` : words;
    },
  },
});

/** Markdown of a conversation → HTML that is safe to put on the page. */
export async function renderSafe(src) {
  const math = [];
  // a $ inside code is not math
  const pieces = String(src || "").replace(/\ue000|\ue001/g, "").split(/(```[\s\S]*?```|`[^`\n]*`)/);
  for (let i = 0; i < pieces.length; i += 2) {
    pieces[i] = pieces[i]
      .replace(/\$\$([\s\S]+?)\$\$/g, (_, t) => {
        math.push([t, true]);
        return `\n\nMATHPH${math.length - 1}X\n\n`;
      })
      // inline: no space just inside the dollars, and not "$5 and $6" (a digit right after the closing $)
      .replace(/(^|[^\\$])\$([^\s$](?:[^$\n]*?[^\s$\\])?)\$(?!\d)/g, (_, pre, t) => {
        math.push([t, false]);
        return `${pre}MATHPH${math.length - 1}X`;
      });
    pieces[i] = boldKo(pieces[i]);
  }
  let html = md.parse(pieces.join("")).replace(/\ue000/g, "<strong>").replace(/\ue001/g, "</strong>");
  if (math.length) {
    const k = await ensureKatex();
    html = html.replace(/(<p>)?MATHPH(\d+)X(<\/p>)?/g, (all, p1, i, p2) => {
      if (!math[+i]) return all; // the same letters typed in the conversation itself
      const [t, display] = math[+i];
      let out;
      try {
        out = k ? k.renderToString(t, { displayMode: display, throwOnError: false }) : display ? `$$${esc(t)}$$` : `$${esc(t)}$`;
      } catch (e) {
        out = esc(t);
      }
      if (display) return out; // a display formula replaces its whole placeholder paragraph
      return (p1 || "") + out + (p2 || "");
    });
  }
  return html;
}
