# LIWAD Systems Showcase

An interactive, web-based presentation and portfolio databank for the in-house systems built for **Limay Water District**.
Instead of building slide decks, you edit one small data file per system, drop in screenshots, and present — either as a
scroll-driven website or as a fullscreen slide deck that is generated automatically from the same data.

- **Look:** dark, minimal, technical. 3D wireframe backdrop that re-tints to each system's accent colour.
- **Motion:** GSAP (ScrollTrigger, timelines), Lenis smooth scrolling, pinned horizontal screenshot gallery, masked text reveals, tilt-on-hover cards, animated counters.
- **Presentation mode:** keyboard-driven deck with transitions, slide overview, fullscreen, and live-site embeds.
- **Scalable:** add / edit / re-status systems by editing files — no code changes, no database.

---

## 1. Quick start

```bash
npm install
npm run dev          # http://localhost:5173  (also reachable on your LAN, e.g. http://<your-ip>:5173)
```

Other commands:

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload (exposed on the LAN) |
| `npm run build` | Type-check + production build into `dist/` |
| `npm run preview` | Serve the production build locally (exposed on the LAN) |
| `npm run new-project my-slug` | Scaffold a new system: data file + screenshot folder |

Requires Node 20+.

---

## 2. Pages

| Route | Purpose |
|---|---|
| `/` | Landing page: hero, live counters, system cards |
| `/systems` | Portfolio databank: filter by status, search by name or tech |
| `/systems/:slug` | Full scroll-driven page for one system |
| `/present` | Fullscreen deck covering **all** systems |
| `/present/:slug` | Fullscreen deck for **one** system (e.g. `/present/ris`) |

### Presentation keys

`→` / `Space` next · `←` previous · `F` fullscreen · `O` slide overview · `Esc` exit · swipe on touch screens.
The slide counter is stored in the URL (`?s=5`), so a refresh keeps your place.

Tip: if you click inside an embedded live site, the iframe takes keyboard focus. Click outside it (or use the on-screen arrows) to get the arrow keys back.

---

## 3. Adding or editing a system

Every file in `src/data/projects/*.ts` is registered automatically.

```bash
npm run new-project payroll-v2
```

This creates `src/data/projects/payroll-v2.ts` and `public/projects/payroll-v2/`.
Edit the file, drop screenshots into the folder, done. The card, page and slides all appear.

### The data file

```ts
const project: Project = {
  slug: 'ris',                    // URL: /systems/ris
  name: 'Request & Issuance System',
  shortName: 'RIS',
  tagline: 'One-line pitch.',
  description: 'Two sentences.',
  category: 'Inventory & Operations',
  status: 'live',                 // live | development | planned | maintenance | archived
  accent: '#34d399',              // colours the UI + the 3D scene for this system
  order: 2,                       // position in lists and in the deck
  owner: 'Property Section',
  problem: '...', solution: '...',
  features: [{ title, description }],
  metrics:  [{ label, value, prefix?, suffix?, decimals? }],   // number = animated counter, string = shown as-is
  screens:  [{ src: '/projects/ris/inventory.webp', title, caption }],
  live:     [{ label, url, internal?, note? }],                 // 1+ links, shown as switchable tabs
  tech:     ['Ionic React', 'TypeScript'],
  roadmap:  [{ label, state: 'done' | 'doing' | 'next' }],
  connects: ['hub'],              // related slugs, shown as chips
};
```

**Changing status** of an older or current project = change `status` (and tick roadmap items). Planned/future systems are just entries with `status: 'planned'` and no screenshots yet — a clean placeholder is shown for missing images.

### Screenshots

- Put images in `public/projects/<slug>/` and reference them as `/projects/<slug>/file.webp`.
- Crop out the browser tab bar and address bar first (the site draws its own browser frame with the URL).
- Best size: ~1920×880 (the frame is ~2.2:1). `.webp` or `.png` both work.
- The six screenshots you sent are already cropped and included.

### Branding

`src/data/site.ts` holds the headline, subtitle and presenter name. The logo mark is an inline SVG in `src/components/Icons.tsx` (`Logo`) — replace it with your own `<img>` if you want the official seal.

---

## 4. Embedding the live dashboards (read this before the meeting)

Each system can be shown live inside the presentation (a **Live demo** slide and a section on each system page).
Three real-world rules apply, because the browser — not this app — enforces them:

1. **HTTPS page cannot embed an HTTP site (mixed content).**
   `172.16.0.183/...` is plain HTTP on your LAN. If you present from the Vercel (https) copy, those embeds are blocked — the app detects this and shows an "Open in new tab" fallback.
   **For the board meeting, run it locally on the office network** (`npm run preview` or `npm run dev`, which is HTTP) and the LAN systems embed fine.
2. **Some sites refuse to be embedded** (response headers `X-Frame-Options` / `Content-Security-Policy: frame-ancestors`). If a live view stays blank, that site blocks iframes. Two fixes, both in *your* dashboards' hosting config: allow framing from the showcase origin, or use the **Open in new tab** button.
3. **Internal systems must be reachable from the presenting computer.** The iframe loads in the viewer's browser, so the laptop/projector PC must be on the LAN or VPN.

The live view loads only when you click **Load live view**, so slides stay fast and the production servers aren't hit until you want them to be.

---

## 5. Deploying free on Vercel (optional)

You do **not** need a database or a backend: all content lives in the repo as files.

1. Push this folder to a **GitHub repo** (can be private).
2. On vercel.com → *Add New Project* → import the repo. Framework preset: **Vite**. Build `npm run build`, output `dist`. (`vercel.json` already contains the SPA rewrite.)
3. Every `git push` redeploys.

Notes:
- Your dashboards' private repos are **not** touched or needed. The showcase only uses screenshots + URLs. (If you ever want live stats pulled from them, that would be a separate API, not repo access.)
- The screenshots contain real inventory / billing numbers. A Vercel URL is public by default. For internal use either present from `localhost`, or put the site behind access control (e.g. Cloudflare Pages + Cloudflare Access on its free tier). A `public/_redirects` file is included so it also works on Cloudflare Pages / Netlify.
- Vercel's Hobby plan is for non-commercial use; for an internal district presentation that is fine, but Cloudflare Pages is an equally free alternative.

---

## 6. Tech stack & why

| Choice | Why |
|---|---|
| **Vite + React + TypeScript** | Same toolchain you already use. Static output, deploys anywhere for free. |
| **Not Next.js** | Nothing here needs server rendering, API routes or a database — it is a static, client-side presentation. Vite is simpler, faster to start and offline-friendly. |
| **No database** | Systems are typed data files: versioned in Git, type-checked, zero hosting cost. Scale to hundreds of entries without changes. If you later want a browser-based editor, add a free-tier backend (Supabase / Firebase) behind the same `Project` type. |
| **GSAP + ScrollTrigger** (free) | Pinned scroll gallery, scrubbing, timelines, text reveals, counters, slide transitions. |
| **Lenis** | Smooth inertial scrolling, synced to GSAP's ticker. |
| **three.js + @react-three/fiber** | The 3D wireframe core, particle field and grid floor behind everything. |
| **Plain CSS with variables** | Full control over the look, no framework lock-in. Theme tokens are at the top of `src/styles/global.css`. |
| **@fontsource fonts** | Space Grotesk, Inter, JetBrains Mono are bundled — works offline on the office LAN. |

Everything above is free and open source.

---

## 7. Project layout

```
liwad-showcase/
├─ public/
│  ├─ projects/<slug>/*.webp     screenshots
│  ├─ favicon.svg
│  └─ _redirects                 SPA fallback (Cloudflare/Netlify)
├─ scripts/new-project.mjs       scaffold command
├─ src/
│  ├─ data/
│  │  ├─ site.ts                 headline, presenter, org
│  │  ├─ index.ts                auto-registers projects, status labels
│  │  └─ projects/*.ts           ← one file per system
│  ├─ pages/                     Home, Systems, ProjectPage, Present
│  ├─ components/                Scene3D, Nav, ProjectCard, LiveEmbed, BrowserFrame, Counter…
│  ├─ lib/                       deck builder, GSAP setup, smooth scroll, scene state
│  ├─ styles/global.css          design system
│  └─ types.ts                   the Project schema
├─ vercel.json
└─ vite.config.ts
```

### How the deck is built
`src/lib/deck.ts` turns each project into slides: title → overview → capabilities (6 per slide) → one slide per screenshot → metrics → live demo → stack & roadmap. Add a screenshot or feature and the deck grows automatically. Add a new slide type by extending the `Slide` union there and adding a case in `SlideView` (`src/pages/Present.tsx`).

---

## 8. Project summary (the five systems)

| # | System | Status | What it is |
|---|---|---|---|
| 1 | **PSMS** — Property Supplies Management System | Live | Office supplies inventory with stock IN/OUT, ledger, reports, alerts |
| 2 | **RIS** — Request & Issuance System | Live | Requisitions, maintenance orders, materials & fittings ledger, QR items, physical count |
| 3 | **Electric Monitoring & PSDS** | Live | Pump-station electricity bills + station datasheets in two workspaces |
| 4 | **LIWAD Master Hub** | Live | View-only executive roll-up of PSMS and RIS |
| 5 | **Construction Orders & Payroll** | In development | Job-order time in/out, approvals, calendar, payroll |

### ⚠️ Review the draft content
The text, metrics and roadmaps in `src/data/projects/*.ts` were **drafted from your screenshots**. Numbers such as "160 items", "449 materials", "₱147,180.64" are what was visible on the day of capture — update them (or replace with the figures you want to present). The *problem* and *solution* statements, tech stacks of PSMS / Electric / Hub, owners, statuses and the "Add your next milestone here" roadmap entries are reasonable placeholders — please correct them to match reality.

---

## 9. Ideas for later

- A `/compare` view or a status timeline across all systems.
- Per-project password gate or Cloudflare Access.
- Export a deck to PDF (browser print of `/present/:slug` works; a print stylesheet would polish it).
- A small admin UI backed by Supabase to edit systems in the browser.
