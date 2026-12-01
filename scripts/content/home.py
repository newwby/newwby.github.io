"""Home page blocks (content/home.toml)."""
from sync_content import attr, esc


def name(d):
    return esc(d["name"])


def cards(d):
    items = d["cards"]
    total = len(items)
    out = []
    for i, c in enumerate(items, 1):
        out.append(f"""<li class="deck-item">
  <a class="deck-card card" href="{attr(c['href'])}" draggable="false">
    <span class="deck-meta" aria-hidden="true"><span>{i:02d} / {total:02d}</span><span>{esc(c['href'])}</span></span>
    <h2 class="deck-title">{esc(c['title'])}</h2>
  </a>
  <div class="deck-info">
    <p class="deck-tag">{esc(c['tagline'])}</p>
    <p class="deck-detail">{esc(c['detail'])}</p>
  </div>
</li>""")
    return "\n".join(out)


BLOCKS = {"home.name": name, "home.cards": cards}
