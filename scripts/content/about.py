"""About page blocks (content/about.toml)."""
from sync_content import attr, esc


def nav(d):
    items = "\n".join(
        f'  <li><a href="#{attr(n["id"])}" aria-label="{attr(n["label"])}"><span class="idx">{i:02d}</span>'
        f'<span class="nav-word">{esc(n["label"])}</span><span class="nav-sym" aria-hidden="true">{esc(n["symbol"])}</span></a></li>'
        for i, n in enumerate(d["nav"], 1))
    return f'<ol>\n{items}\n</ol>'


def my_work(d):
    cards = []
    for c in d["my_work"]:
        ext = c["href"].startswith("http")
        go = c["href"].split("//")[-1].rstrip("/") if ext else c["href"]
        cards.append(f'''<a class="more-card card" href="{attr(c['href'])}"{' rel="noopener"' if ext else ''}>
  <span class="more-title">{esc(c['title'])}</span>
  <span class="more-sub">{esc(c['sub'])}</span>
  <span class="arrow-link more-go">{esc(go)}</span>
</a>''')
    n = len(d["nav"])
    return (f'<h2 id="my-work-h" class="section-label label"><span class="idx">{n:02d} /</span>{esc(d["my_work_title"])}</h2>\n'
            f'<div class="more-grid">\n' + "\n".join(cards) + '\n</div>')


def role(d):
    org = d.get("role_org", "")
    org_html = f'<span class="about-role-org">{esc(org)}</span>' if org else ""
    return f'<p class="about-role">{esc(d["role"])}{org_html}</p>'


def cv(d):
    label = esc(d.get("cv_label", "Full CV"))
    card = f'\n<a class="arrow-link" href="{attr(d.get("contact_card_href", "/connect/"))}">{esc(d.get("contact_card_label", "Contact card"))}</a>'
    if d.get("cv_url"):
        return f'<a class="arrow-link about-cv" href="{attr(d["cv_url"])}">{label}</a>' + card
    return f'<span class="about-cv">{label} <span class="tbc">[TBC: CV file]</span></span>' + card


def side_head(d):
    return f'<span class="label">{esc(d.get("eyebrow", "About"))}</span>\n<h1 class="about-name">{esc(d["name"])}</h1>'


def _nav_label(d, id_):
    for i, n in enumerate(d["nav"], 1):
        if n["id"] == id_:
            return i, n["label"]
    raise KeyError(id_)


def _section_head(id_):
    def fn(d):
        i, label = _nav_label(d, id_)
        return f'<h2 id="{id_}-h" class="section-label label"><span class="idx">{i:02d} /</span>{esc(label)}</h2>'
    return fn


def skills_team_head(d):
    return f'<h3 class="skills-group">{esc(d.get("skills_team_title", "Team & working"))}</h3>'


def skills_tech_head(d):
    return f'<h3 class="skills-group">{esc(d.get("skills_tech_title", "Technical"))}</h3>'


def _when(text):
    # Each word unbreakable so "2026-07" never splits at its hyphen; lines break at spaces only.
    return " ".join(f'<span class="nw">{esc(w)}</span>' for w in str(text).split())


def experience(d):
    out = []
    for x in d["experience"]:
        lis = "\n".join(f"      <li>{esc(b)}</li>" for b in x.get("bullets", []))
        out.append(f"""<article class="xp">
  <p class="xp-when label">{_when(x['when'])}</p>
  <div class="xp-body">
    <h3>{esc(x['title'])}</h3>
    <p class="xp-org">{esc(x['org'])}</p>
    <ul class="ticks">
{lis}
    </ul>
  </div>
</article>""")
    return "\n\n".join(out)


def team_skills(d):
    items = "\n".join(f"""  <div class="skill">
    <dt>{esc(s['name'])}</dt>
    <dd>{esc(s['evidence'])}</dd>
  </div>""" for s in d["team_skills"])
    return f'<dl class="skills">\n{items}\n</dl>'


def tech_skills(d):
    items = "\n".join(f"""  <div class="skill">
    <dt>{esc(s['name'])} <span class="tier label">{esc(s['tier'])}</span></dt>
    <dd>{esc(s['evidence'])}</dd>
  </div>""" for s in d["tech_skills"])
    return f'<dl class="skills">\n{items}\n</dl>'


def _cols(label, items):
    lis = "\n".join(f"    <li>{esc(i)}</li>" for i in items)
    return f'<div class="skill-cols">\n  <p class="label">{label}</p>\n  <ul class="ticks">\n{lis}\n  </ul>\n</div>'


def other_skills(d):
    return _cols(d.get("other_skills_title", "Other"), d["other_skills"])


def writing(d):
    w = d["writing"]
    items = w if isinstance(w, list) else [p.strip() for p in w.split(" · ")]
    return _cols(d.get("writing_title", "Writing"), items)


def traits(d):
    lis = "\n".join(f"  <li>{esc(t)}</li>" for t in d["traits"])
    return f'<ul class="ticks traits">\n{lis}\n</ul>'


BLOCKS = {
    "about.side_head": side_head,
    "about.h_experience": _section_head("experience"),
    "about.h_skills": _section_head("skills"),
    "about.h_traits": _section_head("traits"),
    "about.skills_team_head": skills_team_head,
    "about.skills_tech_head": skills_tech_head,
    "about.nav": nav,
    "about.my_work": my_work,
    "about.role": role,
    "about.cv": cv,
    "about.experience": experience,
    "about.team_skills": team_skills,
    "about.tech_skills": tech_skills,
    "about.other_skills": other_skills,
    "about.writing": writing,
    "about.traits": traits,
}
