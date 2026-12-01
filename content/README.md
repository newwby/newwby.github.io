# Page content

Edit the text of the site here. No HTML needed.

| File | Page |
|---|---|
| `home.toml` | Home cards |
| `about.toml` | About |
| `projects.toml` | Projects |

## How to edit
- Change the text inside the quotes, then commit (GitHub's web editor is fine)
- On push, CI writes the text into the pages automatically
- Write `[TBC: what's missing]` anywhere to show a visible placeholder
- `**bold**` for bold; `[label](/path/)` for a link (only in fields that say so)
- Order of entries in the file = order on the page
- Use `"""triple quotes"""` for text that contains `"`

## TOML in 20 seconds
- **Plain `key = value` lines must come before the first `[[section]]`**: anything after a `[[section]]` belongs to that entry
```toml
title = "Plain text value"
items = ["a list", "of strings"]

[[jobs]]          # one entry in a list called "jobs"
title = "First"

[[jobs]]          # the next entry
title = "Second"
```
