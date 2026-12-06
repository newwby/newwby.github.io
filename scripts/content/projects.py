"""Projects page blocks (content/projects.toml)."""
from sync_content import attr, esc, rich


def head(d):
    return (f'<span class="label">{esc(d.get("label", "Projects"))}</span>\n'
            f'<h1>{esc(d.get("title", "Projects"))}</h1>\n'
            f'<p class="lede">{rich(d["lede"])}</p>')


def _link(l):
    ext = ' rel="noopener"' if l["href"].startswith("http") else ""
    return f'<li><a class="arrow-link" href="{attr(l["href"])}"{ext}>{esc(l["label"])}</a></li>'


def _slug(p):
    import re
    return p.get("id") or re.sub(r"[^a-z0-9]+", "-", p.get("preview", p["title"]).lower()).strip("-")


def _project(p):
    if p.get("image"):
        preview = f"""<div class="proj-preview">
    <img src="{attr(p['image'])}" width="600" height="420" loading="lazy" alt="{attr(p.get('image_alt', ''))}">
  </div>"""
    else:
        preview = f'<div class="proj-preview proj-type" aria-hidden="true"><span>{esc(p.get("preview", p["title"]))}</span></div>'
    bullets = "\n".join(f"      <li>{rich(b)}</li>" for b in p.get("bullets", []))
    links = p.get("links", [])
    if links:
        link_items = "\n".join("    " + _link(l) for l in links)
    else:
        nl = p.get("no_link", "")
        # A [TBC] marker renders as a placeholder; plain text renders as a muted note.
        link_items = f"    <li>{esc(nl)}</li>" if nl.startswith("[TBC") else f'    <li class="proj-nolink">{esc(nl)}</li>'
    return f"""<article class="proj card" id="{attr(_slug(p))}">
  {preview}
  <div class="proj-text">
    <p class="proj-meta label">{esc(p['meta'])}</p>
    <h3>{esc(p['title'])}</h3>
    <ul class="ticks">
{bullets}
    </ul>
  </div>
  <ul class="proj-links">
{link_items}
  </ul>
</article>"""


def groups(d):
    out = []
    for i, g in enumerate(d["groups"], 1):
        gid = attr(g["id"])
        cards = "\n\n".join(_project(p) for p in g["projects"])
        cards = "\n".join(("  " + l) if l.strip() else "" for l in cards.split("\n"))
        out.append(f"""<section class="proj-group" aria-labelledby="{gid}-h">
  <h2 id="{gid}-h" class="section-label label"><span class="idx">{i:02d} /</span>{esc(g['title'])}</h2>

{cards}
</section>""")
    return "\n\n".join(out)


def nav(d):
    """Sub-nav: words on wide screens, symbols on phones (never wraps)."""
    entries = [(f'{g["id"]}-h', g["title"], g.get("symbol", "·")) for g in d["groups"]]
    if "games" in d:
        g = d["games"]
        entries.append(("games", g["title"], g.get("symbol", "·")))
    c = d["cta"]
    entries.append(("contact-h", c.get("nav", c["label"] if "label" in c else "Contact"), c.get("symbol", "·")))
    items = "\n".join(
        f'  <li><a href="#{attr(a)}" aria-label="{attr(w)}"><span class="nav-sym" aria-hidden="true">{esc(sym)}</span>'
        f'<span class="nav-word">{esc(w)}</span></a></li>' for a, w, sym in entries)
    return f'<nav class="proj-nav" aria-label="Project sections">\n<ul>\n{items}\n</ul>\n</nav>'


def games(d):
    g = d["games"]
    ext = ' rel="noopener"' if g["href"].startswith("http") else ""
    return (f'<a class="games-bar card" id="games" href="{attr(g["href"])}"{ext}>\n'
            f'  <span class="label">{esc(g["title"])}</span>\n'
            f'  <span class="games-text">{esc(g["text"])}</span>\n'
            f'  <span class="games-go">{esc(g["link_label"])}</span>\n</a>')


def cta(d):
    c = d["cta"]
    lis = "\n".join(f"  <li>{rich(b)}</li>" for b in c["bullets"])
    return f'<span class="label">{esc(c.get("label", "Contact"))}</span>\n<h2 id="contact-h">{esc(c["heading"])}</h2>\n<ul class="ticks">\n{lis}\n</ul>'


BLOCKS = {"projects.head": head, "projects.nav": nav, "projects.games": games, "projects.groups": groups, "projects.cta": cta}
