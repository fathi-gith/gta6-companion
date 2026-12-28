import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { localizeChapter, localizeDbMetadata, t } from '../js/i18n.js';

import {
  createDefaultUserState,
  getActiveChapter,
  switchActiveChapter,
  toggleMissionDone,
  markMissionsBeforeDone,
  filterMissions,
  classifyTimelineItem,
  getTimelineBuckets,
  getLockoutSummary,
  getChapterProgress,
  evaluateSavings,
  searchItems,
  sanitizeExternalUrl,
  buildMapEmbedUrl,
  isItemNew,
  getUnseenUpdateSummary,
  escapeHtml
} from '../js/state.js';

import {
  loadUserState,
  saveUserState,
  exportBackupJson,
  parseBackupJson
} from '../js/storage.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const db = JSON.parse(readFileSync(resolve(__dirname, '../data/chapters.json'), 'utf8'));
const enPack = JSON.parse(readFileSync(resolve(__dirname, '../data/chapters-en.json'), 'utf8'));
const ch1 = db.chapters[0];

test('Timeline classification at default mission #16 Day Release', () => {
  const state = createDefaultUserState(16);
  const buckets = getTimelineBuckets(ch1, state);

  assert.ok(buckets.buatSekarang.some((i) => i.id === 'lucia_yacht_sunglasses'));

  const lockoutIds = buckets.lockoutGroups.flatMap((g) => g.items.map((i) => i.id));
  assert.ok(lockoutIds.includes('clock_out_lucia'));
  assert.ok(lockoutIds.includes('lost_drugs_donnie'));
  assert.ok(lockoutIds.includes('ring_the_bell_cal'));
  assert.ok(lockoutIds.includes('donnie_revolver'));
  assert.ok(lockoutIds.includes('donnie_aviators'));
  assert.ok(lockoutIds.includes('shirley_rum'));
  assert.ok(lockoutIds.includes('shirley_scooter'));

  assert.deepEqual(
    buckets.spoilerShield.map((i) => i.id),
    ['andy_jacket']
  );
  assert.equal(buckets.spoilerShield[0].isRevealed, false);

  const pastIds = buckets.dahLepas.map((i) => i.id);
  assert.ok(pastIds.includes('macizo_cigar'));
  assert.ok(pastIds.includes('lucia_necklace'));
  assert.ok(pastIds.includes('balcony_meditation'));
});

test('Timeline classification shifts accurately at #17 Swamped, #18 Don Gone, #20 Tourist Trap, #21 Home Sweet Home', () => {
  // #17 Swamped: pre-Swamped items become dah_lepas
  const s17 = createDefaultUserState(17);
  const b17 = getTimelineBuckets(ch1, s17);
  const past17 = b17.dahLepas.map((i) => i.id);
  assert.ok(past17.includes('lucia_yacht_sunglasses'));
  assert.ok(past17.includes('lost_drugs_donnie'));
  assert.ok(past17.includes('clock_out_lucia'));
  assert.ok(past17.includes('ring_the_bell_cal'));

  // #18 Don Gone: Donnie items move to buat_sekarang
  const s18 = createDefaultUserState(18);
  const b18 = getTimelineBuckets(ch1, s18);
  assert.ok(b18.buatSekarang.some((i) => i.id === 'donnie_aviators'));
  assert.ok(b18.buatSekarang.some((i) => i.id === 'donnie_revolver'));

  // #20 Tourist Trap: Shirley errands move to dah_lepas; #21 still spoiler-shielded
  const s20 = createDefaultUserState(20);
  const b20 = getTimelineBuckets(ch1, s20);
  assert.ok(b20.dahLepas.some((i) => i.id === 'shirley_rum'));
  assert.ok(b20.spoilerShield.some((i) => i.id === 'andy_jacket'));

  // #21 Home Sweet Home: andy_jacket auto-promotes to buat_sekarang
  const s21 = createDefaultUserState(21);
  const b21 = getTimelineBuckets(ch1, s21);
  assert.ok(b21.buatSekarang.some((i) => i.id === 'andy_jacket'));
  assert.equal(b21.spoilerShield.some((i) => i.id === 'andy_jacket'), false);
});

test('Manual spoiler reveal stays inside spoilerShield until mission #21', () => {
  const state = createDefaultUserState(16);
  state.revealedSpoilers = ['andy_jacket'];
  const buckets = getTimelineBuckets(ch1, state);
  assert.equal(buckets.spoilerShield.length, 1);
  assert.equal(buckets.spoilerShield[0].id, 'andy_jacket');
  assert.equal(buckets.spoilerShield[0].isRevealed, true);
  assert.equal(classifyTimelineItem(ch1.items.find((i) => i.id === 'andy_jacket'), 16, ['andy_jacket']), 'spoiler_shield');
});

test('Search strictly blocks unrevealed spoiler content and finds CLEAVES', () => {
  const state = createDefaultUserState(16);

  // Must NOT leak Andy's Jacket when current < 21 and unrevealed (note: "Mandy" contains "andy")
  const hiddenSearch = searchItems(ch1, state, 'Andy');
  assert.equal(hiddenSearch.some((h) => h.id === 'andy_jacket'), false);
  assert.equal(searchItems(ch1, state, 'jacket').length, 0);
  assert.equal(searchItems(ch1, state, "Don't Trip").length, 0);

  // Once revealed or at #21, search finds it
  state.revealedSpoilers = ['andy_jacket'];
  const revealedSearch = searchItems(ch1, state, 'jacket');
  assert.equal(revealedSearch.length, 1);
  assert.equal(revealedSearch[0].id, 'andy_jacket');

  // Searching CLEAVES finds Pelican Valley Outpost
  const cleavesSearch = searchItems(ch1, state, 'CLEAVES');
  assert.equal(cleavesSearch.length, 1);
  assert.equal(cleavesSearch[0].id, 'pelican_valley');
});

test('Lockout summary calculates exact remaining missions', () => {
  const lockouts = getLockoutSummary(ch1, 16);
  const swamped = lockouts.find((l) => l.missionOrder === 17);
  const tourist = lockouts.find((l) => l.missionOrder === 20);
  assert.equal(swamped.remaining, 1);
  assert.equal(tourist.remaining, 4);
});

test('Canonical chapter progress avoids double-counting and ignores unchecked past/locked/non-trackable items', () => {
  const state = createDefaultUserState(16);
  const p0 = getChapterProgress(ch1, state);
  assert.equal(p0.completed, 0);
  assert.ok(p0.total > 10 && p0.total < ch1.items.length);

  // Checking dual-tab item increments completed by exactly 1
  state.completedIds = ['donnie_revolver'];
  const p1 = getChapterProgress(ch1, state);
  assert.equal(p1.completed, 1);
  assert.equal(p1.total, p0.total);

  // Advancing to #17 shrinks total cleanly and never exceeds 100%
  state.currentMissionOrder = 17;
  const p17 = getChapterProgress(ch1, state);
  assert.ok(p17.total < p0.total);
  assert.ok(p17.percent <= 100);
});

test('evaluateSavings handles edge inputs, exact $5,000 cap, and overflow', () => {
  assert.equal(evaluateSavings('').amount, 0);
  assert.equal(evaluateSavings('').status, 'empty');
  assert.equal(evaluateSavings(-250).amount, 0);
  assert.equal(evaluateSavings('not-a-number').amount, 0);

  const mid = evaluateSavings(2500);
  assert.equal(mid.status, 'in_progress');
  assert.equal(mid.clampedPercent, 50);

  const exact = evaluateSavings(5000);
  assert.equal(exact.status, 'optimal');
  assert.equal(exact.clampedPercent, 100);
  assert.equal(exact.warning, null);

  const over = evaluateSavings(6200);
  assert.equal(over.status, 'overflow');
  assert.equal(over.clampedPercent, 100);
  assert.ok(over.warning.includes('$1,200'));
});

test('sanitizeExternalUrl and escapeHtml prevent XSS', () => {
  assert.equal(sanitizeExternalUrl('https://www.gtabase.com/gta-6/map'), 'https://www.gtabase.com/gta-6/map');
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalUrl('data:text/html,<script>'), null);
  assert.equal(sanitizeExternalUrl(''), null);
  assert.equal(escapeHtml('<script>"test"&\'x\'</script>'), '&lt;script&gt;&quot;test&quot;&amp;&#39;x&#39;&lt;/script&gt;');
});

test('Storage handles corrupt localStorage and validates backup JSON round-trip', () => {
  const mem = new Map();
  const fakeStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v))
  };

  // Corrupt JSON recovers cleanly
  mem.set('leonida_companion_v1', '{broken-json');
  const recovered = loadUserState(fakeStorage, 16);
  assert.equal(recovered.currentMissionOrder, 16);

  // Round-trip save + export + import
  recovered.completedIds = ['lucia_yacht_sunglasses', 'book_off_the_hook'];
  recovered.savingsAmount = 5000;
  recovered.mosesSort = 'storage';
  recovered.customItems = [
    {
      id: 'custom_1',
      title: 'Kereta klasik tepi pantai',
      targetTab: 'loot',
      cutoffMission: 20,
      summary: 'Dekat jeti Key Lento',
      mapUrl: 'https://www.gtabase.com/gta-6/map'
    }
  ];
  saveUserState(fakeStorage, recovered);
  const reloaded = loadUserState(fakeStorage, 16);
  assert.equal(reloaded.mosesSort, 'storage');

  const exported = exportBackupJson(recovered);
  const parsed = parseBackupJson(exported);
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.state.completedIds, recovered.completedIds);
  assert.equal(parsed.state.savingsAmount, 5000);
  assert.equal(parsed.state.mosesSort, 'storage');
  assert.equal(parsed.state.customItems.length, 1);

  // Invalid mosesSort falls back to 'roi'
  mem.set('leonida_companion_v1', JSON.stringify({ mosesSort: 'invalid_sort' }));
  assert.equal(loadUserState(fakeStorage, 16).mosesSort, 'roi');

  // Rejects bad JSON or wrong schema
  assert.equal(parseBackupJson('not json').ok, false);
  assert.equal(parseBackupJson(JSON.stringify({ app: 'wrong' })).ok, false);
});

test('Mission completion helpers toggle, bulk-mark before current, and filter cleanly', () => {
  let done = toggleMissionDone([], 1);
  assert.deepEqual(done, [1]);
  done = toggleMissionDone(done, 3);
  assert.deepEqual(done, [1, 3]);
  done = toggleMissionDone(done, 1);
  assert.deepEqual(done, [3]);

  const bulk = markMissionsBeforeDone([], 5);
  assert.deepEqual(bulk, [1, 2, 3, 4]);

  const todo = filterMissions(ch1.missions, bulk, 'todo');
  assert.equal(todo.length, 18);
  assert.equal(todo[0].order, 5);

  const onlyDone = filterMissions(ch1.missions, bulk, 'done');
  assert.equal(onlyDone.length, 4);
});

test('BM/EN localization translates all items, carry-over rows, savings warnings, and stays spoiler-safe', () => {
  const enCh1 = localizeChapter(ch1, 'en', enPack);
  const enDb = localizeDbMetadata(db, 'en', enPack);

  assert.equal(enDb.lastVerified, enPack.lastVerified);
  assert.equal(t('en', 'navTimeline'), 'Timeline');
  assert.equal(t('ms', 'navTimeline'), 'Garis Masa');

  // Every Chapter 1 item and carryOver row has English translation coverage
  for (const item of ch1.items) {
    assert.ok(enPack.chapters.ch1.items[item.id], `Missing EN translation for item ${item.id}`);
  }
  for (const row of ch1.carryOver) {
    assert.ok(enPack.chapters.ch1.carryOver[row.id], `Missing EN translation for carryOver ${row.id}`);
  }

  // English timeline group headers and savings warnings localize cleanly
  const enState = createDefaultUserState(16);
  enState.lang = 'en';
  const buckets = getTimelineBuckets(enCh1, enState);
  assert.ok(buckets.lockoutGroups.some((g) => g.title.startsWith('Before #17 Swamped')));

  const overEn = evaluateSavings(5500, 'en');
  assert.ok(overEn.warning.includes('Warning: Excess $500'));

  // Spoiler shield stays locked against English search keywords
  assert.equal(searchItems(enCh1, enState, 'burning house').length, 0);
  assert.equal(searchItems(enCh1, enState, 'jacket').length, 0);

  // Lang persists in backup round-trip
  const parsed = parseBackupJson(exportBackupJson(enState));
  assert.equal(parsed.ok, true);
  assert.equal(parsed.state.lang, 'en');
});

test('buildMapEmbedUrl builds exact dark auto-pinpoint URLs and rejects invalid IDs', () => {
  const nipper = ch1.items.find((i) => i.id === 'assassin_nipper');
  assert.equal(
    buildMapEmbedUrl(nipper, db.mapProviders),
    'https://mapgenie.io/grand-theft-auto-6/maps/leonida?embed=dark&locationIds=1099321'
  );

  const apollo = ch1.items.find((i) => i.id === 'apollo_aggregates');
  assert.equal(
    buildMapEmbedUrl(apollo, db.mapProviders),
    'https://mapgenie.io/grand-theft-auto-6/maps/leonida?embed=dark&locationIds=1098206'
  );

  const shirley = ch1.items.find((i) => i.id === 'shirley_rum');
  assert.equal(
    buildMapEmbedUrl(shirley, db.mapProviders),
    'https://mapgenie.io/grand-theft-auto-6/maps/leonida?embed=dark&locationIds=1091987'
  );

  const scooter = ch1.items.find((i) => i.id === 'shirley_scooter');
  assert.equal(
    buildMapEmbedUrl(scooter, db.mapProviders),
    'https://mapgenie.io/grand-theft-auto-6/maps/leonida?embed=dark'
  );

  const gunNut = ch1.items.find((i) => i.id === 'gun_nut_sms01');
  assert.equal(gunNut.mapPinType, 'nearby');

  // Rejects non-numeric/XSS IDs gracefully
  assert.equal(
    buildMapEmbedUrl({ mapgenieId: '123&evil=1' }, db.mapProviders),
    'https://mapgenie.io/grand-theft-auto-6/maps/leonida?embed=dark'
  );
});

test('Smart NEW badge & unseen update summary respect completion, dismiss, 14-day expiry, and Spoiler Shield', () => {
  const mockDb = {
    dataVersion: 2,
    changelog: [
      {
        version: 2,
        date: '2026-12-28',
        patchBaseline: 'Patch 1.004.000',
        summaryMs: '2 penemuan baru ditambah',
        summaryEn: '2 new discoveries added',
        addedIds: ['new_safe_item', 'new_spoiler_item']
      }
    ]
  };
  const mockChapter = {
    defaultMissionOrder: 16,
    items: [
      {
        id: 'new_safe_item',
        title: 'Key Lento Pier Stash',
        tabs: ['loot'],
        addedInVersion: 2,
        addedAt: '2026-12-28',
        spoilerSensitive: false
      },
      {
        id: 'new_spoiler_item',
        title: 'Secret #21 Item',
        tabs: ['timeline'],
        availableFrom: 21,
        addedInVersion: 2,
        addedAt: '2026-12-28',
        spoilerSensitive: true
      }
    ]
  };

  const state = createDefaultUserState(16);
  const nowDay5 = new Date('2027-01-02T12:00:00Z'); // 5 days later: still NEW!
  const nowDay20 = new Date('2027-01-17T12:00:00Z'); // 20 days later: auto-expired!

  // Day 5: visible safe item is NEW, future spoiler is strictly hidden
  assert.equal(isItemNew(mockChapter.items[0], mockDb, state, nowDay5), true);
  assert.equal(isItemNew(mockChapter.items[1], mockDb, state, nowDay5), false);

  const summary = getUnseenUpdateSummary(mockDb, mockChapter, state, nowDay5);
  assert.equal(summary.hasUpdate, true);
  assert.equal(summary.visibleNewItems.length, 1);
  assert.equal(summary.visibleNewItems[0].id, 'new_safe_item');

  // Checking item off immediately clears its NEW badge
  state.completedIds = ['new_safe_item'];
  assert.equal(isItemNew(mockChapter.items[0], mockDb, state, nowDay5), false);

  // Dismissing clears NEW badge even if unchecked
  state.completedIds = [];
  state.dismissedNewIds = ['new_safe_item'];
  assert.equal(isItemNew(mockChapter.items[0], mockDb, state, nowDay5), false);

  // Day 20 (>14 days): auto-expires even if untouched
  state.dismissedNewIds = [];
  assert.equal(isItemNew(mockChapter.items[0], mockDb, state, nowDay20), false);
});

test('Ignored/Skipped items reduce target denominator cleanly (Option A) and persist in backup', () => {
  const state = createDefaultUserState(16);
  const p0 = getChapterProgress(ch1, state);
  assert.equal(p0.skipped, 0);

  // Skip 2 items -> target total drops by 2, skipped count is 2
  state.ignoredIds = ['gun_nut_sms01', 'shirley_scooter'];
  const pSkip = getChapterProgress(ch1, state);
  assert.equal(pSkip.total, p0.total - 2);
  assert.equal(pSkip.skipped, 2);
  assert.equal(pSkip.completed, 0);

  // Backup round-trip preserves ignoredIds and enforces mutual exclusivity with completedIds
  state.completedIds = ['assassin_nipper'];
  const parsed = parseBackupJson(exportBackupJson(state));
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.state.ignoredIds, ['gun_nut_sms01', 'shirley_scooter']);
});

test('Multi-chapter switcher preserves Ch 1 progress, unlocks Ch 2 ($15k goal), Spoiler Shield & EN translations', () => {
  const ch2 = db.chapters.find((c) => c.id === 'ch2');
  assert.ok(ch2 && ch2.unlocked);

  // Full EN translation coverage for Chapter 2
  for (const item of ch2.items) {
    assert.ok(enPack.chapters.ch2.items[item.id], `Missing EN translation for Ch 2 item ${item.id}`);
  }
  for (const row of ch2.carryOver) {
    assert.ok(enPack.chapters.ch2.carryOver[row.id], `Missing EN translation for Ch 2 carryOver ${row.id}`);
  }

  // Start in Ch 1 with progress, then switch to Ch 2 and back
  let state = createDefaultUserState(16);
  state.currentMissionOrder = 22;
  state.completedMissions = [1, 2, 16, 20, 22];
  state.savingsAmount = 5000;

  state = switchActiveChapter(state, ch2);
  assert.equal(state.activeChapterId, 'ch2');
  assert.equal(state.currentMissionOrder, 1);
  assert.equal(state.savingsAmount, 0);
  assert.equal(getActiveChapter(db, state).id, 'ch2');

  // Ch 2 Spoiler Shield hides #17 Afternoon Delight (code 2008) & #18 Checking Out at mission #1
  assert.equal(searchItems(ch2, state, '2008').length, 0);
  assert.equal(searchItems(ch2, state, 'Frankie').length, 0);

  // Ch 2 $15,000 target goal allows going above $15,000 without overflow penalty
  const under15k = evaluateSavings(9500, 'en', ch2.financialGoal);
  assert.equal(under15k.status, 'in_progress');
  const over15k = evaluateSavings(18500, 'en', ch2.financialGoal);
  assert.equal(over15k.status, 'optimal');
  assert.equal(over15k.warning, null);

  // Save Ch 2 progress, switch back to Ch 1 -> Ch 1 progress intact!
  state.currentMissionOrder = 11;
  state.savingsAmount = 12000;
  const backCh1 = switchActiveChapter(state, ch1);
  assert.equal(backCh1.activeChapterId, 'ch1');
  assert.equal(backCh1.currentMissionOrder, 22);
  assert.equal(backCh1.savingsAmount, 5000);
  assert.deepEqual(backCh1.completedMissions, [1, 2, 16, 20, 22]);

  // Round-trip backup preserves chapterProgress map
  const restored = parseBackupJson(exportBackupJson(backCh1));
  assert.equal(restored.ok, true);
  assert.equal(restored.state.chapterProgress.ch2.currentMissionOrder, 11);
  assert.equal(restored.state.chapterProgress.ch2.savingsAmount, 12000);
});

test('2-layer separation keeps companion missables safe from MapGenie Atlas overlay sync', async () => {
  const { mergeAtlasOverlay } = await import('../js/state.js');
  const atlas = JSON.parse(readFileSync(resolve(__dirname, '../data/atlas-overlay.json'), 'utf8'));
  const atlasEn = JSON.parse(readFileSync(resolve(__dirname, '../data/atlas-overlay-en.json'), 'utf8'));

  // Companion chapters.json has ZERO atlas-only items mixed in
  assert.equal(db.sourceLayer, 'companion');
  assert.ok(db.chapters[0].items.every((i) => !i.id.startsWith('ch1_at_')));
  assert.ok(db.chapters[1].items.every((i) => !i.id.startsWith('ch2_at_')));

  // Atlas overlay merges cleanly and NEVER overrides companion missables
  const merged = mergeAtlasOverlay(db, enPack, atlas, atlasEn);
  const mCh2 = merged.db.chapters.find((c) => c.id === 'ch2');
  assert.ok(mCh2.items.some((i) => i.id === 'ch2_missing_tourists' && i.confidence === 'critical'));
  assert.ok(mCh2.items.some((i) => i.id === 'ch2_at_contact_moses'));
  assert.ok(mCh2.items.some((i) => i.id === 'ch2_at_watch_ark_royal'));
  assert.ok(mCh2.items.some((i) => i.id === 'ch2_at_card_lexi_campbell'));

  // Cross-region labels & fact fixes verified
  const throttler = mCh2.items.find((i) => i.id === 'ch2_throttler_vero');
  assert.equal(throttler.region, 'Leonard County / Belville');
  const akulus = mCh2.items.find((i) => i.id === 'ch2_kingfishers_akulus');
  assert.equal(akulus.region, 'Mariana County / Grassrivers (Pelican Valley)');
  const helpMe = mCh2.items.find((i) => i.id === 'ch2_book_help_me');
  assert.equal(helpMe.confidence, 'false_alarm');
  assert.ok(mCh2.safeCodes.some((s) => s.code === '120113'));
  assert.ok(mCh2.safeCodes.some((s) => s.code === '360782'));
  assert.equal(atlas.vehicleCatalog.ch2.length, 80);
  assert.equal(atlas.vehicleCatalog.ch2.filter((v) => v.accessStatus === 'scoop_ch3').length, 5);
  assert.equal(atlas.vehicleCatalog.ch2.filter((v) => v.accessStatus === 'key_cloner_ch3').length, 4);

  // Data v5.1 hygiene checks: normalized null (keep tracker: "None"), Ch 4 reg, 1097626 Ch 3+, zero typos, mapgenieId dedupe
  assert.equal(atlas.vehicleCatalog.ch2.filter((v) => v.sellValue === 'None').length, 0);
  assert.equal(atlas.vehicleCatalog.ch2.filter((v) => v.costToRegister === 'None').length, 0);
  assert.equal(atlas.vehicleCatalog.ch2.filter((v) => v.tracker === 'None').length, 59);
  assert.equal(atlas.vehicleCatalog.ch2.find((v) => v.id === 1091144).registerChapter, 'ch4');
  assert.equal(atlas.vehicleCatalog.ch2.find((v) => v.id === 1111270).registerChapter, 'ch4');
  assert.equal(atlas.vehicleCatalog.ch2.find((v) => v.id === 1097626).earliestChapter, 'ch3+');
  assert.equal(atlas.vehicleCatalog.ch2.find((v) => v.id === 1097626).registerChapter, null);
  assert.equal(mCh2.vehicleGuide.ch3LockedSummary.find((v) => Number(v.id) === 1097626).registerChapter, null);
  assert.equal(enPack.chapters.ch2.vehicleGuide.ch3LockedSummary.find((v) => Number(v.id) === 1097626).registerChapter, null);
  assert.equal(db.chapters[0].missions.find((m) => m.order === 21).hasSpoiler, true);
  const driveShaft1 = mCh2.items.find((i) => i.id === 'ch2_at_mag_driveshaft_1');
  assert.equal(driveShaft1.earliestChapter, 'ch3+');
  assert.equal(driveShaft1.accessStatus, 'scoop_ch3');
  assert.equal(atlasEn.dataVersion, atlas.dataVersion);
  for (const scoopId of [1115600, 1115601, 1115602, 1115603, 1115604]) {
    const v = atlas.vehicleCatalog.ch2.find((x) => x.id === scoopId);
    assert.equal(/ {2,}/.test(v.fullDescription || ''), false, `Double space left on Scoop ${scoopId}`);
    assert.equal((v.fullDescription || '').includes('$$'), false, `Double dollar left on Scoop ${scoopId}`);
  }
  assert.equal(mCh2.vehicleGuide.mosesNoTrackerList.length, 24);
  assert.ok(mCh2.vehicleGuide.mosesNoTrackerList[0].roi >= mCh2.vehicleGuide.mosesNoTrackerList[1].roi);

  // mapgenieId dedupe blocks accidental duplicate atlas pin unless allowSharedPin is true
  const dupAtlas = {
    chapters: {
      ch2: [
        { id: 'dup_clunker', mapgenieId: '1099323', tabs: ['loot'], title: 'Dup Clunker' },
        { id: 'shared_moses', mapgenieId: '1090285', allowSharedPin: true, tabs: ['loot'], title: 'Shared Moses' }
      ]
    }
  };
  const deduped = mergeAtlasOverlay(db, enPack, dupAtlas, null);
  const dCh2 = deduped.db.chapters.find((c) => c.id === 'ch2');
  assert.equal(dCh2.items.some((i) => i.id === 'dup_clunker'), false);
  assert.equal(dCh2.items.some((i) => i.id === 'shared_moses'), true);
});
