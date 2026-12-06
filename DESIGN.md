# DESIGN.md — Site Design Rules (for Claude)

> Read this before any UI work on this repo.
> Rules here override generic defaults. If a request conflicts with this file, ask.

---

## 1. Goal

- **Slick, smooth, tactile**; navigating should feel pleasant in the hand
- **Carbon · futuristic · minimalist · modern**
- **Must not look AI-generated** (see §11)
- **One unified theme**; topic pages may vary layout, never tokens

---

## 2. Non-negotiables

| Rule | Why |
|---|---|
| **Dark by default**: light mode is opt-in only (footer dropdown: System / Light / Dark, remembered in the browser); never forced, never a bright palette | Owner rejects "light-mode flashbang" (#47) |
| **No runtime layout injection** (no `fetch()` of HTML partials into `innerHTML`) | Pages must work without JS; markup lives in each HTML file |
| **Progressive enhancement**: HTML/CSS first, JS adds behaviour | Gives the no-JS grid fallback for free |
| **Fast in**: no intro/load fade over **200ms** | Owner found slow fade-ins on reference sites irritating |
| **Respect `prefers-reduced-motion`** | Accessibility |
| **No web links or third-party identities in design docs** | Owner requirement |

---

## 3. Site map

```
Home (master navpage: carousel)
├── About      → recruiter-scannable bio      (split sticky column)
├── Projects   → serious technical work + CTA (scrolling sections)
│   ├── NHS Lookup (projects/nhs-lookup/)
│   └── Event Sales Kit (projects/event-sales-kit/)
├── Games      → redirects to dandoesgamedev.github.io (games are search-only sub-items)
└── Blog       → placeholder (infinite scroll + search)
Connect           → standalone contact card (shares tokens)
```

- **Every page**: unified top line (nav + search) + unified footer
- **`?main=true`**: hide top line + footer; lay out as if they don't exist
- **Per-page default**: a page may hide the shell by default with `<html data-main="true">` (currently **Connect** only); `?main=false` overrides and shows it
- **Subpages** = About, Projects, Games, Blog, Connect. Tools and Event Sales Kit sit **under Projects** (search only, not in the dropdown)

---

## 4. Colour tokens

Derived from the existing **Connect page** (formerly 'card') palette (owner likes it), pushed toward carbon.

| Token | Value | Use |
|---|---|---|
| `--bg` | `#04060f` | Page background |
| `--bg-2` | `#090e24` | Raised areas, radial centre |
| `--surface` | `rgba(12,19,48,.6)` | Cards, rows, inputs |
| `--line` | `#1b2a5c` | Borders, hairlines, circuit art |
| `--line-strong` | `#2a3f7f` | Hover borders, node dots |
| `--text` | `#eef2ff` | Primary text |
| `--muted` | `#93a0c8` | Secondary text, labels |
| `--faint` | `#5b6894` | Hotkey hints, meta (check contrast ≥ 4.5:1 for body use) |
| `--cyan` | `#22d3ee` | **Primary accent**: focus, active, icons |
| `--blue` | `#3b82f6` | Gradient midpoint only |
| `--violet` | `#8b5cf6` | **Secondary accent**: sparing, one highlight per view |

### Accent rules
- **Cyan = interactive.** If it's cyan, it can be clicked or is focused
- **Violet = rare emphasis** (one per view max)
- **Gradient `cyan → blue → violet`** = signature; **one element per view** (e.g. focused carousel card ring, QR ring)
- **Never**: gradient text, gradient page backgrounds, coloured blobs

### Glow rules
- Glow only on the focused/active element
- Max glow alpha **.12** (softened, #46); spread ≤ 40px
- Any cursor-follow light: **≤ 4% opacity**, dull, no bright spotlight (reference review: tracking lights too intense)

---

## 5. Typography

**Implemented (#25) with this pairing; owner can still swap.** Files: `tokens.css` (tokens + `@font-face`), `base.css` (element defaults + utilities), `assets/fonts/`, `assets/circuit.svg`.

| Role | Font | Notes |
|---|---|---|
| **Display / headings** | **Chakra Petch** (600–700) | Squared terminals: sci-fi, gaming and code feel, still readable at small sizes |
| **Wordmark / big moments** | **Chakra Petch** (same as display) | Michroma rejected (#46); no separate wordmark font; **≤ 3 words**, uppercase, logo/name only |
| **Body** | **IBM Plex Sans** | Carbon-telemetry pick; neutral, very readable |
| **Data labels / mono** | **IBM Plex Mono** | Small caps-style labels, hotkeys, metadata, code |

- Self-host `.woff2` in `assets/fonts/` with `font-display: swap`; avoids a third-party request and load delay
- **Avoid**: Inter, Space Grotesk, Poppins, Montserrat (default AI-site fonts)
- Label style (from card): mono, `.72–.8rem`, `letter-spacing: .12–.14em`, uppercase, `--muted`
- Scale: fluid `clamp()`; body ≥ 16px

---

## 6. Shape, space, grid

| Item | Rule |
|---|---|
| Radius: **data/UI** (inputs, rows, tags, nav) | `4px`: carbon feel |
| Radius: **cards** (carousel, project) | `14px`: soft edges ("card edges aren't sharp") |
| Pills / fully round | Avoid except status dots |
| Borders | 1px `--line`; hover → `--line-strong` |
| Grid | Strict 8px spacing scale; content max width ~1120px |
| Hairlines | Allowed as structure (carbon) but **not** wiki-style docs layout |
| Background art | Card-page **circuit lines** at very low opacity; reusable as page texture |

---

## 7. Motion

| Use | Duration | Easing |
|---|---|---|
| Info appear/disappear | **120–180ms** fade | `ease-out` |
| Hover/focus | 120ms | `ease-out` |
| Carousel snap | Spring-like: **drag, then flick** to centre | custom (see §9.1) |
| Page load | ≤ 200ms, content visible immediately | none |

- Fade, don't slide-in-from-below on every element
- `prefers-reduced-motion`: disable autoscroll, snap instantly, no glow pulse

---

## 8. Unified shell

### 8.1 Top line (every page)
- **One contiguous bar**: `[DAN ▾] │ 🔍 search…`
  - Left: **navbar button** with name/logo (placeholder **"DAN"**), must look clickable
  - **Faded boundary** between nav button and search (no hard divider)
  - Search starts with a small search icon; **blinking text cursor** when focused
- **Navbar dropdown**: spills downward like a modern "File" menu
  - Items = every subpage, plus **Home**
  - While open: background **dims slightly**, page is **locked**; any outside click **only closes** it
- **Search**:
  - Focused by default; responds to any typing
  - Results = **endless scrolling list of subpage links** (topics + their subpages)
  - While searching: **hide current page, dim the rest**
  - Clearing restores the nav view **at the remembered position**
- **Hotkey hints**: faint, left-aligned, bullet list below the bar
- **Implementation**: `shell.css` + `shell.js` at root; markup copied into each page between `<!-- shell:top -->` / `<!-- shell:footer -->` markers (edit all copies together)
  - Dropdown = `<details>`, so nav works as plain links without JS; search, hints and results need JS
  - Search index = the dropdown's own links (+ `data-keywords`); sub-pages live in a hidden nested `.shell-sub` list
  - Search auto-focus and hotkey hints are skipped on touch devices (no keyboard; avoids popping the on-screen keyboard)

### 8.2 Keyboard map

| Key | Action |
|---|---|
| `Space` | Focus search if not focused; **don't type the space** unless search was already focused; ignore leading spaces |
| `Esc` (tap) | Toggle navbar dropdown |
| `Esc` (hold 0.5s) | Clear search; show a small **radial progress ring above the search bar** while held (hidden for the first 0.1s, then fades in over 0.1s) |
| `H` `A` `P` `G` `B` `C` | **Menu open only**: jump to that page (first letter **underlined** in the menu). While the menu is open, typing never goes to search |
| `←` / `→` | Home: switch focused card instantly |
| `Enter` | Home: open focused card's page |

- Tap vs hold: start timer on `keydown`; release < 0.5s = tap, ≥ 0.5s = clear (no nav toggle)

### 8.3 Footer (every page)
- Mostly empty
- **Bottom-left**: name + **email only**
- **Bottom-right**: card-page **QR, small** (it's bright)
- **Mobile**: QR bottom-centre, **even smaller**, name above
- QR: tone down brightness (smaller size, dark padding ring; never full-white block at large size)

### 8.4 Single-page navigation (JS only)
- **Pages stay separate files**: no-JS visitors and direct links load each page normally
- **With JS**: links between **Home, About, Projects, Blog** fetch the target page and swap in its `<main>`, title, stylesheets and page scripts; shell stays put
  - Quick fade: ~50ms out, ~50ms in (none with reduced motion)
  - Back/forward work; scroll position is restored
  - Tools (NHS lookup, Event Sales Kit) and external links load normally
- **Page scripts must be re-runnable**: pass `window.shellPage.signal` to any `window`/`document` listener so it is removed on swap
- **Connect** opens as a modal over the current page (see §9.6)

---

## 9. Page designs

### 9.1 Home: master navpage (unique, owner's own)
- Layout sized to one standard display: **above** (name only) / **carousel** / **below** (detail)
- **Infinite looping card timeline**, one card per topic page (few cards, loops quickly)
- Off-centre cards: **soft edges, fade out** with distance from centre
- Click side card → auto-scroll it to centre
- Touchpad/phone swipe = controlled scroll
- **Below section**: full detail for the focused card; side cards get **one-line tagline max**; text aligned to its card
- All info changes **fade in/out rapidly**
- **Autoscroll** (toggle):
  - Faint, small checkbox, **bottom-right of the centre card**
  - Default **off**; `?autoscroll=true` defaults it on
  - Only in left/right **10%** of width; speed ramps toward the edge, only fast **at** the edge
  - No scroll when cursor is above/below the card band
  - Near centre: **drag, then flick** so something always settles in the middle

### 9.2 About: split sticky column
- **Left (sticky)**: name, role line, section nav; **active item updates on scroll** (reference flaw to fix)
- **Right (scroll)**: Experience → Skills → Traits → "See projects" link
- Carbon-telemetry details: mono labels, data-like dates, strict alignment
- Link to full CV/resume

### 9.3 Projects: scrolling sections
- Calm scroll, sectioned, minimal card use (reference strength)
- **One unified card per project**, laid out left-to-right: image preview → text → links
- **Image previews fade at the edges into the text** (mask gradient), no hard frame
- No image → **typographic placeholder** (title as logo) and flag it to the owner
- Ends on **call to action + contact form**

### 9.4 Tools (NHS lookup)
- Carbon "telemetry readout": labelled fields, mono values, clear status states
- Every async action shows **idle / loading / failed / done**; never a blank element

### 9.5 Games / Blog
- **Games**: `/games/` redirects to dandoesgamedev.github.io; nav + home card link there directly; each game is a search-only sub-item in `shell/top.html`
- **Blog**: placeholder in unified shell; later = infinite scroll + search

### 9.6 Connect
- Renamed 'Connect': lives at `connect/`; old `/card/` redirects there
- Source of the palette; may adopt shared fonts/tokens
- **Don't stray far** from its current look
- **Full-height vertical modal**: card column over a dim backdrop, fades in
  - **Home** button on the card; clicking the backdrop or `Esc` goes **Home**. Never a dead end
  - Direct visit (QR, link): the page itself is the modal; backdrop/Home link to `/` (works without JS)
  - From another page (JS): opens in an overlay `<iframe>` over that page and the URL becomes `/connect/`; backdrop/`Esc`/Back close it, **Home** goes Home
  - Iframe keeps Connect's own CSS isolated from the host page

---

## 10. No-JS fallback
- Default HTML = **simple grid of cards** (one per topic/subpage), plain CSS
- JS adds a class (e.g. `html.js`) and upgrades to carousel/search/nav dropdown
- Nav must still work as plain links without JS

---

## 11. Preference Checklist

**Don't use:**
- Gradient headline text; purple-blue blobs; mesh backgrounds
- Glassmorphism everywhere; heavy blur panels
- Emoji as icons; sparkle ✨ icons
- Generic 3-card "feature" grid with icons
- Centred hero + two buttons + "Hi, I'm X 👋"
- "Passionate developer" style copy; buzzword taglines
- Fade-up-on-scroll for every element
- Pill badges on everything; bento grids by default
- Rounded-2xl + drop shadow on every box
- Inter / Space Grotesk / Poppins defaults

**Do use:**
- Real evidence, dates and numbers in mono labels
- Asymmetry where it helps (sticky column, aligned detail text)
- One signature element per view (gradient ring)
- Circuit-line texture from the card page
- Terse copy in the owner's voice; bullets over prose

| Reference style | Score | Keep | Avoid | Applies to |
|---|---|---|---|---|
| **Split sticky column portfolio** | 4/5 | Single scrollable page; well-contained info; CV history + full-resume link; project links beneath; blog at bottom | Bright cursor-tracking light; bright background; sidebar not tracking scroll position | About |
| **Linear-style dark product site** | 4/5 | Scrolling layout; top bar; colour scheme; interactive section elements; limited card use; bottom CTA | Load fade too slow; professional but forgettable | Projects, top bar |
| **Carbon telemetry (dark g100)** | liked | Plex Sans/Mono; square corners; strict grid; small mono data labels | Its light mode | Tokens, tools, labels |
| **Monochrome system docs (Geist-like)** | 2/5 | Information delivery; contrast on black | Boring; **wiki-style layout unacceptable** | Contrast only |
| **Light design-system docs / listing roundups** | 1/5 | — | Light mode flashbang | — |
| **Academic template (al-folio-like)** | — | Professional | Dull; fine as landing, not as company page | — |
| **University comms-lab guide** | 2/5 | Not bright | Stale, old-fashioned | — |
| **Terminal-aesthetic personal page** | — | Cool personal feel | Not a company page | Optional flavour only |

| Phrasing | Interpretation |
|---|---|
| "tactile, slick" | "Snappy 120–180ms fades, spring snap on carousel, immediate response to input; no laggy intros" |
| "carbon telemetry" | "Mono uppercase labels, strict 8px grid, 4px radii on UI, data shown like instrument readouts" |
| "Linear-like" | "Near-black, faint gradient border glow on focused element only, tight heading type, sectioned scroll, CTA at end" |
| "split sticky" | "Sticky left column with scroll-spy nav; right column scrolls content" |
| "tracking light too bright" | "If cursor light exists: ≤4% opacity, dull, darker background" |
| "fade edges into text" | "CSS `mask-image` linear/radial gradient on preview images; no borders on images" |
