# GTA 6 Leonida Companion — Live App Snapshot (`APP_SNAPSHOT.md`)

> **Dynamic Document:** Updated whenever `dataVersion`, unlocked chapters, or verified counts change. Pair this with the static rules in [GEMINI_RULES.md](./GEMINI_RULES.md).

---

## 1. Live Release Metadata

- **Data Version:** `v5.1` *(JSON integer `dataVersion: 6`)*
- **Last Verified Date:** `28 Dis 2026` (`28 Dec 2026`)
- **Game Patch Baseline:** `Patch 1.003.001+`
- **Service Worker Cache:** `leonida-companion-v14`
- **Automated Test Suite:** `26/26` passing (`tests/data.test.mjs`, `tests/state.test.mjs`, `tests/radar.test.mjs`)
- **Unlocked Chapters:** `ch1`, `ch2` *(Weekly Radar scans ONLY unlocked chapters)*

---

## 2. Unlocked Chapters Coverage Breakdown

### Chapter 1 — *Just Like Paradise* (`Mariana County` · UNLOCKED)
- **Missions:** `22` (`#1 Prologue` → `#17 Swamped` [Major] → `#20 Tourist Trap` [PoNR] → `#22 Discharge Time`)
- **Financial Goal (`Prep` tab):** `cap` — `$5,000` BuckMe Family Savings (overflow wiped on Ch 2 entry)
- **Companion Items (`26` in `data/chapters.json`):**
  `macizo_cigar`, `lucia_necklace`, `balcony_meditation`, `lucia_yacht_sunglasses`, `clock_out_lucia`, `lost_drugs_donnie`, `ring_the_bell_cal`, `donnie_revolver` (`1146349`), `donnie_aviators` (`1146347`), `shirley_rum` (`1091987`), `shirley_scooter`, `andy_jacket` (Spoiler `#21`), `assassin_nipper` (`1099321`), `smuggler_gorse` (`1099355`), `gun_nut_sms01` (`1089607` nearby), `mahi_nipper` (`1099297`), `apollo_aggregates` (`1098206`, Patch 1.003), `pelican_valley` (`1099360`, `CLEAVES`), `kenton_treasures`, 5 Jason House Books (`1091821`, `1101562`, `1101561`, `1101563`, `1091829`), `prep_family_savings`, `prep_manual_save`.
- **MapGenie Atlas Overlay (`82` in `data/atlas-overlay.json`):**
  All remaining Mariana Tier 1 discoveries (`Donnie's Knife` `1146348`, `Donnie's Cap` `1146346`, `Mister Mangrove Laird 350` `1115581`, 20+ Mariana unique weapons, offshore `Double Cross Vatra` `1099354`, 6 illegal ops, 14 Curiosities, 6 Landmarks, 5 Sculptures, 13 Books/Swaps, 13 Clothing/Styles/Tattoos) + cross-region **`Conspiracist Type 9`** (`1099359`, `Vice-Dale County / Vice City (Balsero)`, `earliestChapter: "ch1"`, **confirmed** to include free early **`Hauners H-AT` Rocket Launcher / RPG** & grenades via untruncated MapGenie + IGN + RetroBroker).

### Chapter 2 — *Paradise Lost* (`Kelly County` · UNLOCKED)
- **Missions:** `13` (`#1 What's in the Bag?` → `#3 Just Moved In` [Linda rent trap] → `#7 Slam Dunk` [Dr. Bill] → `#8 Breakfast Run` [Play Nurse cutoff] → `#9 Coffee Break` [Major unlock] → `#10 Afternoon Delight` [Branching `2008`] → `#11–#12` Billy side jobs → `#13 Checking Out` [Hard PoNR `$15,000`])
- **Financial Goal (`Prep` tab):** `target` — `$15,000` Move to Vice City (excess cash carries over into Ch 3; BuckMe cap `$100,000` after `#9 Coffee Break`)
- **Companion Items (`42` in `data/chapters.json`):**
  - **Critical / Missables / Branching / Timed:** `ch2_missing_tourists` (`CRITICAL BUG` if finished in early Ch 3 + `Alone`/`Together` branch), `ch2_overnight_charges_linda` (`$900`/`$1,080`), `ch2_girls_trip_vicki`, `ch2_new_look_hair`, `ch2_slam_dunk_dr_bill` (`$1,145`, Spoiler `#7`), `ch2_play_nurse`, `ch2_kyle_strawberry` (`+Permanent Max Stamina`), `ch2_wyman_dominator`, `ch2_three_motel_cats`, `ch2_poolside_weights`, `ch2_ue_mud_club` (`trackable: false`), `ch2_moses_6_cars` (`$18,610+` + Bandito exploit + `2727`), `ch2_one_for_the_road` (Kingpin Bowling active req), `ch2_veteran_hunted` (`Killtelligence SM-69`), `ch2_afternoon_delight` (`2008`, Spoiler `#10`), `ch2_checking_out_ambush` (Spoiler `#13`).
  - **Weapons, Mysteries, False Alarms & Prep:** `ch2_circles_of_hell` (Gellhorn Ave Start House vs North Kelly Campsite + `Hellspawn Comshot 12` `1099358` & Shirt `1099483`), `ch2_ufo_abduction`, `ch2_clunker_556` (`6823`), `ch2_gutterball_moreland` (`0300`), `ch2_couch_potato_357`, `ch2_scrapper_vf5c` (`6969`), `ch2_kolt_vatra`, `ch2_kolt_556`, `ch2_kingfishers_akulus` (`Mariana County / Grassrivers (Pelican Valley)`, `6769`), `ch2_stoner_k17` (`4242`), `ch2_throttler_vero` (`Leonard County / Belville`, `2121`), `ch2_shortstraw_hog_stars`, `ch2_basher_gorse`, `ch2_darknite_drifter` (*Gellhorn Outfitters*), `ch2_jack_sheepe_38`, `ch2_lucia_pool_hairstyle`, `ch2_meditation_kelly`, `ch2_horse_monument` (`7304`), `ch2_stranger_things_cave` (`1091924`), `ch2_church_trucks_glitch` (`PATCHED RISK`), `ch2_arthur_morgan_hat` (`FALSE ALARM`), `ch2_book_help_me` (`NOT HARD-MISSABLE`, backup `1115613`), `ch2_book_wizard_wang` (`DISPUTED`), `ch2_motel_cards_sweep` (`DISPUTED`), `ch2_prep_15k`, `ch2_prep_manual_save`.
- **MapGenie Atlas Overlay (`53` items in `data/atlas-overlay.json`):**
  Remaining 5 Kelly unique weapons (`KVGA-12`, `Explorer's Knife`, `Buntosaurus Bat`, `Convict Kalinga .50`, `EJ's K17`), 3 Contacts (`Moses 1090285` [`allowSharedPin: true`], `Dunk 1090288`, `Pete 1090298`), safe-locked `Ark Royal Quantum - Red` watch (`1099400`) & `Lexi Campbell - Gold` card (`1091881`), 2 Illegal Ops (`Gas Station Meth Front`, `Walker Farm`), 7 Curiosities, 8 Landmarks, 3 Sculptures, 1 fallback Meditation Spot, 11 Magazines/Swaps (`1091833 Drive Shaft 1` confirmed `earliestChapter: "ch3+"`, `accessStatus: "scoop_ch3"` — locked inside Draper Island yellow Scoop container requiring Ch 3 `Cut-Off Tool`), 2 Unique Clothing, 7 Magazine Tattoos, 2 Mag Styles.

---

## 3. Exact Audited Directory Counts (Zero Guessing)

### Safe & Garage Codes Directory (`ch2.safeCodes` = **20 entries**)
- **`14` Numeric Codes (1-tap Copy):** `2008` (Delights), `6823` (Brooks Boatworks), `6969` (La Cascara), `0300` (Kingpin Bowling), `6769` (Sunrise RV Park), `4242` (Big Day Motel #115), `2121` (Farm Fix Meth Lab), `2727` (Vamos '74 Shed), `44017` (Cottonmouth Lake Trailer), `9256` (Leonida Carrier Warehouse · Vice-Dale), `7777` (Nova Auto Junkyard), `7304` (Evergreen Cabin · Post-Ch 2), `120113` (Emancipator Stallion Garage), `360782` (Applesauce Bobcat Garage).
- **`2` Screwdriver:** June Warehouse, Stash House.
- **`1` No Code:** Hog Stars Garage.
- **`3` Random / Mixed:** Avery Pawn / Pawn & Gun (`Random`), Prairie Court House (`Random`), Backroom Weed Front / Manatee / Irons (`None / Random`).
- **Check:** `14 + 2 + 1 + 3 = 20` exact.

### 80 Kelly County Tier 2 Vehicles (`atlas-overlay.json -> vehicleCatalog.ch2` = **80 entries**)
- **`24` `moses_no_tracker`** — `Tracker: None` with verified `costToRegister`, registerable at Moses in Ch 2 (sorted by `Sell − Register` ROI + storage slots in UI; top 5 net-profit flips: *Devil's Rope Gauntlet* `+$13,390`, *Firebug Dominator* `+$4,255`, *Emperor Moses' Sultan* `+$2,200`, *Truth & Justice Caracara* `+$940`, *Smuggler Caracara* `+$305`).
- **`32` `accessible_ch2`** — Breakdown: `6` Moses job vehicles (`1091172–1091187`), `6` land vehicles with `sellValue` & unlisted `costToRegister` (`1091116`, `1091122`, `1091133`, `1111279`, `1111285`, `1115587` — tagged *"scan with WAiNK before keeping"*), and `20` boats/planes/helicopters/bicycles/utility/scooters (`sellValue: null`, `costToRegister: null`).
- **`8` `standard_tracker_ch3`** — `Steal Ch 2 / Register Ch 3` (`1091119`, `1091142`, `1091153`, `1111274`, `1111277`, `1111278`, `1115598`, `1115599`).
- **`5` `scoop_ch3`** — Locked inside Scoop containers until Ch 3 `Cut-Off Tool` (`1115600`, `1115601`, `1115602`, `1115603`, `1115604`; note `1115601`, `1115602`, `1115604` are `Tracker: None` once opened).
- **`4` `key_cloner_ch3`** — Locked until Ch 3 `Key Cloner` (`1115586`, `1115591` Standard Tracker; **`1091144` Infernus & `1111270` Status RSX** have `Tracker: Advanced` → `stealChapter: "ch3+"`, `registerChapter: "ch4"` at Pay 'n' Spray after Randy's Dale Mamba + callback).
- **`7` Wyman's Untowables** — `6` `wyman_scan` (`earliestChapter: "ch2"`) + `1` `angle_grinder_wyman` (`1097626` Reynolds Kit Car 3 — confirmed `earliestChapter: "ch3+"` via Cut-Off Tool in *Meet the Heders Part 2*, Ultimate Edition).
- **Check:** `24 + 32 + 8 + 5 + 4 + 6 + 1 = 80` exact.
- **Offline Reference Exports:** `exports/paket1_kelly_vehicles_FULL.json` & `.csv` are regenerated cleanly from `data/atlas-overlay.json -> vehicleCatalog.ch2` (`null`-normalized, zero typos, zero Scoop double-spaces). The earlier `exports/paket1_kelly_county.json` / `.csv` (203-row combined dump) remains an untouched raw MapGenie snapshot.

---

## 4. Locked Upcoming Chapters (Spoiler-Protected)

- **Chapter 3:** *Tits, Ass, Drug Money* (`Vice-Dale County` — ~25–26 mandatory missions; MapGenie has `42` Vice-Dale unique weapons, `19` illegal ops, `15` Scoop containers).
- **Chapter 4:** *Vice City, Baby* (`Vice-Dale` + `Leonard` + `Lummox` — ~25 mandatory missions).
- **Chapter 5:** *Top of the World, Ma!* (`Finale` — ~7 mandatory missions + offshore cleanup).

---

## 5. Pre-Chapter 3 Backlog (Deferred — Do Not Refactor Before Ch 3)

1. **Single Source of Truth for Vehicle Catalog (`js/ui.js`):** Wire `js/ui.js` to read `vehicleCatalog.ch2` (and future chapter catalogs) directly from `data/atlas-overlay.json` and remove the 4 duplicated summary arrays (`mosesNoTrackerList`, `landNoRegSummary`, `stdStealCh2Summary`, `ch3LockedSummary` — currently `9,596` compact bytes in `chapters.json`) so future MapGenie re-syncs update the UI from a single source of truth.
2. **Public Release Fan Disclaimer:** Add a visible unofficial fan-made Rockstar Games / Take-Two Interactive trademark disclaimer in the UI (e.g., Settings modal footer) before sharing or promoting the app publicly.
