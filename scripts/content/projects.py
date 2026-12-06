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


LINK_SVG = ('<svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>'
            '<path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>')


def _sym(sym):
    """symbol = "link" draws the link-chain icon; anything else is shown as text."""
    return LINK_SVG if sym == "link" else esc(sym)


def nav(d):
    """Sub-nav: words on wide screens; symbols + tiny words on phones (never wraps)."""
    entries = [(f'{g["id"]}-h', g["title"], g.get("symbol", "·")) for g in d["groups"]]
    if "links" in d:
        l = d["links"]
        entries.append(("links-h", l["title"], l.get("symbol", "link")))
    c = d["cta"]
    entries.append(("contact-h", c.get("nav", c.get("label", "Contact")), c.get("symbol", "·")))
    items = "\n".join(
        f'  <li><a href="#{attr(a)}" aria-label="{attr(w)}"><span class="nav-sym" aria-hidden="true">{_sym(sym)}</span>'
        f'<span class="nav-word">{esc(w)}</span></a></li>' for a, w, sym in entries)
    return f'<nav class="proj-nav" aria-label="Project sections">\n<ul>\n{items}\n</ul>\n</nav>'


def links(d):
    l = d["links"]
    n = len(d["groups"]) + 1
    cards = []
    for it in l["items"]:
        ext = ' rel="noopener"' if it["href"].startswith("http") else ""
        cards.append(f'''<a class="games-bar card" href="{attr(it['href'])}"{ext}>
  <span class="label">{esc(it['title'])}</span>
  <span class="games-text">{esc(it['text'])}</span>
  <span class="games-go">{esc(it['link_label'])}</span>
</a>''')
    return (f'<section class="proj-group links-group" aria-labelledby="links-h">\n'
            f'  <h2 id="links-h" class="section-label label"><span class="idx">{n:02d} /</span>{esc(l["title"])}</h2>\n'
            + "\n".join("  " + c.replace("\n", "\n  ") for c in cards) + '\n</section>')


def contact_head(d):
    n = len(d["groups"]) + 2
    return f'<h2 id="contact-h" class="section-label label"><span class="idx">{n:02d} /</span>{esc(d["cta"].get("label", "Contact"))}</h2>'


def cta(d):
    c = d["cta"]
    lis = "\n".join(f"  <li>{rich(b)}</li>" for b in c["bullets"])
    return f'<h2 id="contact-title">{esc(c["heading"])}</h2>\n<ul class="ticks">\n{lis}\n</ul>'


def cta_direct(d):
    c = d["cta"]
    return (f'<p class="cta-direct">\n  <span class="label">{esc(c.get("direct_label", "Direct"))}</span>\n'
            f'  <a href="mailto:{attr(c["email"])}">{esc(c["email"])}</a>\n</p>')


def form(d):
    c = d["cta"]
    f = c["form"]
    opts = "\n".join(f"        <option>{esc(t)}</option>" for t in f["types"])
    subj = attr(c.get("subject", "Enquiry via site")).replace(" ", "%20")
    return f'''<form class="cta-form" action="mailto:{attr(c['email'])}?subject={subj}" method="post" enctype="text/plain" data-to="{attr(c['email'])}">
  <div class="field">
    <label class="label" for="f-name">{esc(f['name_label'])}</label>
    <input id="f-name" name="name" type="text" autocomplete="name" required>
  </div>
  <div class="field">
    <label class="label" for="f-email">{esc(f['email_label'])}</label>
    <input id="f-email" name="email" type="email" autocomplete="email" required>
  </div>
  <div class="field">
    <label class="label" for="f-type">{esc(f['type_label'])}</label>
    <select id="f-type" name="type">
{opts}
    </select>
  </div>
  <div class="field field-wide">
    <label class="label" for="f-msg">{esc(f['message_label'])}</label>
    <textarea id="f-msg" name="message" rows="5" required></textarea>
  </div>
  <div class="form-foot field-wide">
    <button type="submit">{esc(f['button'])}</button>
    <p class="form-note" aria-live="polite">{esc(f['note'])}</p>
  </div>
</form>'''


BLOCKS = {"projects.cta_direct": cta_direct, "projects.form": form, "projects.head": head, "projects.nav": nav, "projects.links": links, "projects.groups": groups, "projects.contact_head": contact_head, "projects.cta": cta}
