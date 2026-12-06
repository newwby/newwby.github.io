"""About page blocks (content/about.toml)."""
from sync_content import attr, esc


def role(d):
    org = d.get("role_org", "")
    org_html = f'<span class="about-role-org">{esc(org)}</span>' if org else ""
    return f'<p class="about-role">{esc(d["role"])}{org_html}</p>'


def cv(d):
    if d.get("cv_url"):
        return f'<a class="arrow-link about-cv" href="{attr(d["cv_url"])}">Full CV</a>'
    return '<span class="about-cv">Full CV <span class="tbc">[TBC: CV file]</span></span>'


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
    return _cols("Other", d["other_skills"])


def writing(d):
    w = d["writing"]
    items = w if isinstance(w, list) else [p.strip() for p in w.split(" · ")]
    return _cols("Writing", items)


def traits(d):
    lis = "\n".join(f"  <li>{esc(t)}</li>" for t in d["traits"])
    return f'<ul class="ticks traits">\n{lis}\n</ul>'


BLOCKS = {
    "about.role": role,
    "about.cv": cv,
    "about.experience": experience,
    "about.team_skills": team_skills,
    "about.tech_skills": tech_skills,
    "about.other_skills": other_skills,
    "about.writing": writing,
    "about.traits": traits,
}
