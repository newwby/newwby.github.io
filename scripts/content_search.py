"""Builds /search-index.json from the content TOML files, so every project, game,
skill and experience entry is searchable without hand-editing the nav keywords.
Extra hand-written entries (games, tools) live in content/search.toml.
Called by sync_content.py (rewritten on every sync; --check reports drift)."""
import json
import pathlib
import re
import tomllib

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "search-index.json"


def _load(name):
    with open(ROOT / "content" / f"{name}.toml", "rb") as f:
        return tomllib.load(f)


def _clean(*parts):
    text = " ".join(str(p) for p in parts if p)
    text = re.sub(r"\[TBC[^\]]*\]", " ", text)           # placeholders aren't searchable
    text = re.sub(r"\*\*|\[([^\]]+)\]\([^)]*\)", r"\1", text)
    return re.sub(r"\s+", " ", text).strip().lower()


def _slug(p):
    return p.get("id") or re.sub(r"[^a-z0-9]+", "-", p.get("preview", p["title"]).lower()).strip("-")


def build():
    entries = []
    add = lambda label, crumb, href, text: entries.append(
        {"label": label, "crumb": crumb, "href": href, "text": _clean(label, crumb, text)})

    proj = _load("projects")
    for g in proj["groups"]:
        add(g["title"], "Projects", f"/projects/#{g['id']}-h", g["title"])
        for p in g["projects"]:
            links = " ".join(l["label"] for l in p.get("links", []))
            add(p["title"], f"Projects / {g['title']}", f"/projects/#{_slug(p)}",
                " ".join([p.get("preview", ""), p.get("meta", ""), " ".join(p.get("bullets", [])), links]))
    if "links" in proj:
        add(proj["links"]["title"], "Projects", "/projects/#links-h", " ".join(i["title"] + " " + i["text"] for i in proj["links"]["items"]))

    about = _load("about")
    for x in about["experience"]:
        add(x["title"], "About / Experience", "/about/#experience", " ".join([x["org"], x["when"], *x.get("bullets", [])]))
    for s in about["team_skills"]:
        add(s["name"], "About / Skills", "/about/#skills", s["evidence"])
    for s in about["tech_skills"]:
        add(s["name"], "About / Skills", "/about/#skills", " ".join([s["evidence"], s.get("tier", "")]))
    other = about.get("other_skills", [])
    if other:
        add("Other skills", "About / Skills", "/about/#skills", " ".join(other))
    writing = about.get("writing", "")
    if writing:
        add("Writing", "About / Skills", "/about/#skills", writing if isinstance(writing, str) else " ".join(writing))
    for t in about.get("traits", []):
        if "[TBC" not in t:
            add(t, "About / Traits", "/about/#traits", t)

    extra = _load("search")
    for e in extra.get("entries", []):
        add(e["label"], e.get("crumb", ""), e["href"], e.get("keywords", ""))

    seen, out = set(), []
    for e in entries:
        key = (e["label"].lower(), e["href"])
        if key not in seen:
            seen.add(key)
            out.append(e)
    return json.dumps(out, ensure_ascii=False, indent=0) + "\n"


def sync(check):
    """Returns True if search-index.json was/is out of date."""
    new = build()
    old = OUT.read_text() if OUT.exists() else ""
    if new == old:
        return False
    if not check:
        OUT.write_text(new)
    return True
