#!/usr/bin/env python3
"""Sync the unified shell (DESIGN.md §8) into every page.

Source of truth: shell/top.html and shell/footer.html.
Each page holds a copy between <!-- shell:top ... --> / <!-- /shell:top --> markers
(same for shell:footer). This script overwrites those copies from the source.

    python3 scripts/sync_shell.py          # update pages in place
    python3 scripts/sync_shell.py --check  # report drift, exit 1 if any (no writes)

Also checks each shell page loads /shell.css and /shell.js.
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
PARTS = ("top", "footer")
HEAD_TAGS = ('<link rel="stylesheet" href="/shell.css">', '<script src="/shell.js"></script>')


def block_re(name):
    return re.compile(r"<!-- shell:%s\b.*?<!-- /shell:%s -->" % (name, name), re.S)


def main():
    check = "--check" in sys.argv[1:]
    sources = {n: (ROOT / "shell" / f"{n}.html").read_text().strip() for n in PARTS}
    drift, problems = [], []

    for page in sorted(ROOT.rglob("*.html")):
        rel = page.relative_to(ROOT)
        if rel.parts[0] in ("shell", ".git", ".claude"):
            continue
        text = page.read_text()
        if "<!-- shell:" not in text:
            continue

        new = text
        for name, src in sources.items():
            pattern = block_re(name)
            count = len(pattern.findall(new))
            if count != 1:
                problems.append(f"{rel}: expected 1 shell:{name} block, found {count}")
                continue
            new = pattern.sub(lambda _: src, new)
        for tag in HEAD_TAGS:
            if tag not in new:
                problems.append(f"{rel}: missing {tag}")

        if new != text:
            drift.append(str(rel))
            if not check:
                page.write_text(new)

    for p in problems:
        print("ERROR", p)
    for d in drift:
        print("OUT OF DATE" if check else "UPDATED", d)
    if not drift and not problems:
        print("Shell in sync.")
    sys.exit(1 if problems or (check and drift) else 0)


if __name__ == "__main__":
    main()
