# LIWAD Systems Showcase

An interactive, web-based presentation, CMS, and portfolio databank for the in-house systems built for **Limay Water District**.
Instead of building slide decks, you manage each system from the built-in `/admin` editor (backed by Supabase) or local data files, upload screenshots, and present — either as a scroll-driven website or as a fullscreen slide deck generated automatically from the same data.

- **Look:** dark, minimal, technical. 3D wireframe backdrop that re-tints to each system's accent colour.
- **Motion:** GSAP (ScrollTrigger, timelines), Lenis smooth scrolling, pinned horizontal screenshot gallery, masked text reveals, tilt-on-hover cards, animated counters.
- **Presentation mode:** keyboard-driven deck with transitions, slide overview, fullscreen, and live-site embeds.
- **Live CMS (`/admin`):** edit systems, statuses, metrics, roadmaps, branding, and upload screenshots right in the browser via Supabase — with automatic offline fallback to local data files.

---

## 1. Quick start

```bash
npm install
npm run dev          # http://localhost:5173  (also reachable on your LAN, e.g. http://<your-ip>:5173)
```

### Environment variables (for `/admin` & live Supabase sync)

Create `.env.local` in the project root (do not commit this file):

```env
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<your-supabase-publishable-key>
```

> If `.env.local` is omitted or the machine is offline during a meeting, the showcase automatically falls back to the local files in `src/data/`.

### Commands

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload (exposed on the LAN) |
| `npm run build` | Type-check (`tsc --noEmit`) + production build into `dist/` |
| `npm run preview` | Serve the production build locally (exposed on the LAN) |
| `npm run new-project my-slug` | Scaffold a local system data file + screenshot folder |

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
| `/admin` | Protected CMS editor (Supabase Auth) for systems, statuses, screenshots & branding |

### Presentation keys

`→` / `Space` next · `←` previous · `F` fullscreen · `O` slide overview · `Esc` exit · swipe on touch screens.
The slide counter is stored in the URL (`?s=5`), so a refresh keeps your place.

Tip: if you click inside an embedded live site, the iframe takes keyboard focus. Click outside it (or use the on-screen arrows) to get the arrow keys back.

---

## 3. Adding or editing a system

### Option A: Using the browser editor (`/admin`) — recommended

1. Open `/admin` (or click **Edit** in the landing page footer) and sign in with your Supabase admin account.
2. **First-time setup:** click **Seed local data** in the top bar to import the systems from `src/data/projects/*.ts` and `src/data/site.ts` into Supabase.
3. From there you can:
   - **Add / edit / delete systems** and change their sort `order` or `accent` color.
   - **Switch system statuses** (`live`, `development`, `planned`, `maintenance`, `archived`) and toggle **Live Links** (e.g., marking undeployed or staging systems).
   - **Upload screenshots** directly from the browser into the `project-screens` Supabase Storage bucket.
   - **Edit metrics, features, roadmap stages, tech stack, and connected systems.**
   - **Edit Site Branding** (headline, subtitle, presenter name/role) under the **Site Branding** tab.
4. Click **Save System** (or **Save Branding**) — `ShowcaseContext` refreshes immediately and all pages and slide decks update automatically.

### Supabase backend setup summary

- **Tables (Postgres with RLS enabled):**
  - `projects` (`slug`, `sort_order`, `status`, `data jsonb`, `updated_at`)
  - `site_settings` (`id`, `data jsonb`, `updated_at`)
  - Policies: public `SELECT` for presentation viewing; `authenticated`-only `INSERT / UPDATE / DELETE`.
- **Storage bucket:** `project-screens` (public read, `authenticated` upload/update/delete).
- **Auth:** admin user created in Supabase Dashboard; public sign-ups disabled.

### Option B: Local fallback / seed files (`src/data/projects/*.ts`)

Every file in `src/data/projects/*.ts` is auto-registered via `src/data/index.ts` and serves as both the initial seed and the offline fallback.

```bash
npm run new-project payroll-v2
```

This creates `src/data/projects/payroll-v2.ts` and `public/projects/payroll-v2/`.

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

### Screenshots

- Upload new screenshots directly in `/admin`, or place local images in `public/projects/<slug>/` and reference them as `/projects/<slug>/file.webp`.
- Crop out the browser tab bar and address bar first (the site draws its own browser frame with the URL).
- Best size: ~1920×880 (the frame is ~2.2:1). `.webp` or `.png` both work.

### Branding

Default branding lives in `src/data/site.ts` and can be edited live under **Site Branding** in `/admin`. The logo mark is an inline SVG in `src/components/Icons.tsx` (`Logo`) — replace it with your own `<img>` if you want the official seal.

---

## 4. Embedding the live dashboards (read this before the meeting)

Each system can be shown live inside the presentation (a **Live demo** slide and a section on each system page).
Three real-world rules apply, because the browser — not this app — enforces them:

1. **HTTPS page cannot embed an HTTP site (mixed content).**
   `172.16.0.183/...` is plain HTTP on your LAN. If you present from the Vercel (HTTPS) copy, those embeds are blocked — the app detects this and shows an "Open in new tab" fallback.
   **For the board meeting, run it locally on the office network** (`npm run preview` or `npm run dev`, which is HTTP) and the LAN systems embed fine (while still syncing live edits from Supabase).
2. **Some sites refuse to be embedded** (response headers `X-Frame-Options: SAMEORIGIN/DENY` or `Content-Security-Policy: frame-ancestors`). If a live view stays blank, that server blocks iframes. Fixes: allow framing from your showcase origin on the dashboard's web server, or use the **Open in new tab** button.
3. **Internal systems must be reachable from the presenting computer.** The iframe loads in the viewer's browser, so the laptop/projector PC must be on the LAN or VPN.

The live view loads only when you click **Load live view**, so slides stay fast and the production servers aren't hit until you want them to be.

---

## 5. Deploying free on Vercel / Cloudflare Pages (optional)

1. Push this folder to a **GitHub repo** (keep `.env.local` out of Git).
2. On **Vercel** (or **Cloudflare Pages**) → import the repo. Framework preset: **Vite**, build `npm run build`, output `dist`. (`vercel.json` and `public/_redirects` handle SPA routing.)
3. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in the hosting provider's **Environment Variables** so your deployed site and local `npm run preview` share the same live Supabase database.

Notes:
- Your dashboards' private repos are **not** touched or needed. The showcase only uses screenshots + URLs.
- Screenshots may contain real inventory / billing numbers. A public Vercel URL is accessible to anyone with the link. For internal use, either present from `localhost`, or put the site behind access control (e.g. Cloudflare Pages + Cloudflare Access on its free tier).

---

## 6. Tech stack & why

| Choice | Why |
|---|---|
| **Vite + React + TypeScript** | Fast static/SPA toolchain. Deploys anywhere for free and runs easily on the office LAN. |
| **Not Next.js** | Nothing here needs server rendering or custom API routes — Vite is simpler, faster to start, and works offline. |
| **Supabase (`@supabase/supabase-js`)** | Postgres (`jsonb`), Auth, and Storage power the `/admin` browser CMS with zero backend code to host, while falling back cleanly to local `.ts` files when offline. |
| **GSAP + ScrollTrigger** | Pinned scroll gallery, scrubbing, timelines, text reveals, counters, slide transitions. |
| **Lenis** | Smooth inertial scrolling, synced to GSAP's ticker. |
| **three.js + @react-three/fiber** | The 3D wireframe core, particle field and grid floor behind everything. |
| **Plain CSS with variables** | Full control over the look, no framework lock-in. Theme tokens are at the top of `src/styles/global.css`. |
| **@fontsource fonts** | Space Grotesk, Inter, JetBrains Mono are bundled — works offline on the office LAN. |

---

## 7. Project layout

```text
liwad-showcase/
├─ index.html
├─ package-lock.json
├─ package.json
├─ public/
│  ├─ favicon.svg
│  ├─ projects/
│  │  ├─ construction/overview.webp
│  │  ├─ electric/
│  │  │  ├─ dashboard.webp
│  │  │  └─ psds.webp
│  │  ├─ hub/gateway.webp
│  │  ├─ psms/inventory.webp
│  │  └─ ris/inventory.webp
│  └─ _redirects                 SPA fallback (Cloudflare/Netlify)
├─ scripts/
│  └─ new-project.mjs            local scaffold command
├─ src/
│  ├─ App.tsx                    routes, loading gate & scene transitions
│  ├─ main.tsx                   router + ShowcaseProvider root
│  ├─ types.ts                   Project & SiteConfig schemas
│  ├─ components/
│  │  ├─ Chars.tsx
│  │  ├─ Counter.tsx
│  │  ├─ Icons.tsx
│  │  ├─ LiveEmbed.tsx
│  │  ├─ Nav.tsx
│  │  ├─ ProjectCard.tsx
│  │  ├─ Scene3D.tsx
│  │  ├─ Shot.tsx
│  │  └─ StatusBadge.tsx
│  ├─ context/
│  │  └─ ShowcaseContext.tsx     fetches Supabase data with local fallback
│  ├─ data/
│  │  ├─ index.ts                auto-registers local projects, status labels
│  │  ├─ site.ts                 default headline, presenter, org
│  │  └─ projects/
│  │     ├─ construction.ts
│  │     ├─ electric.ts
│  │     ├─ hub.ts
│  │     ├─ psms.ts
│  │     └─ ris.ts
│  ├─ lib/
│  │  ├─ deck.ts                 auto-generates presentation slides
│  │  ├─ format.ts
│  │  ├─ gsap.ts
│  │  ├─ index.ts
│  │  ├─ reveal.ts
│  │  ├─ scene.ts
│  │  ├─ smooth.ts
│  │  └─ supabase.ts             Supabase client initialization
│  ├─ pages/
│  │  ├─ Admin.tsx               browser CMS editor (/admin)
│  │  ├─ Home.tsx
│  │  ├─ Present.tsx
│  │  ├─ ProjectPage.tsx
│  │  └─ Systems.tsx
│  └─ styles/
│     └─ global.css              design system + admin styles
├─ tsconfig.json
├─ vercel.json
└─ vite.config.ts
```

### How the deck is built
`src/lib/deck.ts` turns each project into slides: title → overview → capabilities (6 per slide) → one slide per screenshot → metrics → live demo → stack & roadmap. Add a screenshot or feature in `/admin` and the deck grows automatically. Add a new slide type by extending the `Slide` union there and adding a case in `SlideView` (`src/pages/Present.tsx`).

---

## 8. Project summary (the five seeded systems)

| # | System | Initial Status | What it is |
|---|---|---|---|
| 1 | **PSMS** — Property Supplies Management System | Live | Office supplies inventory with stock IN/OUT, ledger, reports, alerts |
| 2 | **RIS** — Request & Issuance System | Live | Requisitions, maintenance orders, materials & fittings ledger, QR items, physical count |
| 3 | **Electric Monitoring & PSDS** | Live | Pump-station electricity bills + station datasheets in two workspaces |
| 4 | **LIWAD Master Hub** | In development | View-only executive roll-up of PSMS and RIS *(status & links configurable in `/admin`)* |
| 5 | **Construction Orders & Payroll** | In development | Job-order time in/out, approvals, calendar, payroll |

### ⚠️ Review the draft content
The initial text, metrics and roadmaps seeded from `src/data/projects/*.ts` were **drafted from your screenshots**. Update any numbers, statuses, owners, live links, and roadmap milestones directly in `/admin`.

---

## 9. Ideas for later

- A `/compare` view or a status timeline across all systems.
- Per-project password gate or Cloudflare Access for public deployments.
- Drag-and-drop reordering for systems and screenshots inside `/admin`.
- Export a deck to PDF (browser print of `/present/:slug` works; a print stylesheet would polish it).


## 10. Updated File Tree
```
liwad-showcase
├─ api
│  ├─ .env
│  ├─ .htaccess
│  ├─ config.php
│  └─ index.php
├─ index.html
├─ package-lock.json
├─ package.json
├─ public
│  ├─ favicon.svg
│  ├─ projects
│  │  ├─ construction
│  │  │  └─ overview.webp
│  │  ├─ electric
│  │  │  ├─ dashboard.webp
│  │  │  └─ psds.webp
│  │  ├─ hub
│  │  │  └─ gateway.webp
│  │  ├─ psms
│  │  │  ├─ inventory.webp
│  │  │  └─ ledger.png
│  │  └─ ris
│  │     └─ inventory.webp
│  └─ _redirects
├─ scripts
│  └─ new-project.mjs
├─ src
│  ├─ App.tsx
│  ├─ components
│  │  ├─ Audience.tsx
│  │  ├─ CardSwap.css
│  │  ├─ CardSwap.d.ts
│  │  ├─ CardSwap.jsx
│  │  ├─ Chars.tsx
│  │  ├─ Counter.tsx
│  │  ├─ HeroSwap.tsx
│  │  ├─ Icons.tsx
│  │  ├─ Lightbox.tsx
│  │  ├─ LiveEmbed.tsx
│  │  ├─ Nav.tsx
│  │  ├─ PillTrack.tsx
│  │  ├─ ProjectCard.tsx
│  │  ├─ Roadmap.tsx
│  │  ├─ Scene3D.tsx
│  │  ├─ ScreenExplorer.tsx
│  │  ├─ Shot.tsx
│  │  ├─ StackPanel.tsx
│  │  └─ StatusBadge.tsx
│  ├─ context
│  │  └─ ShowcaseContext.tsx
│  ├─ data
│  │  ├─ index.ts
│  │  ├─ projects
│  │  │  ├─ construction.ts
│  │  │  ├─ electric.ts
│  │  │  ├─ hub.ts
│  │  │  ├─ psms.ts
│  │  │  └─ ris.ts
│  │  └─ site.ts
│  ├─ lib
│  │  ├─ deck.ts
│  │  ├─ format.ts
│  │  ├─ gallery.ts
│  │  ├─ gsap.ts
│  │  ├─ liveMetrics.ts
│  │  ├─ motion.ts
│  │  ├─ reveal.ts
│  │  ├─ roadmap.ts
│  │  ├─ scene.ts
│  │  ├─ sections.ts
│  │  ├─ showcaseApi.ts
│  │  ├─ smooth.ts
│  │  └─ supabase.ts
│  ├─ main.tsx
│  ├─ pages
│  │  ├─ Admin.tsx
│  │  ├─ Home.tsx
│  │  ├─ Present.tsx
│  │  ├─ ProjectPage.tsx
│  │  └─ Systems.tsx
│  ├─ styles
│  │  ├─ gallery.css
│  │  └─ global.css
│  └─ types.ts
├─ tsconfig.json
├─ vercel.json
└─ vite.config.ts

```