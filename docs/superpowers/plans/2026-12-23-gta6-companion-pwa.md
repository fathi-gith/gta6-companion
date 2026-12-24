# GTA 6 Leonida Companion PWA Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a zero-dependency, offline-first mobile PWA ("GTA 6 Leonida Companion") in Bahasa Melayu with a Leonida Vice Dark UI, 22-mission dynamic Chapter 1 timeline, strict Spoiler Shield, cross-checked community badges, BuckMe `$5,000` tracker, and one-tap external GPS links.

**Architecture:** Pure static ES-module web application (`index.html`, `styles/`, `js/`, `data/chapters.json`, `manifest.webmanifest`, `sw.js`) with zero external runtime dependencies or build step so it loads instantly, works fully offline on Android Chrome ("Add to Home Screen"), and deploys directly to GitHub Pages or Cloudflare Pages. Core state/classification/storage logic lives in pure testable ES modules verified via Node's built-in `node:test` runner, separated cleanly from DOM rendering.

**Tech Stack:** Semantic HTML5 (native `<dialog>`, `<details>`), modern CSS3 (custom properties, `100dvh`, `env(safe-area-inset-*)`, capability-gated hover media queries), Vanilla ES Modules (`type="module"`), Web App Manifest + Service Worker Cache API, Node.js `node:test` for automated unit testing.

**Spec:** `C:\Users\user\.gemini\antigravity\scratch\gta6-companion\docs\superpowers\specs\2026-12-23-gta6-companion-pwa-design.md`

## Global Constraints

- Project root: `C:\Users\user\.gemini\antigravity\scratch\gta6-companion\`
- Zero external runtime dependencies or build tools; static files must run cleanly over any local HTTP server or GitHub Pages.
- Bahasa Melayu UI copy while preserving official English GTA 6 mission, weapon, and location names.
- Strict Spoiler Shield: `#21 Home Sweet Home` (`Andy's "Don't Trip" Jacket`) details must NEVER render in timeline OR search results while `currentMissionOrder < 21` and not explicitly revealed by the user.
- Verified external map URLs only (`https://www.gtabase.com/gta-6/map`, `https://mapgenie.io/grand-theft-auto-6`, `https://www.ign.com/maps/gta-6`); zero fabricated `?locationId=` parameters.
- Mobile-native baseline: `viewport-fit=cover`, `interactive-widget=resizes-content`, `100dvh`, `env(safe-area-inset-*)`, `-webkit-tap-highlight-color: transparent`, `touch-action: manipulation`, `16px` minimum input font size, `@media (hover: hover) and (pointer: fine)` around all `:hover` styles, `overscroll-behavior: none` on root and `contain` on scrollable sheets, `prefers-reduced-motion` support, minimum `44px × 44px` touch targets.
- Leonida Vice Dark palette: `--bg-base: #0B0D14`, `--bg-surface: #131724`, `--bg-elevated: #1B2133`, `--accent-coral: #FF4D8D`, `--accent-cyan: #22D3EE`, `--accent-gold: #F5B841`, `--accent-emerald: #34D399`, `--accent-amber: #F59E0B`.
- All user-supplied text (custom `Nota Sendiri` title, notes, URL) must be HTML-escaped and URL-protocol-validated (`https://` or `http://` only) before rendering to prevent XSS.

## Review Focus

1. **Spoiler leakage via Search:** Searching `"Andy"`, `"Home Sweet Home"`, or `"jacket"` while `currentMissionOrder < 21` must NOT expose masked spoiler text or match hidden spoiler descriptions until explicitly revealed.
2. **Corrupt or schema-mismatched `localStorage` / Import JSON:** Importing invalid JSON, missing required fields, or malicious/oversized payloads must fail gracefully with a clear Bahasa Melayu error message without wiping existing user progress.
3. **BuckMe Family Savings boundary inputs:** Negative numbers, empty string, non-numeric input, `$5,000` exact cap, and `$5,001+` overflow must never produce `NaN` or break the progress bar width.
4. **Cross-tab completion consistency & progress bar accuracy:** Checking a dual-tab item (`Donnie's H&L .38 Revolver`) updates both Tab 1 and Tab 2 from one canonical ID, and advancing the mission pointer from `#16` to `#17` dynamically shifts pre-`Swamped` items to `dah_lepas` without inflating `X / Y` beyond 100%.
5. **Custom item XSS & invalid URLs:** Entering `<script>alert(1)</script>` in custom note title/body or `javascript:alert(1)` in optional map URL must render as inert escaped text and strip/reject non-HTTP(S) links.

---

### Task 1: Chapter 1 Verified Database, PWA Manifest, Icons & Service Worker

**Files:**
- Create: `data/chapters.json`
- Create: `manifest.webmanifest`
- Create: `sw.js`
- Create: `icons/favicon.svg`
- Create: `icons/icon-192.png`
- Create: `icons/icon-512.png`
- Test: `tests/data.test.mjs`

**Interfaces:**
- Produces: `data/chapters.json` with top-level keys `{ schemaVersion, lastVerified, patchBaseline, sources, mapProviders, chapters }`, where `chapters[0]` (`id: "ch1"`) contains `{ id, number, title, unlocked, defaultMissionOrder, missions[22], items[], quickRoute[], carryOver[], preTouristTrap[] }` and `chapters[1]` (`id: "ch2"`) is `{ id: "ch2", number: 2, title: "Paradise Lost", unlocked: false }`.
- Produces: `manifest.webmanifest` and offline-caching `sw.js` referencing all static app assets.

- [ ] **Step 1: Write failing database integrity test in `tests/data.test.mjs`**
  Assert:
  - `schemaVersion === 1`, `mapProviders` contains exact verified URLs for `gtabase`, `mapgenie`, `ign`.
  - Chapter 1 has exactly 22 missions ordered `1..22` (`#1 Prologue`, `#16 Day Release`, `#17 Swamped`, `#18 Don Gone`, `#19 Recalibration`, `#20 Tourist Trap`, `#21 Home Sweet Home`, `#22 Discharge Time`).
  - All `items` have unique `id`, valid `tabs` subset of `["timeline", "loot", "prep"]`, valid `confidence` (`"verified" | "speculation" | "patch"`).
  - `#21 Home Sweet Home` Lucia jacket item has `spoilerSensitive: true`, `availableFrom: 21`, `cutoffType: "during"`, `cutoffMission: 21`, and non-empty `spoilerMaskTitle`.
  - Carry-over matrix has all 8 rows with exact statuses (`KEKAL`, `HANGUS`, `CH 1 SAHAJA`), including store-bought clothes marked `HANGUS`.
  - Dual-tab items (`donnie_revolver`, `donnie_aviators`) include both `"timeline"` and `"loot"` in `tabs`.

- [ ] **Step 2: Run test to verify it fails**
  Run: `node --test tests/data.test.mjs`
  Expected: FAIL (`ENOENT` on `data/chapters.json`).

- [ ] **Step 3: Author `data/chapters.json`, `manifest.webmanifest`, `sw.js`, and Leonida Vice PWA icons (`favicon.svg`, `icon-192.png`, `icon-512.png`)**
  Populate every verified Chapter 1 item from the spec (all missables, 4 unique weapons + `Mahi Nipper .38`, `Apollo Aggregates` with Patch 1.003.000 note, `Pelican Valley Outpost` with copyable `CLEAVES` code & `2×` safe formula, `Kenton's Treasures`, 5 Jason's House Books, `$5,000` BuckMe goal, 8-row Carry-Over matrix, Brian's Mailbox speculation callout, Manual Save & 0-missable-Platinum check, and 5-step 1-Trip Optimal Route). Generate crisp Leonida Vice Dark PNG icons (`192×192`, `512×512`) and SVG favicon.

- [ ] **Step 4: Run test to verify it passes**
  Run: `node --test tests/data.test.mjs`
  Expected: PASS (all assertions green).

---

### Task 2: Pure State Machine, Search, Savings & Storage Engine (TDD)

**Files:**
- Create: `js/state.js`
- Create: `js/storage.js`
- Test: `tests/state.test.mjs`

**Interfaces:**
- Consumes: `data/chapters.json` shape from Task 1.
- Produces from `js/state.js`:
  - `createDefaultUserState(defaultMissionOrder = 16) -> UserState`
  - `classifyTimelineItem(item, currentMissionOrder, revealedSpoilers) -> "buat_sekarang" | "sebelum_lockout" | "spoiler_shield" | "dah_lepas"`
  - `getTimelineBuckets(chapter, userState) -> { buatSekarang, lockoutGroups, spoilerShield, dahLepas }`
  - `getLockoutSummary(chapter, currentMissionOrder) -> Array<{ missionOrder, title, remaining, severity }>`
  - `getChapterProgress(chapter, userState) -> { completed, total, percent }`
  - `evaluateSavings(rawAmount) -> { amount, clampedPercent, status: "empty" | "in_progress" | "optimal" | "overflow", warning }`
  - `searchItems(chapter, userState, query) -> Array<SearchHit>` (strictly hides unrevealed spoiler text)
  - `sanitizeExternalUrl(rawUrl) -> string | null` (only `http:` / `https:`)
  - `escapeHtml(str) -> string`
- Produces from `js/storage.js`:
  - `loadUserState(storage, fallbackMissionOrder) -> UserState`
  - `saveUserState(storage, userState) -> void`
  - `exportBackupJson(userState) -> string`
  - `parseBackupJson(jsonString) -> { ok: true, state: UserState } | { ok: false, error: string }`

- [ ] **Step 1: Write failing unit tests in `tests/state.test.mjs`**
  Cover all spec + Review Focus cases:
  - Classification across `#1`, `#16`, `#17`, `#18`, `#20`, `#21`, `#22` (e.g., at `#16`: `lucia_yacht_sunglasses` is `buat_sekarang`, `lost_drugs` / `clock_out` / `ring_the_bell` are `sebelum_lockout`, `lucia_necklace` / `macizo_cigar` / `balcony_meditation` are `dah_lepas`, `andy_jacket` is `spoiler_shield`; at `#17`: pre-`Swamped` items move to `dah_lepas`; at `#18`: `donnie_revolver` is `buat_sekarang`; at `#21`: `andy_jacket` auto-promotes to `buat_sekarang`).
  - Spoiler Shield reveal/re-hide keeps card in `spoilerShield` when `current < 21` with `isRevealed: true`.
  - Search for `"Andy"` or `"jacket"` at `#16` returns ZERO unmasked hits when unrevealed, and returns the item only after revealing or advancing to `#21`; searching `"CLEAVES"` returns `Pelican Valley Outpost`.
  - Global `X / Y` progress excludes unchecked `dah_lepas`, locked spoilers, non-trackable tips (`kenton_treasures`), and never double-counts dual-tab items (`donnie_revolver`).
  - `evaluateSavings` handles `""`, `"-50"`, `"abc"`, `0`, `3200`, `5000` (`optimal`), `5001` (`overflow` with warning).
  - `sanitizeExternalUrl` allows `https://gtabase.com/...` and rejects `javascript:alert(1)`.
  - `escapeHtml` escapes `<script>&"'`.
  - `loadUserState` recovers safely from corrupt JSON; `parseBackupJson` rejects malformed/invalid schema and round-trips valid state with custom notes.

- [ ] **Step 2: Run test to verify it fails**
  Run: `node --test tests/state.test.mjs`
  Expected: FAIL (`ERR_MODULE_NOT_FOUND`).

- [ ] **Step 3: Implement `js/state.js` and `js/storage.js`**
  Pure ES modules with zero DOM dependencies so every function runs cleanly in both Node tests and browser.

- [ ] **Step 4: Run tests to verify all pass**
  Run: `node --test tests/data.test.mjs tests/state.test.mjs`
  Expected: PASS (100% green).

---

### Task 3: Leonida Vice Dark App Shell & Mobile-Native Styles (`index.html`, `styles/`)

**Files:**
- Create: `index.html`
- Create: `styles/tokens.css`
- Create: `styles/app.css`

**Interfaces:**
- Produces: Semantic HTML shell with `#app-header` (Mission Bar, countdown strip, progress bar, search & settings buttons), `#main-content` (4 tab panels), `#bottom-nav` (4 tabs), native `<dialog id="mission-dialog">`, `<dialog id="search-dialog">`, `<dialog id="confirm-dialog">`, and `#toast-region` (`aria-live="polite"`).
- Produces: Complete Leonida Vice Dark visual tokens and mobile-native styles (`100dvh`, `safe-area-inset-*`, `16px` inputs, gated `:hover`, `:active` press feedback, `prefers-reduced-motion`, crisp card hierarchy, weapon color pills, spoiler blur overlay).

- [ ] **Step 1: Create `index.html` with PWA meta tags, safe-area viewport, theme colors, semantic chrome, and `<dialog>` containers**
- [ ] **Step 2: Create `styles/tokens.css` with exact Leonida Vice Dark design tokens, typography scale, spacing, radii, and motion curves**
- [ ] **Step 3: Create `styles/app.css` implementing mobile-first layout, sticky Mission Bar, bottom tab bar, interactive checklist cards, weapon color badges, collapsible `<details>`, BuckMe savings bar, Carry-Over matrix, custom note form, and native `<dialog>` bottom sheets**

---

### Task 4: Interactive UI Renderer & App Controller (`js/ui.js`, `js/app.js`)

**Files:**
- Create: `js/ui.js`
- Create: `js/app.js`

**Interfaces:**
- Consumes: `js/state.js`, `js/storage.js`, `data/chapters.json`, and DOM hooks in `index.html`.
- Produces: Full interactive SPA/PWA controller supporting:
  - Tab switching (`Garis Masa`, `Loot & Peta`, `Persediaan`, `Nota`)
  - Mission Picker bottom sheet (`#1`–`#22` with lockout indicators)
  - One-tap checkbox toggling (synced across tabs via canonical ID) + `"Sembunyi Selesai"` filter toggle
  - Spoiler Shield reveal / re-hide toggle
  - Tab 2 Loot category filters (`Semua`, `Senjata Unik`, `Loot & Stash`, `Misteri`, `Belum Selesai`), collapsible 1-Trip Optimal Route, GPS external links (`GTABase`, `MapGenie`, `IGN`), and one-tap copy button for `CLEAVES`
  - Tab 3 5 Books checklist, live BuckMe `$5,000` interactive input/slider + overflow alert, 8-row Carry-Over matrix + Brian's Mailbox speculation card, Pre-`Tourist Trap` Manual Save & 0-missable-Platinum check
  - Tab 4 Custom `Nota Sendiri` create/delete form (with XSS escaping & URL validation), Export/Import JSON backup, Reset progress confirmation `<dialog>`, and Database Metadata card
  - Global Search `<dialog>` modal with live filtering (spoiler-safe!)
  - Offline Service Worker registration + subtle toast notifications

- [ ] **Step 1: Implement `js/ui.js` with clean, XSS-safe rendering functions for header, all 4 tabs, Mission Picker sheet, and Search results**
- [ ] **Step 2: Implement `js/app.js` wiring data fetch, state persistence, event delegation, clipboard copy (`CLEAVES`), `<dialog>` light-dismiss handling, JSON file export/import, and Service Worker registration**

---

### Task 5: Automated & Live Mobile Browser Verification

**Files:**
- Verify all files in `C:\Users\user\.gemini\antigravity\scratch\gta6-companion\`

- [ ] **Step 1: Run full unit test suite**
  Run: `node --test tests/data.test.mjs tests/state.test.mjs`
  Expected: 100% PASS with zero warnings or errors.
- [ ] **Step 2: Start local static HTTP server and verify live app in mobile viewport (`390×844`)**
  Verify visually and functionally:
  - Initial load at `#16 Day Release` shows `Cermin Mata Khas Lucia` in `Buat Sekarang`, `Swamped`/`Don Gone`/`Tourist Trap` items in `Sebelum Lockout`, `#21 Home Sweet Home` strictly masked in `Spoiler Shield`, and `Dah Lepas (3)` collapsed.
  - Switching mission to `#17 Swamped` updates countdown & moves pre-`Swamped` items to `Dah Lepas`.
  - Searching `"Andy"` at `#16` leaks zero spoilers; searching `"CLEAVES"` finds `Pelican Valley Outpost`.
  - Tab 2 GPS links point to verified GTABase / MapGenie / IGN URLs; copy button copies `CLEAVES`.
  - Tab 3 BuckMe input triggers red/amber overflow warning at `5500` and emerald optimal state at `5000`.
  - Tab 4 adds a custom note, persists across reload, and exports valid JSON.
  - Zero console errors, zero horizontal overflow at `390px` width, valid `manifest.webmanifest` & `sw.js`.
