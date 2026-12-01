"""Projects page blocks (content/projects.toml)."""
from sync_content import attr, esc, rich


def lede(d):
    return f'<p class="lede">{rich(d["lede"])}</p>'


def _link(l):
    ext = ' rel="noopener"' if l["href"].startswith("http") else ""
    return f'<li><a class="arrow-link" href="{attr(l["href"])}"{ext}>{esc(l["label"])}</a></li>'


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
    return f"""<article class="proj card">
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


def cta(d):
    c = d["cta"]
    lis = "\n".join(f"  <li>{rich(b)}</li>" for b in c["bullets"])
    return f'<h2 id="contact-h">{esc(c["heading"])}</h2>\n<ul class="ticks">\n{lis}\n</ul>'


BLOCKS = {"projects.lede": lede, "projects.groups": groups, "projects.cta": cta}
