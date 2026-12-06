"""Home page blocks (content/home.toml)."""
import pathlib
import re
import tomllib
from urllib.parse import urlparse

from sync_content import attr, esc

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent


def shown(href):
    """Card path label: site paths as-is, external links as 'games ↗'-style short host."""
    host = urlparse(href).netloc
    return f"{host.split('.')[0]} ↗" if host else href


def name(d):
    return esc(d["name"])


def _toml(name):
    with open(ROOT / "content" / f"{name}.toml", "rb") as f:
        return tomllib.load(f)


# ---------- Card artwork: miniature previews of the page behind each card (aria-hidden, decorative) ----------
def art_projects(c):
    """Rotating preview of every project card (index.js rotates the slides; no JS shows the first)."""
    slides = []
    for g in _toml("projects")["groups"]:
        for p in g["projects"]:
            if p.get("image"):
                shot = f'<img src="{attr(p["image"])}" alt="" loading="lazy" width="600" height="420">'
            else:
                shot = f'<span class="art-type">{esc(p.get("preview", p["title"]))}</span>'
            slides.append(f'<span class="art-slide"><span class="art-shot">{shot}</span>'
                          f'<span class="art-cap">{esc(p["meta"])}</span></span>')
    slides[0] = slides[0].replace('class="art-slide"', 'class="art-slide is-on"', 1)
    return '<span class="deck-art art-projects" aria-hidden="true">' + "".join(slides) + "</span>"


def art_about(c):
    """The About page's side column: 01 Experience, 02 Skills ..."""
    items = "".join(
        f'<li{" class=\'on\'" if i == 1 else ""}><span class="art-idx">{i:02d}</span>{esc(n["label"])}</li>'
        for i, n in enumerate(_toml("about")["nav"], 1))
    return f'<span class="deck-art art-about" aria-hidden="true"><ol>{items}</ol></span>'


def art_games(c):
    """Grid of game tiles (titles from `tiles` in home.toml)."""
    tiles = "".join(f'<span class="art-game"><span class="art-play"></span>{esc(t)}</span>' for t in c.get("tiles", []))
    return f'<span class="deck-art art-games" aria-hidden="true">{tiles}</span>'


BLOG_SVG = ('<svg viewBox="0 0 200 130" preserveAspectRatio="xMidYMin slice">'
            '<rect class="a" x="8" y="8" width="52" height="5" rx="2"/><rect class="b" x="140" y="8" width="14" height="5" rx="2"/><rect class="b" x="160" y="8" width="14" height="5" rx="2"/><rect class="b" x="180" y="8" width="12" height="5" rx="2"/>'
            '<rect class="c" x="8" y="22" width="184" height="46" rx="4"/><path class="d" d="M8 60l34-22 26 16 30-24 40 28 22-10 24 12v8H8z"/><circle class="d" cx="160" cy="36" r="6"/>'
            '<rect class="a" x="8" y="78" width="120" height="7" rx="2"/>'
            '<rect class="b" x="8" y="92" width="184" height="4" rx="2"/><rect class="b" x="8" y="101" width="170" height="4" rx="2"/><rect class="b" x="8" y="110" width="150" height="4" rx="2"/>'
            '<rect class="c" x="8" y="122" width="36" height="24" rx="3"/><rect class="a" x="52" y="124" width="80" height="5" rx="2"/><rect class="b" x="52" y="134" width="120" height="4" rx="2"/></svg>')


def art_blog(c):
    """A placeholder blog post (hero image, headline, text lines) until there are real posts."""
    return f'<span class="deck-art art-blog" aria-hidden="true">{BLOG_SVG}</span>'


ART = {"projects": art_projects, "about": art_about, "games": art_games, "blog": art_blog}


def cards(d):
    items = d["cards"]
    total = len(items)
    out = []
    for i, c in enumerate(items, 1):
        img = c.get("image", "")
        style = f' style="--card-img: url(\'{attr(img)}\')"' if img else ""
        art = ART[c["art"]](c) if c.get("art") in ART else ""
        cls = (" has-img" if img else "") + (" has-art" if art else "")
        out.append(f"""<li class="deck-item">
  <a class="deck-card card{cls}" href="{attr(c['href'])}" draggable="false"{style}>
    {art}
    <span class="deck-meta" aria-hidden="true"><span>{i:02d} / {total:02d}</span><span>{esc(shown(c['href']))}</span></span>
    <h2 class="deck-title">{esc(c['title'])}</h2>
  </a>
  <div class="deck-info">
    <p class="deck-tag">{esc(c['tagline'])}</p>
    <p class="deck-detail">{esc(c['detail'])}</p>
  </div>
</li>""")
    return "\n".join(out)


BLOCKS = {"home.name": name, "home.cards": cards}
