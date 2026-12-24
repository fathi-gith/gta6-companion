# Design Spec: GTA 6 Leonida Companion PWA

**Date:** 2026-12-23
**Status:** Draft (Pending User Approval)
**Location:** `C:\Users\user\.gemini\antigravity\scratch\gta6-companion\`
**Language:** Bahasa Melayu UI & notes (retaining official English GTA 6 mission, weapon, and location names for instant in-game recognition)

---

## 1. Intent & Why

Build a personal, mobile-first **GTA 6 Play-Along Companion PWA** that sits beside the player's TV/console on Android (via Chrome → *Add to Home Screen*). Unlike static guide articles (IGN, PowerPyx) that risk spoiling upcoming story missions or carry outdated early-launch advice, and unlike map trackers (MapGenie) that organize by geography and gate tracking behind a paywall, this app acts as a **chronological, spoiler-shielded mission radar** backed by cross-checked community data and one-tap external GPS links.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
1. **Mission-Aware Timeline & Automatic Spoiler Shield:** Player selects their current story mission (from all 22 chronological missions in Chapter 1: *Just Like Paradise*, defaulting to `#16 Day Release`). The app dynamically classifies items into **Buat Sekarang**, **Sebelum Lockout**, **Spoiler Shield (Locked)**, and **Dah Lepas (Collapsed)**.
2. **Cross-Checked Truth & Patch Awareness:** Every item displays verification status (`Disahkan`, `Spekulasi / Konflik`, `Nota Patch`) so conflicting guides (e.g., Ch 1 clothing loss, Brian's mailbox trick, Patch 1.003.000 Apollo Aggregates respawn removal) are surfaced transparently.
3. **One-Tap External GPS Without Reinventing Maps:** Every location-based item provides clean deep-links to **GTABase Map** (free community favorite), **MapGenie**, and **IGN Interactive Map**.
4. **Complete Chapter 1 Readiness Tools:** Dedicated views for Weapon Color System (`Kuning`/`Biru`/`Putih`), Loot & One-Trip Route, 5 Jason's House Books, `$5,000` BuckMe Family Savings interactive tracker, Carry-Over Matrix, and Pre-`Tourist Trap` Manual Save checklist.
5. **Offline-First & Easy Future Updates:** Zero backend, zero ads, zero paywalls. All game data lives in structured JSON (`data/chapters.json`) so Chapter 2+ can be appended cleanly later. Progress and custom user items persist in `localStorage` with JSON Export/Import backup.
6. **Leonida Vice Dark Aesthetic:** Deep obsidian dark UI tuned for dark-room console play, accented with restrained Vice Coral Pink, Leonida Cyan, and Unique Weapon Gold.

### Non-Goals
- Rebuilding an interactive HD Leonida map with custom pan/zoom pins from scratch.
- Live automated scraping of Reddit, IGN, or MapGenie (Reddit shut down public RSS on Nov 13, 2026 and closed public API registration on Oct 31, 2026; automated scraping also leaks spoilers and hoaxes).
- User authentication or cloud-sync backend (Approach B rejected by user).

### Anti-Goals (Failure Conditions)
- **Zero Spoilers Ahead of Current Mission:** Plot-sensitive missables in future missions (specifically the highly missable Lucia jacket in `#21 Home Sweet Home` and any Chapter 2+ plot details) must NEVER reveal spoiler text while the player's mission pointer is earlier, unless the user explicitly taps a "Dedah Spoiler" confirmation toggle.
- **No Fabricated Map Pin IDs:** Never invent fake `?locationId=` parameters for MapGenie/IGN; link to verified GTA 6 map URLs (GTABase `/gta-6/map`, MapGenie GTA 6 map, IGN GTA 6 map) with clear landmark search hints in-card.
- **No Eye-Strain Neon Slop:** Keep dark surfaces calm and high-contrast; reserve coral/cyan glows strictly for active states, alerts, and key indicators.

---

## 3. Approaches Considered

| Approach | Summary | Trade-off | Decision |
| --- | --- | --- | --- |
| **A. Offline-First Static PWA + JSON Data** | Pure static web app (`index.html`, modular ES modules, CSS, `data/chapters.json`, `manifest.webmanifest`, `sw.js`). Hosted free on GitHub Pages / Cloudflare Pages. | Progress lives in local browser storage (requires Export/Import JSON to move devices). | **Selected** — zero cost, instant load, true offline PWA, effortless Chapter 2 JSON updates. |
| **B. PWA + Cloud Sync (Supabase/Firebase)** | Same frontend backed by cloud DB + auth for multi-device sync. | Requires external account setup, auth flow, and maintenance overhead for a solo companion app. | Rejected by user. |
| **C. Custom HD Map Clone + Live Scraper** | Self-hosted map tiles + automated community scrapers. | Reinventing GTABase/MapGenie; blocked by Reddit/Cloudflare; high risk of spoilers and unverified hoaxes. | Rejected. |

---

## 4. Information Architecture, Data Schema & Screen Design

### Complete Chapter 1 Mission List (`Just Like Paradise` — 22 Missions)
Exact chronological order verified across GamesRadar, IGN, Red Bull, and MetaForge:
1. `Prologue`
2. `Gone Fishing`
3. `Gear Up` *(opens Chuck's Tackle & Shot — `Mahi Nipper .38`)*
4. `Just A Scratch`
5. `Lab Fees`
6. `Unwanted Attention`
7. `Pipework` *(`Macizo Cigar` at Mandy's house)*
8. `Hey Arnold!`
9. `Island Dreams`
10. `Feng Shui`
11. `Coming Home` *(cutoff for `Lucia's Necklace`)*
12. `Buck Me`
13. `Clean Up After Donnie`
14. `Down to Earth` *(Balcony Meditation after this — confirmed NOT required for Platinum)*
15. `Clear Skies`
16. `Day Release` *(default user position — Lucia's Yacht Sunglasses)*
17. `Swamped` *(⚡ Lockout 1: Donnie's drug drop-off closes; best cutoff for `Ring the Bell!` & `Clock Out`)*
18. `Don Gone` *(auto-starts after `Swamped` — `Donnie's H&L .38 Revolver` & `Donnie's Aviator Sunglasses`)*
19. `Recalibration` *(best moment to make Manual Backup Save)*
20. `Tourist Trap` *(🚨 Point of No Return — labeled "Take Up Mattia's Offer"; locks directly into `#21` → `#22` with zero free roam)*
21. `Home Sweet Home` *(🔒 Spoiler-shielded highly missable Lucia jacket)*
22. `Discharge Time` *(ends Chapter 1 → transitions into Chapter 2: `Paradise Lost`)*

### Canonical Data Model & State Machine Rules *(Designer Calls)*
1. **Single Canonical `items[]` Array:** Every trackable checklist item has a single unique `id` and a `tabs: string[]` projection (e.g., `Donnie's H&L .38 Revolver` has `tabs: ["timeline", "loot"]`), so checking it off in Tab 1 automatically marks it completed in Tab 2 with zero double-counting. The v1 catalog contains the full researched Chapter 1 dataset listed in this spec.
2. **Mission Pointer Semantics:** Selecting Mission `#N` means *"I am currently playing / about to play Mission `#N`."*
3. **Timeline Classification Rules (`js/state.js`):**
   Each timeline item defines `availableFrom` (mission number), `cutoffType` (`"during"` or `"before"`), `cutoffMission` (mission number), and optional `spoilerSensitive: boolean`:
   - **`dah_lepas` (Past — Collapsed):**
     - `cutoffType === "during"` and `current > cutoffMission`, OR
     - `cutoffType === "before"` and `current >= cutoffMission`.
   - **`spoiler_shield` (Future Plot-Sensitive):**
     - `spoilerSensitive === true` and `current < availableFrom`.
     - Masked by default (shows only mission number & spoiler-free label). When the user taps `"Dedah Butiran"`, its ID is saved in `revealedSpoilers` and the card unmasks **in place** with a `"Sorok Semula"` toggle so layout never jumps unexpectedly. When `current >= availableFrom`, it automatically promotes into `buat_sekarang`.
   - **`buat_sekarang` (Active Right Now):**
     - `cutoffType === "during"` and `current === cutoffMission`.
   - **`sebelum_lockout` (Upcoming Before Cutoff):**
     - All remaining non-past, non-spoiler-shielded items, grouped chronologically by their `cutoffMission` milestone (`Sebelum #17 Swamped`, `Semasa #18 Don Gone`, `Sebelum #20 Tourist Trap`).
   - **Completed Items:** Remain in their bucket with emerald check + subtle muted styling, paired with a `"Sembunyi Selesai"` filter pill at the top of Tabs 1 & 2.
4. **Global Progress Bar (`X / Y selesai`):**
   - Counts canonical Chapter 1 items where `trackable === true`, excluding items currently in `dah_lepas` (unless already checked by user), locked `spoiler_shield` items (until unlocked), and pure informational advice items (`trackable: false`, e.g., `Kenton's Treasures`). Includes Tab 3 actionable items (5 Books, `$5,000` BuckMe target achieved, Manual Save). Custom `Nota Sendiri` items are tracked separately so official Chapter 1 completion remains accurate.
5. **Verified External Map Links:**
   - Stored in a shared `mapProviders` config inside `data/chapters.json` (zero fabricated pin IDs):
     - **GTABase Map:** `https://www.gtabase.com/gta-6/map`
     - **MapGenie:** `https://mapgenie.io/grand-theft-auto-6`
     - **IGN Map:** `https://www.ign.com/maps/gta-6`
   - Each location card pairs these verified links with a concise `mapHint` landmark string (and supports optional future per-item override URLs).

### Verified Copy for Spoiler-Shielded & Conflicting Domain Items
- **`#21 Home Sweet Home` (`Andy's "Don't Trip" Jacket` — stored behind `spoilerSensitive: true`):**
  - *Spoiler-free masked title:* `🔒 Item Pakaian Unik Lucia (Sangat Missable) · Misi #21 Home Sweet Home`
  - *Revealed instructions (when `current >= 21` or user taps `"Dedah Butiran"`):* Semasa keluar dari rumah yang terbakar, menyelinap keluar tanpa dikesan polis, telefon **Andy** melalui telefon bimbit, dan sampai ke kereta *station wagon* dia tanpa kantoi. Dia akan pandu Lucia melepasi sekatan ke hospital dan hadiahkan **Andy's Jacket ("Don't Trip")** — jika terus lari atau terlepas panggilan, item ini hilang selamanya.
- **Carry-Over Matrix (Exact Per-Row Statuses):**
  1. `BuckMe Family Savings` → **`KEKAL`** (had tepat `$5,000`; lebihan atas `$5,000` hangus dan tak boleh dikeluarkan)
  2. `Duit poket, baki checking BuckMe, stash lantai buatan sendiri` → **`HANGUS`** (had baki *checking* Ch 1 ialah `$15,000`, jualan besar boleh jadi *pending* sampai buat ruang)
  3. `Senjata Ammu-Nation (Biru) & attachments, senjata unik (Kuning), tatu` → **`KEKAL`** (fokus belanja pada pistol/SMG untuk dalam kereta, *suppressor*, *extended mags*, tatu)
  4. `Hubungan Lucia, pilihan Criminal Profile, kad koleksi` → **`KEKAL`** (tercatat dalam *Progress → Collections*)
  5. `Baju biasa dibeli di kedai` → **`HANGUS`** (**⚠️ Pembetulan Reddit:** almari Ch 1 terbakar/kosong di Ch 2; sesetengah panduan awal IGN/PowerPyx tersilap suruh beli baju)
  6. `Kereta Ganado Jason (+ mod)` → **`HANGUS`** (jangan ubah suai kereta di Ch 1)
  7. `Rumah Jason & pembaikan (repairs)` → **`HANGUS`** (jangan bazir duit baiki rumah)
  8. `Ekstra Ultimate Edition (Dinka Enduro, Crest Kayak, Ganado Retro Build)` → **`CH 1 SAHAJA`** (Retro Build boleh pasang percuma di *Coastal Auto Care*, Key Lento sebelum `Tourist Trap`)
- **Trik *Mailbox* Brian (`⚠️ Spekulasi Berisiko`):**
  - Sebahagian pemain Reddit (21 Dis 2026) mendakwa jika bayaran *lockup* Brian dibiarkan dalam peti surat (*mailbox*) tanpa diambil, ia masih boleh dikutip dalam Chapter 2. Namun panduan *Output Lag* menasihati supaya kutip terus sebelum `Tourist Trap`. App menandakan ini sebagai spekulasi berisiko — langkah paling selamat kekal kunci `$5,000` dalam *Family Savings* dan tukar lebihan kepada senjata kekal/tatu.

### Global Persistent Chrome
1. **Top Mission Bar (Sticky):**
   - Chapter badge (`CH 1 · JUST LIKE PARADISE`) + **Mission Picker button** showing current mission (`#16 Day Release ▾`). Tapping opens a clean bottom sheet / modal listing all 22 Chapter 1 missions with lockout markers (`⚡ Swamped`, `🚨 Tourist Trap — Point of No Return`).
   - **Lockout Countdown Strip:** Dynamic status pill showing remaining missions until the next cutoff (e.g., `1 misi → Swamped · 4 misi → Tourist Trap`) + thin Chapter 1 checklist completion bar (`X / Y selesai`).
   - Quick icon buttons: **Search (`🔍`)** (instant modal filter across all unlocked items, codes like `CLEAVES`, and rules) and **Backup/Settings (`⚙️`)**.
2. **Bottom Navigation Bar (4 Tabs, thumb-friendly, safe-area padded):**
   - `Garis Masa` (Timeline & Missables)
   - `Loot & Peta` (Unique Weapons, Stashes, Secrets & One-Trip Route)
   - `Persediaan` (5 Books, `$5,000` BuckMe Tracker, Carry-Over & Manual Save)
   - `Nota` (Custom User Items, Backup/Restore, Data Version Info)

### Tab 1: `Garis Masa` (Dynamic Mission Timeline)
Items dynamically bucket themselves whenever the player changes their current mission index (`currentMissionOrder`, default `16` for `Day Release`):
1. **🔴 Buat Sekarang** (`availableFrom <= current && cutoff == current`):
   - At `#16 Day Release`: **Cermin Mata Khas Lucia** (dek tengah *yacht* selepas pilih pakaian, borak pasangan tepi pagar menghala tangga bawah — peluang tunggal).
2. **🟠 Sebelum Lockout Seterusnya** (grouped by cutoff milestone, sorted chronologically):
   - *Selepas `Day Release` / Sebelum `Swamped` (`#17`):*
     - `Clock Out` (terima panggilan Lucia habis kerja awal, jemput di *Key Lento Community Center* sebelum 4:00 PM **dengan kereta**; laporan komuniti kata perlu hubungan *Crazy in Love* 3/4 hati).
     - `Find the Lost Drugs` (8 pickup merentas 4 zon — jual terus kepada **Donnie** sebelum `Swamped` untuk bayaran lebih tinggi sebelum *drop-off* ditutup).
     - `Ring the Bell!` (balas teks Cal, singgah *The Rusty Anchor*, jangan tolak 2×, hantar balik rumah → buka **White Rusty Anchor T-Shirt & Cap**).
   - *Semasa `Don Gone` (`#18`, auto-mula selepas `Swamped`):*
     - **`Donnie's H&L .38 Revolver`** (buka bonet kereta Donnie sebelum musnahkan — unik 6-peluru, *missable*).
     - **`Donnie's Aviator Sunglasses`** (bilik air dalam treler Donnie — **wajib singgah *wardrobe*** selepas ambil supaya kekal daftar dalam *outfit*).
   - *Sebelum `Tourist Trap` (`#20`, muncul sebagai "Take Up Mattia's Offer" selepas `#19 Recalibration`):*
     - `Get Shirley's Rum` (bonus *Focus* + *stash* tersembunyi `~$1,300` di sangkar burung kakak tua belakang kedai arak).
     - `Steal the Scooter` (curi skuter mobiliti Peggy → akses pinjam kereta *Penumbra* merah jambu milik Shirley sepanjang Ch 1).
     - Semakan 5 Buku Rumah Jason, `$5,000` Family Savings & Manual Save (linked shortcut to `Persediaan` tab).
3. **🔒 Spoiler Shield (Misi Hadapan):**
   - Items tied to missions strictly after `currentMissionOrder` with `spoilerSensitive: true` — specifically the **highly missable Lucia clothing item in `#21 Home Sweet Home`** (Andy's "Don't Trip" Jacket).
   - While `currentMissionOrder < 21`, the card shows only: `🔒 Item Pakaian Lucia (Sangat Missable) · Misi #21 Home Sweet Home` with a warning and a manual `"Dedah Butiran"` button (or auto-reveals once player advances mission pointer to `#21`).
   - Also displays a locked preview card for `Chapter 2: Paradise Lost 🔒` (ready for future `chapters.json` expansion).
4. **⚪ Dah Lepas — Jangan Stres (Collapsed Accordion by default):**
   - `Lucia's Necklace` (`$475` di *The Siren's Chest*, sebelum `#11 Coming Home`).
   - `Macizo Cigar` di rumah Mandy (`#7 Pipework`).
   - `Meditasi Balkoni Bersama Lucia` (selepas `#14 Down to Earth`) — marked with **`✅ Pembetulan Komuniti`**: tidak wajib untuk trofi *Positive Mental Attitude* / *Platinum*.

### Tab 2: `Loot & Peta` (Weapons, Big Stashes, Mysteries & Route)
- **Compact Weapon Color Key Bar:**
  - 🟡 **Kuning (Unik):** Kekal selamanya untuk Jason & Lucia walaupun terlepas/tukar.
  - 🔵 **Biru (Kedai):** Kekal.
  - ⚪ **Putih (Musuh):** Hilang jika jatuh / *wasted* / *busted*.
- **Filter Chips:** `Semua`, `Senjata Unik`, `Loot & Stash`, `Misteri`, `Belum Selesai`.
- **Collapsible "Laluan Pusingan Pantas (1 Trip)" Card:** Ordered optimal route before `Swamped`:
  1. Key Lento (Rumah bertiang selatan *The Rusty Anchor* malam → `Gun Nut SMS-01` + peti besi)
  2. Permit Keys Selatan (bangkai bot kayu pantai → `Assassin Nipper .38`)
  3. Permit Keys Utara (bangkai bot *La Polilla Negra* → `Smuggler Gorse 425`)
  4. Timur Hamlet (`Apollo Aggregates` — guna van putih Apollo muat **10 beg**, ambil kokain, *marked bills*, kad `Leroy Rook (Silver)` `~$6,000` di *pawn shop*)
  5. Balik jual dadah kepada **Donnie** sebelum mula `#17 Swamped`.
- **Rich Item Cards:**
  - `Assassin Nipper .38` (🟡 Unik · Pistol berpenyenyap — sangat berguna untuk Lucia awal Ch 2)
  - `Smuggler Gorse 425` (🟡 Unik · Shotgun *stubby*)
  - `Gun Nut SMS-01` (🟡 Unik · Sniper rifle + 6 senjata lain & peti besi; *spawn* malam, ada lokasi ganti Key Lento / Watson Bay)
  - `Mahi Nipper .38` (🟡/🔵 Varian unik di *Chuck's Tackle & Shot* sejak `Gear Up` / bonus *Ultimate Edition*)
  - `Gudang Apollo Aggregates` (**🔧 Patch 1.003.000:** tidak *respawn* lagi — sapu bersih lawatan pertama!)
  - `Pelican Valley Outpost` (*Gullet Marsh* — tidak *missable*; butang salin kod **`CLEAVES`**, formula peti besi `2× nombor eksperimen berjaya`, amaran buaya & QTE *giant mutant crab*)
  - `Kenton's Treasures / Shipwrecks` (**Tip:** Jangan kelam-kabut — simpan/tunggu Ch 2 sebab Kenton bayar jauh lebih tinggi!)
  - Every location card includes compact GPS pills: `GTABase Map ↗`, `MapGenie ↗`, `IGN Map ↗` (opening in new tab).

### Tab 3: `Persediaan` (Books, Money `$5,000` Tracker & Carry-Over)
1. **5 Buku Wajib Baca di Rumah Jason (Sebelum `Tourist Trap`):**
   - Checkboxes with exact room locations: `Off the Hook` (bangsal alatan bawah rumah → tanda 5 spot memancing, *missable*), `Lethal by Design` (meja bulat ruang tamu, *missable*), `Orca: A Whole Different Animal` (meja tepi tingkap timur ruang tamu), `Ashes of Glory` (meja tepi katil), `Body Copy` (dek belakang dekat peralatan senaman).
2. **Penjejak `BuckMe Family Savings` (`$0` – `$5,000`):**
   - Interactive input + progress bar capped at `$5,000`.
   - Instant warning if user types `> 5000` (*"Lebihan atas $5,000 akan hangus dan tak boleh dikeluarkan!"*) and reminder about the `$15,000` Ch 1 checking cap (*pending* sales).
3. **Jadual *Carry Over* (Ch 1 → Ch 2):**
   - Clear status pills (`KEKAL`, `HANGUS`, `CH 1 SAHAJA`) covering Family Savings, Pocket/Checking/Floor Stash, Ammu-Nation & Unique Weapons + Tattoos, Lucia Relationship/Criminal Profile/Collections, Store-Bought Clothes (**⚠️ Disahkan Reddit: HANGUS**, membetulkan panduan lama), `Ganado` Car + House Repairs, and Ultimate Edition extras (`Dinka Enduro`, `Crest Kayak`, `Ganado Retro Build` di *Coastal Auto Care*).
   - Callout box for **Trik *Mailbox* Brian** tagged `⚠️ Spekulasi Berisiko` (Reddit 21 Dis 2026 vs Output Lag).
4. **Senarai Semak Pra-`Tourist Trap` (Manual Save & Trofi):**
   - Checkbox: Buat *Manual Save* berasingan (guna 1 daripada 15 slot; tiada *mission replay*).
   - Amaran: Jangan guna *cheat code* (matikan trofi & fungsi *save*).
   - Peringatan tenang: **0 trofi *missable* untuk Platinum** (disahkan PowerPyx & komuniti).

### Tab 4: `Nota` (Custom Items, Search & Backup)
- **Tambah Item / Nota Sendiri:** Form to add custom discoveries (Title, Target Tab: `Garis Masa` / `Loot & Peta` / `Nota Sahaja`, optional Mission Cutoff Window, Notes, optional Map URL) stored locally and rendered alongside official items with a `Nota Sendiri` badge (deletable).
- **Backup & Restore:** `Muat Turun Backup (.json)`, `Import Backup (.json)`, `Reset Progres`.
- **Status Database:** Displays schema version, data verification date (`23 Dis 2026`), patch baseline (`Patch 1.003.000+`), and sources (`IGN, PowerPyx, GTABase, Output Lag, ESO, ConquestCapped, Reddit`).

---

## 5. Visual Design & Mobile-Native Details (Leonida Vice Dark)

- **Palette:**
  - `--bg-base: #0B0D14` (deep midnight asphalt)
  - `--bg-surface: #131724` (card background)
  - `--bg-elevated: #1B2133` (sheets, active pills)
  - `--border-subtle: rgba(255, 255, 255, 0.08)`
  - `--text-primary: #F3F5F9`, `--text-secondary: #9CA6BC`, `--text-muted: #69748C`
  - `--accent-coral: #FF4D8D` (Vice coral pink — active nav, critical lockouts)
  - `--accent-cyan: #22D3EE` (Leonida cyan — GPS links, timeline highlights)
  - `--accent-gold: #F5B841` (Unique weapons, `$5,000` savings)
  - `--accent-emerald: #34D399` (Completed, verified badges)
  - `--accent-amber: #F59E0B` (Speculation / patch warnings)
- **Mobile Polish:**
  - `100dvh` layout, `env(safe-area-inset-top)` & `env(safe-area-inset-bottom)` for Android notches/gesture bars.
  - Touch targets minimum `44px × 44px`, `-webkit-tap-highlight-color: transparent`, `overscroll-behavior-y: contain`.
  - `prefers-reduced-motion` support; crisp typography with `font-variant-numeric: tabular-nums`.
  - PWA installability: `manifest.webmanifest` (`display: standalone`, `theme_color: #0B0D14`, `background_color: #0B0D14`, custom SVG/PNG Vice-themed app icons) + `sw.js` (stale-while-revalidate / cache-first static assets for full offline operation).

---

## 6. Technical Architecture & File Structure (Builder Calls)

Zero-dependency static web project (no build step required — runs on any static server, deploys straight to GitHub Pages / Cloudflare Pages, and keeps `data/chapters.json` dead simple to update):

```text
gta6-companion/
├── index.html                  # App shell, PWA meta tags, semantic layout
├── manifest.webmanifest        # Android PWA install manifest
├── sw.js                       # Offline service worker (versioned cache)
├── icons/
│   ├── icon-192.png            # Generated app icon (Leonida Vice monogram)
│   ├── icon-512.png            # Maskable/high-res PWA icon
│   └── favicon.svg
├── styles/
│   ├── tokens.css              # Leonida Vice Dark CSS variables & typography
│   └── app.css                 # Mobile-first layout, cards, sheets, animations
├── data/
│   └── chapters.json           # Versioned Chapter 1 database (+ Ch 2 locked stub)
├── js/
│   ├── state.js                # Pure logic: timeline bucketing, spoiler shield, progress, search
│   ├── storage.js              # localStorage persistence + Export/Import JSON validation
│   ├── ui.js                   # DOM rendering for all 4 tabs, mission picker, search modal
│   └── app.js                  # Entry point, event delegation, SW registration, toast feedback
└── tests/
    └── state.test.mjs          # Node built-in test runner (`node --test`) verifying timeline, spoiler shield, & storage logic
```

### Verification Plan
1. Unit tests (`node --test tests/state.test.mjs`) confirming:
   - Mission timeline classification at `#1 Prologue`, `#16 Day Release`, `#17 Swamped`, `#18 Don Gone`, `#20 Tourist Trap`, `#21 Home Sweet Home`.
   - Spoiler Shield strictly hides `#21 Home Sweet Home` details when `currentMissionOrder < 21` unless explicitly revealed.
   - BuckMe savings cap alert triggers above `$5,000`.
   - Custom item CRUD + JSON Export/Import round-trip.
2. Live browser verification on mobile viewport (`390×844` Android size) inspecting all 4 tabs, mission switcher, spoiler shield reveal, copy-code (`CLEAVES`), search modal, and PWA manifest/SW registration with zero console errors.
