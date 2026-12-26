// A script or a style sheet that is asked for with the mark of its content (/js/refs.js?h=0123456789ab, written by
// tools/loading.py) stays in the browser for good: another content has another address. Without this, every opening of the site asks
// the server once for each file, only to hear that nothing changed.
//
// It runs behind the sign-in. With google-signin-team-gate: import it in functions/_middleware.js and put it into REWRITES.
// Without a gate:  return secure((await markedFile(context)) || (await context.next()));
const FILE = /^\/(js|css|vendor)\/.+\.(js|css)$/;
const MARK = /^[a-f0-9]{12}$/; // the first 12 digits of the SHA-256

export async function markedFile({ request, next }) {
  const url = new URL(request.url), mark = url.searchParams.get("h");
  if (request.method !== "GET" || mark === null || !FILE.test(url.pathname)) return null; // pages, data and the API are never kept
  const res = await next();
  if (res.status !== 200 || !MARK.test(mark)) return res;
  // The content is compared here: while a new version is being put up, a page may ask for a file of the other one. It is answered,
  // but never kept under the wrong mark.
  const sum = new Uint8Array(await crypto.subtle.digest("SHA-256", await res.clone().arrayBuffer()));
  if ([...sum.slice(0, 6)].map((b) => b.toString(16).padStart(2, "0")).join("") !== mark) return res;
  const kept = new Response(res.body, res);
  kept.headers.set("Cache-Control", "private, max-age=31536000, immutable"); // private: this browser alone, no cache on the way
  return kept;
}
