#!/usr/bin/env python3
"""The last steps of build.py for a site that opens fast, and a look at what an opening costs.

In build.py, after everything is in dist/:

    from tools.loading import in_page, mark_files
    in_page(DIST, "team", team)      # what every page needs stands in the page: nothing waits for a file
    in_page(DIST, "build", built)
    mark_files(DIST)                 # last: every script and style sheet gets the mark of its content

    python3 tools/loading.py dist          # what stands before the first screen, and how long it takes on three lines
    python3 tools/loading.py dist --list   # the modulepreload lines for index.html

Standard library only, like build.py.
"""
import gzip
import hashlib
import json
import pathlib
import re
import sys

MAP = re.compile(r'<script type="importmap">(.*?)</script>', re.S)
IMPORT = re.compile(r"""^\s*(?:import\s*|(?:import|export)\b[^;"']*?[\s}]from\s*)["']([./][^"']+)["']""", re.M)  # static imports; import("…") comes later
# round trip in seconds, bytes in a second
LINES = {"slow phone (150 ms, 1.6 Mbit/s)": (0.150, 200e3), "phone (60 ms, 10 Mbit/s)": (0.060, 1.25e6), "computer (20 ms, 50 Mbit/s)": (0.020, 6.25e6)}


def in_page(dist, name, obj):
    """Data that index.html carries itself, in <script type="application/json" id="name">null</script>."""
    f = pathlib.Path(dist) / "index.html"
    html, place = f.read_text("utf-8"), f'<script type="application/json" id="{name}">null</script>'
    if html.count(place) != 1:
        sys.exit(f"index.html has no place for {name}")
    text = json.dumps(obj, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")  # so that no text can end the script
    f.write_text(html.replace(place, place.replace("null", text)), "utf-8")


def mark_files(dist):
    """Scripts and style sheets are asked for with a mark of what is in them (/js/util.js?h=0123456789ab), so a browser keeps them for
    good and a deploy costs only what it changed (lib/marked.js). The pages themselves are asked for at every opening. An import map
    gives every module its marked address, also the ones that other modules import; a browser without import maps asks as before."""
    dist = pathlib.Path(dist)
    pages = {f: f.read_text("utf-8") for f in dist.glob("*.html")}
    maps = {f: (json.loads(m[1])["imports"] if (m := MAP.search(html)) else {}) for f, html in pages.items()}
    # a folder that is reached through a prefix ("three/addons/") has one address for each file already: two would load it twice
    prefixes = [v for names in maps.values() for k, v in names.items() if k.endswith("/")]
    marks = {}
    for f in sorted(p for d in ("js", "css", "vendor") for p in (dist / d).rglob("*") if p.suffix in (".js", ".css")):
        path = "/" + f.relative_to(dist).as_posix()
        if not any(path.startswith(p) for p in prefixes):
            marks[path] = f"{path}?h={hashlib.sha256(f.read_bytes()).hexdigest()[:12]}"
    for f, html in pages.items():
        if "<script" not in html:
            continue
        names = {k: marks.get(v, v) for k, v in maps[f].items()}
        names.update({k: v for k, v in marks.items() if k.endswith(".js")})
        text = '<script type="importmap">' + json.dumps({"imports": names}, separators=(",", ":")) + "</script>"
        html = MAP.sub(lambda m: text, html, count=1) if maps[f] else re.sub(r"(?=<(?:link rel=\"(?:stylesheet|modulepreload)|script type=\"module\"))", lambda m: text + "\n", html, count=1)
        html = re.sub(r'(<link rel="(?:stylesheet|modulepreload)" href="|<script (?:type="module" )?src=")(/[^"?]+)"', lambda m: f'{m[1]}{marks.get(m[2], m[2])}"', html)
        f.write_text(html, "utf-8")


# ---------- the look ----------
def first_screen(dist):
    """What stands before the first screen of dist/index.html: its styles, and the scripts in the rounds in which they are found."""
    dist = pathlib.Path(dist)
    html = re.sub(r"<!--.*?-->", "", (dist / "index.html").read_text("utf-8"), flags=re.S)
    links = [dict(re.findall(r'([\w-]+)="([^"]*)"', tag)) for tag in re.findall(r"<link\b[^>]*>", html)]
    sheets = [x["href"].split("?")[0] for x in links if x.get("rel") == "stylesheet" and x.get("media", "all") not in ("not all", "print")]
    late = [x["href"].split("?")[0] for x in links if x.get("rel") == "stylesheet" and x.get("media") == "not all"]
    ahead = [x["href"].split("?")[0] for x in links if x.get("rel") == "modulepreload"]
    plain = [s.split("?")[0] for s in re.findall(r'<script src="(/[^"]+)"', html)]
    entry = [s.split("?")[0] for s in re.findall(r'<script type="module" src="(/[^"]+)"', html)]

    def walk(now):  # the files in the rounds in which a browser finds them: these, then what they import, then what those import …
        rounds, seen = [], []
        while now:
            rounds.append(now)
            seen += now
            found = []
            for p in now:
                f = dist / p.lstrip("/")
                for ref in IMPORT.findall(f.read_text("utf-8")) if f.exists() else []:
                    q = ref if ref.startswith("/") else "/" + (f.parent / ref).resolve().relative_to(dist.resolve()).as_posix()
                    if q not in seen and q not in found:
                        found.append(q)
            now = found
        return rounds, seen

    modules = walk(entry)[1]
    rounds, seen = walk(list(dict.fromkeys(ahead + entry)))
    rounds[0] = plain + [p for p in rounds[0] if p not in plain]
    return {"sheets": [s for s in sheets if s.startswith("/")], "elsewhere": [s for s in sheets if not s.startswith("/")], "late": late, "ahead": ahead, "entry": entry, "modules": modules, "rounds": rounds, "scripts": list(dict.fromkeys(plain + seen))}


def packed(dist, paths):
    files = [pathlib.Path(dist) / p.lstrip("/") for p in paths]
    return sum(len(gzip.compress(f.read_bytes(), 6)) for f in files if f.exists())


def show(dist):
    a = first_screen(dist)
    everything = ["/" + p.relative_to(dist).as_posix() for p in (pathlib.Path(dist) / "js").glob("*.js")]
    page = len(gzip.compress((pathlib.Path(dist) / "index.html").read_bytes(), 6))
    css, js = packed(dist, a["sheets"]), packed(dist, a["scripts"])
    print("Before the first screen (packed sizes, counted from the files)")
    print(f"  the page          {page / 1e3:6.0f} KB")
    print(f"  styles            {css / 1e3:6.0f} KB in {len(a['sheets'])} files" + (f", and {len(a['elsewhere'])} from another server" if a["elsewhere"] else "") + (f"; {len(a['late'])} more wait for their tab" if a["late"] else ""))
    print(f"  scripts           {js / 1e3:6.0f} KB in {len(a['scripts'])} files, found in {len(a['rounds'])} round{'s' * (len(a['rounds']) != 1)}; the whole site has {packed(dist, everything) / 1e3:.0f} KB in {len(everything)}")
    print("Until the code of the first screen is there, on a first visit (an estimate: two round trips for the connection, one for the page,\none for each round, and the bytes; a browser adds its own time)")
    for name, (trip, rate) in LINES.items():
        print(f"  {name:34} {trip * (3 + len(a['rounds'])) + (page + css + js) / rate:5.2f} s")


if __name__ == "__main__":
    if len(sys.argv) < 2 or not (pathlib.Path(sys.argv[1]) / "index.html").exists():
        sys.exit("usage: python3 tools/loading.py dist [--list]")
    if "--list" in sys.argv:
        for path in first_screen(sys.argv[1])["modules"]:
            print(f'<link rel="modulepreload" href="{path}">')
    else:
        show(sys.argv[1])
