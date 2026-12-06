"""Home page blocks (content/home.toml)."""
from urllib.parse import urlparse

from sync_content import attr, esc


def shown(href):
    """Card path label: site paths as-is, external links as their host + arrow."""
    host = urlparse(href).netloc
    return f"{host} \u2197" if host else href


def name(d):
    return esc(d["name"])


def cards(d):
    items = d["cards"]
    total = len(items)
    out = []
    for i, c in enumerate(items, 1):
        img = c.get("image", "")
        style = f' style="--card-img: url(\'{attr(img)}\')"' if img else ""
        cls = " has-img" if img else ""
        out.append(f"""<li class="deck-item">
  <a class="deck-card card{cls}" href="{attr(c['href'])}" draggable="false"{style}>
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
