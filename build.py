import html
import os
import re
import shutil
import sys
import tomllib
from pathlib import Path

ROOT = Path(__file__).parent
CONTENT = ROOT / "content"
OUT = ROOT / "_site"
AREAS = ["neural", "realtime", "systems", "appearance"]

SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
ICONS = {
    "paper": '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
    "supplementary": '<path d="M20 7h-3a2 2 0 0 1-2-2V2"/><path d="M9 18a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h7l4 4v10a2 2 0 0 1-2 2Z"/><path d="M3 7.6v12.8A1.6 1.6 0 0 0 4.6 22h9.8"/>',
    "slides": '<path d="M2 3h20"/><path d="M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3"/><path d="m7 21 5-5 5 5"/>',
    "code": '<path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"/>',
    "bibtex": '<path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z"/><path d="M15 21c3 0 7-1 7-8V5c0-1.25-.757-2.017-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2h.75c0 2.25.25 4-2.75 4v3c0 1 0 1 1 1z"/>',
    "games": '<path d="M6 11h4M8 9v4M15 12h.01M18 10h.01"/><path d="M17.3 5H6.7a4 4 0 0 0-4 3.6L2 15a3 3 0 0 0 5.2 2.1L9 15h6l1.8 2.1A3 3 0 0 0 22 15l-.7-6.4A4 4 0 0 0 17.3 5z"/>',
    "play": '<polygon points="6 3 20 12 6 21 6 3"/>',
}


def icon(name):
    return SVG + ICONS[name] + "</svg>"


def load(path):
    with open(path, "rb") as f:
        return tomllib.load(f)


def attr(s):
    return html.escape(str(s), quote=True)


def inline(s):
    def link(m):
        text, target = m.group(1), m.group(2)
        if target.startswith("area:"):
            return f'<span class="area" data-axis="{AREAS.index(target[5:])}">{text}</span>'
        return f'<a href="{target}">{text}</a>'

    return re.sub(r"\[([^\]]+)\]\(([^)\s]+)\)", link, html.escape(s.strip(), quote=False))


def paragraphs(s):
    return "\n".join(f"<p>{inline(p)}</p>" for p in re.split(r"\n\s*\n", s.strip()))


def where(s):
    return '<span class="where">' + ' <span class="sep">/</span> '.join(map(inline, s.split(" / "))) + "</span>"


def logo(refs, key, alt=None):
    entry = refs["logos"][key]
    alt = attr(alt or entry["name"])
    return f'<img class="venue" src="assets/logos/{entry["file"]}" alt="{alt}" title="{alt}">'


def dated(items):
    last = None
    for item in items:
        first = item["year"] != last
        last = item["year"]
        yield item, f' data-year="{item["year"]}"' if first else ""


def thumb(file):
    return f'<img src="assets/thumbs/{file}" alt="" width="240" height="150" loading="lazy">'


def awards(home, refs):
    return "\n".join(
        f'<li{year}><div>{inline(a["title"])}{where(a["where"])}</div>{logo(refs, a["logo"])}</li>'
        for a, year in dated(home["awards"])
    )


def experience(home, refs):
    # Newest first, so each year's marker closes its group like a tick on a ruler.
    rows, last = [], None
    for e in home["experience"]:
        if last is not None and e["year"] != last:
            rows.append(f'<li class="year" data-year="{last}"></li>')
        last = e["year"]
        rows.append(
            f'<li data-season="{attr(e["season"])}"><div><span class="role">{inline(e["role"])}</span> '
            f'<span class="team">{inline(e["team"])}</span>{where(e["where"])}</div>{logo(refs, e["logo"])}</li>'
        )
    if last is not None:
        rows.append(f'<li class="year" data-year="{last}"></li>')
    return "\n".join(rows)


def href(slug, paper):
    return paper.get("link") or f"{slug}/"


def authors_short(paper, me):
    return ", ".join(f"<b>{html.escape(a)}</b>" if a == me else f"<span>{html.escape(a)}</span>" for a in paper["authors"])


def authors_linked(paper, me, refs):
    def one(a):
        if a == me:
            return f"<b>{html.escape(a)}</b>"
        url = refs["people"].get(a)
        return f'<a href="{url}">{html.escape(a)}</a>' if url else html.escape(a)

    return ", ".join(map(one, paper["authors"]))


def research(home, papers, refs):
    rows = []
    for p, year in dated([papers[s] | {"slug": s} for s in home["research"]]):
        slug = p["slug"]
        weights = " ".join(f'{p["areas"].get(a, 0):g}' for a in AREAS)
        rows.append(
            f'<li{year} data-w="{weights}"><a class="title" href="{href(slug, p)}">{inline(p["title"])}</a>{thumb(p["thumb"])}'
            f'<div><p class="authors">{authors_short(p, home["name"])}</p>{where(p["venue"])}<p class="desc">{inline(p["summary"])}</p></div>'
            f'{logo(refs, p["logo"], p["venue"])}</li>'
        )
    return "\n".join(rows)


def other_work(home, refs):
    return "\n".join(
        f'<li{year}><a class="title" href="{o["link"]}">{inline(o["title"])}</a>{thumb(o["thumb"])}'
        f'<div>{where(o["where"])}<p class="desc">{inline(o["summary"])}</p></div>{logo(refs, o["logo"])}</li>'
        for o, year in dated(home["other_work"])
    )


def rows(items, aspect, per_row=2.8):
    ars = [aspect(x) for x in items]
    k = max(1, round(sum(ars) / per_row))
    target = sum(ars) / k
    best = {0: (0.0, [])}
    for j in range(k):
        best = {
            e: min((best[b][0] + (sum(ars[b:e]) - target) ** 2, best[b][1] + [e]) for b in best if b < e)
            for e in range(j + 1, len(ars) + 1)
        }
    cuts = [0] + best[len(ars)][1]
    return [items[x:y] for x, y in zip(cuts, cuts[1:])]


def photos(media):
    def img(p):
        return (
            f'<img src="assets/gallery/{p["file"]}" alt="{attr(p["caption"])}" title="{attr(p["caption"])}" '
            f'width="{p["width"]}" height="{p["height"]}" style="--w: {p["width"]}; --h: {p["height"]}" loading="lazy">'
        )

    return "\n".join(
        "<div>" + "".join(map(img, row)) + "</div>" for row in rows(media["photos"], lambda p: p["width"] / p["height"])
    )


def game_stats(g):
    if "achievements" in g:
        return f'{g["hours"]}h, {g["unlocked"]}/{g["achievements"]} achievements'
    return f'{g["hours"]}h'


def games(media):
    def completion(g):
        return g["unlocked"] / g["achievements"] if "achievements" in g else -1

    def one(g):
        p = completion(g)
        style = f' style="--p: {p:.0%}"' if p >= 0 else ""
        done = " done" if p == 1 else ""
        return (
            f'<span class="game{done}"{style} title="{attr(g["name"])} ({game_stats(g)})"><img src="https://cdn.cloudflare.steamstatic.com/steam/apps/{g["steam"]}/library_600x900.jpg" '
            f'alt="{attr(g["name"])}" loading="lazy"></span>'
        )

    return "\n".join(one(g) for g in sorted(media["games"], key=completion, reverse=True))


def fill(template, slots):
    def sub(m):
        return str(slots[m.group(1)])

    return re.sub(r"\{\{(\w+)\}\}", sub, template)


def paper_page(slug, p, home, refs):
    files = ROOT / "assets" / "papers" / slug
    base = f"../assets/papers/{slug}"
    tabs = [
        (f"{base}/{f}.pdf", key, label)
        for f, key, label in [("main", "paper", "Paper"), ("supplementary", "supplementary", "Supplementary"), ("slides", "slides", "Slides")]
        if (files / f"{f}.pdf").exists()
    ]
    if "code" in p:
        tabs.append((p["code"], "code", "Code"))
    items = [f'<li><a href="{url}">{icon(key)}<span>{label}</span></a></li>' for url, key, label in tabs]
    items.append(f'<li><button type="button" data-copy="bibtex">{icon("bibtex")}<span>BibTeX</span></button></li>')
    teaser = f'<div class="card media">\n<img class="teaser" src="{base}/teaser.png" alt="Teaser">\n</div>\n' if (files / "teaser.png").exists() else ""
    video = (
        f'<section class="card media">\n<h2>{icon("play")}Fast Forward</h2>\n'
        f'<video controls src="{base}/ffwd.mp4" poster="{base}/ffwd.jpg" width="1920" height="1080" autoplay muted loop playsinline></video>\n</section>\n'
        if (files / "ffwd.mp4").exists()
        else ""
    )
    return fill(
        (ROOT / "templates" / "paper.html").read_text(),
        {
            "title": html.escape(p["title"]),
            "logo": refs["logos"][p["logo"]]["file"],
            "venue": html.escape(p["venue"]),
            "authors": authors_linked(p, home["name"], refs),
            "tabs": "\n".join(items),
            "teaser": teaser,
            "abstract": paragraphs(p["abstract"]),
            "video": video,
            "bibtex": attr(p["bibtex"].strip()),
        },
    )


def link_or_copy(src, dst):
    try:
        os.link(src, dst)
    except OSError:
        shutil.copy2(src, dst)


RELOAD = "<script>let v;setInterval(async()=>{const t=await(await fetch('/__build')).text();if(v&&t!==v)location.reload();v=t},400)</script>"


def build(dev=False):
    home = load(CONTENT / "home.toml")
    refs = load(CONTENT / "refs.toml")
    media = load(CONTENT / "media.toml")
    papers = {f.stem: load(f) for f in (CONTENT / "papers").glob("*.toml")}

    shutil.rmtree(OUT, ignore_errors=True)
    shutil.copytree(ROOT / "assets", OUT / "assets", copy_function=link_or_copy)
    for f in [*ROOT.glob("*.css"), *ROOT.glob("*.js")]:
        link_or_copy(f, OUT / f.name)

    bio = [f"<p>{inline(p)}</p>" for p in home["bio"]]
    (OUT / "index.html").write_text(
        fill(
            (ROOT / "templates" / "home.html").read_text(),
            {
                "name": html.escape(home["name"]),
                "photo": home["photo"],
                "email": home["email"],
                "github": home["github"],
                "linkedin": home["linkedin"],
                "bio": "\n".join(bio),
                "awards": awards(home, refs),
                "experience": experience(home, refs),
                "research": research(home, papers, refs),
                "other_work": other_work(home, refs),
                "photos": photos(media),
                "games": games(media),
                "games_icon": icon("games"),
            },
        )
    )

    for slug, p in papers.items():
        if "abstract" in p:
            (OUT / slug).mkdir()
            (OUT / slug / "index.html").write_text(paper_page(slug, p, home, refs))

    if dev:
        for page in OUT.glob("**/index.html"):
            page.write_text(page.read_text().replace("</body>", RELOAD + "</body>"))


def sources():
    files = [*ROOT.glob("*.css"), *ROOT.glob("*.js")]
    for d in ["content", "templates", "assets"]:
        files += (ROOT / d).rglob("*")
    return {f: f.stat().st_mtime_ns for f in files if f.is_file()}


def serve(port=8000):
    import functools
    import threading
    import time
    from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

    state = {"build": 0}

    class Handler(SimpleHTTPRequestHandler):
        def do_GET(self):
            if self.path == "/__build":
                body = str(state["build"]).encode()
                self.send_response(200)
                self.send_header("Content-Type", "text/plain")
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                self.wfile.write(body)
                return
            super().do_GET()

        def end_headers(self):
            self.send_header("Cache-Control", "no-store")
            super().end_headers()

        def log_message(self, *args):
            pass

    def rebuild():
        try:
            build(dev=True)
            state["build"] += 1
            print(f"built {time.strftime('%H:%M:%S')}", flush=True)
        except Exception as e:
            print(f"build failed: {e}", flush=True)

    rebuild()
    server = ThreadingHTTPServer(("127.0.0.1", port), functools.partial(Handler, directory=str(OUT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    print(f"http://127.0.0.1:{port}/", flush=True)
    seen, me = sources(), Path(__file__).stat().st_mtime_ns
    while True:
        time.sleep(0.3)
        if Path(__file__).stat().st_mtime_ns != me:
            server.server_close()
            os.execv(sys.executable, [sys.executable, __file__, "serve"])
        now = sources()
        if now != seen:
            seen = now
            rebuild()


if __name__ == "__main__":
    if sys.argv[1:] == ["serve"]:
        serve()
    else:
        build()
