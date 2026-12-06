#!/usr/bin/env python3
"""Write editable page text (content/*.toml) into the HTML pages.

Owner edits:   content/<page>.toml        (text only; no HTML needed)
Pages hold:    <!-- content:NAME --> ...rendered HTML... <!-- /content:NAME -->
Renderers:     scripts/content/<page>.py, each defining
                   BLOCKS = {"NAME": render_fn}   # render_fn(data) -> HTML string
               where `data` is the parsed content/<page>.toml.

Pages stay plain pre-rendered HTML: works without JS, no runtime fetch.

    python3 scripts/sync_content.py          # update pages in place
    python3 scripts/sync_content.py --check  # report drift, exit 1 if any (no writes)
"""
import html
import importlib.util
import pathlib
import re
import sys
import tomllib

ROOT = pathlib.Path(__file__).resolve().parent.parent
CONTENT = ROOT / "content"
RENDERERS = pathlib.Path(__file__).resolve().parent / "content"
BLOCK = re.compile(r"([ \t]*)<!-- content:([\w.-]+) -->\n.*?<!-- /content:\2 -->", re.S)
TBC = re.compile(r"\[TBC[^\]]*\]")


# ---------- helpers for renderers ----------
def esc(text):
    """Escape plain text; any [TBC: ...] becomes a visible placeholder span."""
    out, last = [], 0
    text = str(text)
    for m in TBC.finditer(text):
        out.append(html.escape(text[last:m.start()], quote=False))
        out.append('<span class="tbc">%s</span>' % html.escape(m.group(0), quote=False))
        last = m.end()
    out.append(html.escape(text[last:], quote=False))
    return "".join(out)


BOLD = re.compile(r"\*\*(.+?)\*\*")
LINK = re.compile(r"\[([^\]]+)\]\(([^)\s\"'<>]+)\)")


def rich(text):
    """esc() plus **bold** and [label](url) links."""
    out = esc(text)
    out = BOLD.sub(r"<strong>\1</strong>", out)
    return LINK.sub(r'<a href="\2">\1</a>', out)


def attr(text):
    """Escape for an HTML attribute value."""
    return html.escape(str(text), quote=True)


# ---------- engine ----------
def load_blocks():
    """Map block name -> (render_fn, toml_path)."""
    blocks = {}
    for mod_path in sorted(RENDERERS.glob("*.py")):
        spec = importlib.util.spec_from_file_location(f"content_{mod_path.stem}", mod_path)
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        toml_path = CONTENT / f"{mod_path.stem}.toml"
        for name, fn in getattr(mod, "BLOCKS", {}).items():
            blocks[name] = (fn, toml_path)
    return blocks


def indent(markup, pad):
    return "\n".join((pad + line) if line.strip() else "" for line in markup.strip("\n").split("\n"))


def main():
    check = "--check" in sys.argv[1:]
    sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
    blocks = load_blocks()
    data_cache, drift, problems, used = {}, [], [], set()

    def data_for(path):
        if path not in data_cache:
            with open(path, "rb") as f:
                data_cache[path] = tomllib.load(f)
        return data_cache[path]

    for page in sorted(ROOT.rglob("*.html")):
        rel = page.relative_to(ROOT)
        if rel.parts[0] in (".git", ".claude", "shell"):
            continue
        text = page.read_text()
        if "<!-- content:" not in text:
            continue

        def sub(m):
            pad, name = m.group(1), m.group(2)
            if name not in blocks:
                problems.append(f"{rel}: no renderer for content:{name}")
                return m.group(0)
            fn, toml_path = blocks[name]
            try:
                body = fn(data_for(toml_path))
            except Exception as e:  # surface bad/missing data clearly
                problems.append(f"{rel}: content:{name} from {toml_path.relative_to(ROOT)}: {e!r}")
                return m.group(0)
            used.add(name)
            return f"{pad}<!-- content:{name} -->\n{indent(body, pad)}\n{pad}<!-- /content:{name} -->"

        new = BLOCK.sub(sub, text)
        if new != text:
            drift.append(str(rel))
            if not check:
                page.write_text(new)

    import content_search
    if content_search.sync(check):
        drift.append("search-index.json")
    for name in sorted(set(blocks) - used):
        problems.append(f"renderer block content:{name} not found in any page")
    for p in problems:
        print("ERROR", p)
    for d in drift:
        print("OUT OF DATE" if check else "UPDATED", d)
    if not drift and not problems:
        print("Content in sync.")
    sys.exit(1 if problems or (check and drift) else 0)


if __name__ == "__main__":
    main()
