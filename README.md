# LIWAD Systems Showcase

An interactive, web-based presentation, CMS, and portfolio databank for the in-house digital systems built for **Limay Water District**.
Instead of building slide decks, you manage each system from the built-in `/admin` editor (backed by self-hosted PostgreSQL and a PHP API) or local data files, upload screenshots, and present — either as a scroll-driven website or as a fullscreen slide deck generated automatically from the same data.

- **Look:** dark, minimal, technical. 3D wireframe backdrop that re-tints to each system's accent colour.
- **Motion:** GSAP (ScrollTrigger, timelines), Lenis smooth scrolling, pinned horizontal screenshot gallery, masked text reveals, tilt-on-hover cards, animated counters.
- **Presentation mode:** keyboard-driven deck with transitions, slide overview, fullscreen, and live-site embeds.
- **Live CMS (`/admin`):** edit systems, statuses, metrics, roadmaps, branding, change admin passwords, and upload screenshots right in the browser via self-hosted PostgreSQL (`liwadDatabase.showcase`) — with automatic offline fallback to local data files.
- **Automated Metric Sync:** live telemetry and KPI rollups (item counts, stock alerts, kWh consumption, billing, fleet discharge) auto-fetch directly from the production PHP APIs.

---

## 1. Quick start

```bash
npm install
npm run dev          # http://localhost:5173  (proxies /api and /uploads to the server)
```

### Environment variables (Optional for Local Dev)

The app works out of the box. If developing from a computer not on the default LAN subnet, create `.env.local` in the project root:

```env
# Target server for the Vite API & upload proxy during local development
VITE_PROXY_TARGET=http://172.16.0.183/showcase
# Base path if deployed in a subfolder (defaults to '/')
VITE_BASE=/
```

> If the database or server is offline during a meeting, the showcase automatically falls back to the static files in `src/data/`.

### Commands

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload + automated API proxy |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally (exposed on the LAN) |
| `npm run new-project my-slug` | Scaffold a local system data file + screenshot folder |

Requires Node 20+.

---

## 2. Pages

| Route | Purpose |
|---|---|
| `/` | Landing page: hero, live counters, interactive 3D scene, system cards |
| `/systems` | Portfolio databank: filter by status, search by name or tech stack |
| `/systems/:slug` | Full scroll-driven showcase page for an individual system |
| `/present` | Fullscreen interactive presentation deck covering **all** systems |
| `/present/:slug` | Fullscreen deck for **one** system (e.g. `/present/ris`) |
| `/admin` | Protected CMS editor (JWT Auth via PostgreSQL) for systems, statuses, screenshots & branding |

### Presentation keys

`→` / `Space` next · `←` previous · `F` fullscreen · `O` slide overview · `Esc` exit · swipe on touch screens.
The slide counter is stored in the URL (`?s=5`), so refreshing keeps your place.

*Tip: if you click inside an embedded live site, the iframe takes keyboard focus. Click outside it (or use the on-screen arrows) to get arrow-key navigation back.*

---

## 3. Adding or editing a system

### Option A: Using the browser editor (`/admin`) — recommended

1. Open `/admin` (or click **Edit** in the landing page footer) and sign in using your **Username or Email** and password.
2. **First-time setup:** If the database is empty, the editor automatically prompts you to create the initial Administrator account. Click **Seed local data** in the top bar to import the seed systems from `src/data/projects/*.ts` and `src/data/site.ts` into PostgreSQL.
3. From there you can:
   - **Add / edit / delete systems** and change their sort `order` or `accent` color.
   - **Switch system statuses** (`live`, `development`, `planned`, `maintenance`, `archived`) and toggle **Live Links** (e.g., marking undeployed or internal LAN systems).
   - **Upload screenshots** directly from the browser — images are converted to optimized `.webp` files and stored under `www/showcase/uploads/<slug>/`.
   - **Edit metrics, features, roadmap stages, tech stack, and connected systems.**
   - **Edit Site Branding** (headline, subtitle, presenter name/role) under the **Site branding** tab.
   - **Change your password** directly from the header without accessing the database.
4. Click **Save system** (or **Save branding**) — `ShowcaseContext` updates immediately across all open tabs, pages, and presentation decks.

### PostgreSQL Backend Architecture (`liwadDatabase.showcase`)

The self-hosted backend runs on `LIWAD-SERVER 2` inside the `showcase` schema:

```sql
-- Schema & Tables
CREATE SCHEMA IF NOT EXISTS showcase;

CREATE TABLE showcase.projects (
  slug       text PRIMARY KEY,
  sort_order integer NOT NULL DEFAULT 1,
  status     text NOT NULL DEFAULT 'development',
  data       jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE showcase.site_settings (
  id         text PRIMARY KEY DEFAULT 'main',
  data       jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE showcase.users (
  id            serial PRIMARY KEY,
  username      text UNIQUE,
  email         text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  role          text NOT NULL DEFAULT 'Admin',
  created_at    timestamptz NOT NULL DEFAULT now()
);
```

- **Backend Location:** `\\lwd-cml\web\www\showcase\api\`
- **Credentials Config:** `api/.env` (`DB_HOST`, `DB_USER`, `DB_PASS`, `JWT_SECRET`)
- **Uploads Directory:** `\\lwd-cml\web\www\showcase\uploads\`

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
  metrics:  [{ label, value, prefix?, suffix?, decimals? }],
  screens:  [{ src: '/projects/ris/inventory.webp', title, caption }],
  live:     [{ label, url, internal?, note? }],
  tech:     ['Ionic React', 'TypeScript'],
  roadmap:  [{ label, state: 'done' | 'doing' | 'next' }],
  connects: ['hub'],
};
```

---

## 4. Automated Live Metric Syncing

Rather than manually typing KPIs, `src/lib/liveMetrics.ts` auto-queries lightweight, read-only public summary endpoints in the background:

- **PSMS (Supplies):** `https://psms.limaywaterdistrict.gov.ph/api/showcase-summary`
  - Fetches: Total catalog items, active stock alerts, low/empty stock counts.
- **RIS (Materials & Fittings):** `https://ris.limaywaterdistrict.gov.ph/api/showcase-summary`
  - Fetches: Materials tracked, total units on hand, low-stock items, out-of-stock items.
- **Electric Monitoring & PSDS:** `https://electric.limaywaterdistrict.gov.ph/api/showcase_summary.php`
  - Fetches: Active pump stations, yearly kWh consumed, yearly amount billed (₱), billing discrepancy count, fleet discharge (LPS), stations reporting.

*Numbers animate smoothly using fluid responsive counters. Large numbers auto-compact (`147,180.64` → `₱147.2K`) to prevent line wrapping, while full values are preserved on hover tooltip.*

---

## 5. Live Dashboard Embedding (Security & Headers)

Each system can be loaded live inside an interactive 1:1 scale browser frame. To permit cross-origin framing from the showcase without opening security holes, the root `.htaccess` on each system is configured with CSP `frame-ancestors`:

```apache
# Configured in psms, ris, electric, hub, and construction .htaccess:
Header always unset X-Frame-Options
Header unset X-Frame-Options
Header always set Content-Security-Policy "... frame-ancestors 'self' http://localhost:* http://127.0.0.1:* http://172.16.0.183 http://172.16.0.183:* https://*.limaywaterdistrict.gov.ph;"
```

### Apache VirtualHost (`httpd-vhosts.conf`)
```apache
<VirtualHost *:80>
    ServerName showcase.limaywaterdistrict.gov.ph
    DocumentRoot "d:/web/www/showcase"
    <Directory "d:/web/www/showcase/">
        Options +FollowSymLinks -Indexes
        AllowOverride All
        Require all granted
    </Directory>
</VirtualHost>
```

---

## 6. Tech stack & why

| Choice | Why |
|---|---|
| **Vite + React + TypeScript** | Extremely fast static SPA toolchain with instant HMR and dev server proxying. |
| **Self-Hosted PostgreSQL (`showcase`)** | Powered by `LIWAD-SERVER 2` (`liwadDatabase`). No external SaaS limits, zero monthly costs, 100% data ownership. |
| **PHP REST API + JWT** | Lightweight backend running on WAMP Apache. Handles auth, bcrypt passwords, JSONB storage, and WebP uploads. |
| **GSAP + ScrollTrigger** | High-performance scrubbed timelines, text reveal masks, pinned screenshot galleries, and smooth slide transitions. |
| **Lenis** | Smooth inertial scrolling synced with GSAP's ticker. |
| **three.js + @react-three/fiber** | Real-time 3D wireframe core, reactive particle fields, and floor grid that dynamically tint to the active system's accent color. |
| **Offline-First Resilience** | If network connections drop or the server is unreachable, the frontend automatically falls back to bundled `.ts` data files. |

---

## 7. Project layout

```text
liwad-showcase/
├─ api/                          # Self-hosted PHP backend
│  ├─ .env                       # DB credentials & JWT secret
│  ├─ .htaccess                  # Apache routing for API endpoints
│  ├─ config.php                 # PDO PostgreSQL connection & JWT helpers
│  └─ index.php                  # Public summaries, auth, CRUD & upload handlers
├─ index.html
├─ package.json
├─ public/
│  ├─ favicon.svg
│  ├─ projects/                  # Default fallback screenshots
│  └─ _redirects
├─ src/
│  ├─ App.tsx                    # Route definitions, loading gate & page transitions
│  ├─ main.tsx                   # Entry point with basename routing
│  ├─ types.ts                   # TypeScript interfaces (Project, Metric, User, etc.)
│  ├─ components/
│  │  ├─ Audience.tsx            # "Who uses it" cards
│  │  ├─ CardSwap.css            # Card animation styles
│  │  ├─ CardSwap.d.ts           # CardSwap declarations
│  │  ├─ CardSwap.jsx            # Card animation utilities
│  │  ├─ Chars.tsx               # Character reveal animation wrapper
│  │  ├─ Counter.tsx             # Animated tabular numerical counters
│  │  ├─ HeroSwap.tsx            # Hero title swapping
│  │  ├─ Icons.tsx               # SVG icon library & official seal
│  │  ├─ Lightbox.tsx            # Fullscreen screenshot lightbox
│  │  ├─ LiveEmbed.tsx           # Scaled, native 1:1 responsive iframe embedder
│  │  ├─ Nav.tsx                 # Navigation bar with PillTrack
│  │  ├─ PillTrack.tsx           # Sliding glow-pill selector
│  │  ├─ ProjectCard.tsx         # 3D interactive tilt cards
│  │  ├─ Roadmap.tsx             # Timeline milestones & drifting ideas track
│  │  ├─ Scene3D.tsx             # Three.js wireframe canvas
│  │  ├─ ScreenExplorer.tsx      # Filterable screenshot explorer
│  │  ├─ Shot.tsx                # Browser frame container & asset resolver
│  │  ├─ StackPanel.tsx          # Tech badges & connected systems graph
│  │  └─ StatusBadge.tsx         # Live status indicator with pulse animation
│  ├─ context/
│  │  └─ ShowcaseContext.tsx     # State manager: loads PostgreSQL data + live telemetry
│  ├─ data/
│  │  ├─ index.ts                # Auto-registers local system templates
│  │  ├─ site.ts                 # Default branding & presenter config
│  │  └─ projects/               # Local fallback data files (psms, ris, electric, etc.)
│  ├─ lib/
│  │  ├─ deck.ts                 # Dynamic presentation slide generator
│  │  ├─ format.ts               # Metric formatting, compaction & assetUrl resolver
│  │  ├─ gallery.ts              # Screenshot tagging & scroll highlight helpers
│  │  ├─ liveMetrics.ts          # Automated live telemetry fetcher for dashboards
│  │  ├─ motion.ts               # GSAP transition primitives
│  │  ├─ showcaseApi.ts          # Frontend API client for authentication & CRUD
│  │  ├─ scene.ts                # Three.js scene state controller
│  │  └─ smooth.ts               # Lenis smooth scroll provider
│  ├─ pages/
│  │  ├─ Admin.tsx               # Browser CMS editor, account manager & screenshot uploader
│  │  ├─ Home.tsx                # Hero landing page & system directory
│  │  ├─ Present.tsx             # Fullscreen presentation mode
│  │  ├─ ProjectPage.tsx         # Deep-dive scroll presentation for one system
│  │  └─ Systems.tsx             # Searchable, filterable databank
│  └─ styles/
│     ├─ gallery.css             # Screenshot explorer styles
│     └─ global.css              # Design system tokens, typography & admin layouts
├─ tsconfig.json
└─ vite.config.ts                # Local proxy, base path & build settings
```

---

## 8. Registered Systems Summary

| # | System | Category | Source / Backend | Live Domain / LAN |
|---|---|---|---|---|
| 1 | **PSMS** — Property Supplies Management System | Inventory | PostgreSQL + PHP API | `https://psms.limaywaterdistrict.gov.ph` |
| 2 | **RIS** — Request & Issuance System | Inventory & Operations | PostgreSQL + PHP API | `https://ris.limaywaterdistrict.gov.ph` |
| 3 | **Electric Monitoring & PSDS** | Monitoring & Fleet Data | PostgreSQL + PHP API | `https://electric.limaywaterdistrict.gov.ph` |
| 4 | **LIWAD Master Hub** | Executive Dashboard | Cross-system Aggregator | `http://172.16.0.183/hub/hub` *(Office LAN)* |
| 5 | **Construction Orders & Payroll** | Operations & Payroll | PostgreSQL + PHP API | `http://172.16.0.183/construction/` *(Office LAN)* |