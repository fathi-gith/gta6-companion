import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataPath = resolve(__dirname, '../data/chapters.json');

function loadData() {
  return JSON.parse(readFileSync(dataPath, 'utf8'));
}

test('chapters.json has valid schema metadata and verified map providers', () => {
  const db = loadData();
  assert.equal(db.schemaVersion, 1);
  assert.ok(typeof db.lastVerified === 'string' && db.lastVerified.length > 0);
  assert.ok(typeof db.patchBaseline === 'string' && db.patchBaseline.length > 0);
  assert.equal(db.mapProviders.gtabase.url, 'https://www.gtabase.com/gta-6/map');
  assert.equal(db.mapProviders.mapgenie.url, 'https://mapgenie.io/grand-theft-auto-6');
  assert.equal(db.mapProviders.ign.url, 'https://www.ign.com/maps/gta-6');
});

test('Chapter 1 contains all 22 chronological missions with key lockouts', () => {
  const db = loadData();
  const ch1 = db.chapters.find((c) => c.id === 'ch1');
  assert.ok(ch1, 'Chapter 1 must exist');
  assert.equal(ch1.unlocked, true);
  assert.equal(ch1.defaultMissionOrder, 16);
  assert.equal(ch1.missions.length, 22);

  const byOrder = new Map(ch1.missions.map((m) => [m.order, m]));
  for (let i = 1; i <= 22; i++) {
    assert.ok(byOrder.has(i), `Missing mission #${i}`);
  }
  assert.equal(byOrder.get(1).title, 'Prologue');
  assert.equal(byOrder.get(16).title, 'Day Release');
  assert.equal(byOrder.get(17).title, 'Swamped');
  assert.equal(byOrder.get(17).lockout, 'major');
  assert.equal(byOrder.get(18).title, 'Don Gone');
  assert.equal(byOrder.get(19).title, 'Recalibration');
  assert.equal(byOrder.get(20).title, 'Tourist Trap');
  assert.equal(byOrder.get(20).lockout, 'point_of_no_return');
  assert.equal(byOrder.get(21).title, 'Home Sweet Home');
  assert.equal(byOrder.get(22).title, 'Discharge Time');

  const ch2 = db.chapters.find((c) => c.id === 'ch2');
  assert.ok(ch2, 'Chapter 2 must exist');
  assert.equal(ch2.unlocked, true);
  assert.equal(ch2.missions.length, 13);
  assert.equal(ch2.missions[12].title, 'Checking Out');
  assert.equal(ch2.missions[12].lockout, 'point_of_no_return');

  const ch3 = db.chapters.find((c) => c.id === 'ch3');
  assert.ok(ch3, 'Chapter 3 locked stub must exist');
  assert.equal(ch3.unlocked, false);
});

test('All Chapter 2 items have unique IDs, verified MapGenie IDs, safe code 2008, and spoiler shields', () => {
  const db = loadData();
  const ch2 = db.chapters.find((c) => c.id === 'ch2');
  const ids = new Set();
  const allowedTabs = new Set(['timeline', 'loot', 'prep']);
  const allowedConfidence = new Set(['verified', 'speculation', 'patch', 'critical', 'branching', 'disputed', 'false_alarm']);

  for (const item of ch2.items) {
    assert.ok(item.id && !ids.has(item.id), `Duplicate or missing id: ${item.id}`);
    ids.add(item.id);
    assert.ok(Array.isArray(item.tabs) && item.tabs.length > 0, `Item ${item.id} needs tabs`);
    for (const t of item.tabs) {
      assert.ok(allowedTabs.has(t), `Invalid tab ${t} on ${item.id}`);
    }
    assert.ok(allowedConfidence.has(item.confidence), `Invalid confidence on ${item.id}`);
    if (item.mapgenieId) {
      assert.match(String(item.mapgenieId), /^\d+$/, `Invalid mapgenieId on ${item.id}`);
    }
  }

  assert.ok(Array.isArray(ch2.safeCodes) && ch2.safeCodes.length >= 15, 'Ch 2 safeCodes directory must exist');
  assert.ok(ch2.vehicleGuide && Array.isArray(ch2.vehicleGuide.cars) && ch2.vehicleGuide.cars.length >= 10, 'Ch 2 vehicleGuide must exist');

  const afternoon = ch2.items.find((i) => i.id === 'ch2_afternoon_delight');
  assert.equal(afternoon.spoilerSensitive, true);
  assert.equal(afternoon.copyCode, '2008');

  const missing = ch2.items.find((i) => i.id === 'ch2_missing_tourists');
  assert.equal(missing.confidence, 'critical');

  const clunker = ch2.items.find((i) => i.id === 'ch2_clunker_556');
  assert.equal(clunker.mapgenieId, '1099323');
});

test('All Chapter 1 items have unique IDs, valid tabs, confidence, and spoiler config', () => {
  const db = loadData();
  const ch1 = db.chapters[0];
  const ids = new Set();
  const allowedTabs = new Set(['timeline', 'loot', 'prep']);
  const allowedConfidence = new Set(['verified', 'speculation', 'patch', 'critical', 'branching', 'disputed', 'false_alarm']);

  for (const item of ch1.items) {
    assert.ok(item.id && !ids.has(item.id), `Duplicate or missing id: ${item.id}`);
    ids.add(item.id);
    assert.ok(Array.isArray(item.tabs) && item.tabs.length > 0, `Item ${item.id} needs tabs`);
    for (const t of item.tabs) {
      assert.ok(allowedTabs.has(t), `Invalid tab ${t} on ${item.id}`);
    }
    assert.ok(allowedConfidence.has(item.confidence), `Invalid confidence on ${item.id}`);
  }

  // Dual-tab canonical items
  const donnieRev = ch1.items.find((i) => i.id === 'donnie_revolver');
  assert.ok(donnieRev.tabs.includes('timeline') && donnieRev.tabs.includes('loot'));
  const donnieAvi = ch1.items.find((i) => i.id === 'donnie_aviators');
  assert.ok(donnieAvi.tabs.includes('timeline') && donnieAvi.tabs.includes('loot'));

  // #21 Spoiler-shielded item
  const andyJacket = ch1.items.find((i) => i.id === 'andy_jacket');
  assert.ok(andyJacket, 'andy_jacket item must exist');
  assert.equal(andyJacket.spoilerSensitive, true);
  assert.equal(andyJacket.availableFrom, 21);
  assert.equal(andyJacket.cutoffType, 'during');
  assert.equal(andyJacket.cutoffMission, 21);
  assert.ok(andyJacket.spoilerMaskTitle && !andyJacket.spoilerMaskTitle.toLowerCase().includes('andy'));
});

test('Carry-over matrix has all 8 verified rows including Reddit clothing correction', () => {
  const db = loadData();
  const ch1 = db.chapters[0];
  assert.equal(ch1.carryOver.length, 8);
  const clothes = ch1.carryOver.find((row) => row.id === 'store_clothes');
  assert.ok(clothes);
  assert.equal(clothes.status, 'HANGUS');
  const savings = ch1.carryOver.find((row) => row.id === 'family_savings');
  assert.equal(savings.status, 'KEKAL');
});
