# CLAUDE.md

## Issue labels (must always be respected)

| Label | Meaning |
|---|---|
| **Approved** | Reviewed; development can go ahead. Supersedes **Pending**. |
| **Pending** | Needs a decision. Do not work on it until this label is removed. |

- **No work and no PR** on an issue unless it has the **Approved** label, or the user explicitly overrides.
- **Pending** must be removed before any work or PR on that issue.

## Unified shell (top line + footer): must always be respected

> **Edit `shell/top.html` / `shell/footer.html` only, never the copies inside pages. Then run the sync script.**

| Command | Use |
|---|---|
| `python3 scripts/sync_shell.py` | Copy `shell/*.html` into every page between the `<!-- shell:… -->` markers |
| `python3 scripts/sync_shell.py --check` | **Run before every commit** touching HTML; exit 1 = drift or missing markers/head tags |

- New page → paste both blocks (with markers) + the `/shell.css` and `/shell.js` head tags, then run the script
- CI backstop: `.github/workflows/sync-shell.yml` syncs on every push and commits any fix; deploy syncs before upload
- Hide shell by default on a page: `<html data-main="true">` (`?main=false` overrides). Currently Connect only

## Page content (TOML): must always be respected

> **Owner-editable text lives in `content/*.toml`. Edit the TOML, never the rendered HTML between `<!-- content:… -->` markers. Then run the sync script.**

| Command | Use |
|---|---|
| `python3 scripts/sync_content.py` | Render `content/<page>.toml` into pages between `<!-- content:NAME -->` markers |
| `python3 scripts/sync_content.py --check` | **Run before every commit** touching HTML or content; exit 1 = drift or errors |

- Renderers: `scripts/content/<page>.py` defines `BLOCKS = {"NAME": fn}`; `fn(data)` returns HTML from `content/<page>.toml`
- Text is HTML-escaped; `[TBC: …]` becomes a visible placeholder
- Output is plain HTML in the page: no-JS and load speed unaffected. CI syncs on push; deploy syncs before upload
