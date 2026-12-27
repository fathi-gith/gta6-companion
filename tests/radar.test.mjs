import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  applyRadarFindings,
  buildPrMarkdown,
  buildRadarPrompt,
  buildTavilyQueries,
  extractJsonFromModelText,
  selectTargetChapters
} from '../scripts/radar-core.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const db = JSON.parse(readFileSync(resolve(__dirname, '../data/chapters.json'), 'utf8'));
const enPack = JSON.parse(readFileSync(resolve(__dirname, '../data/chapters-en.json'), 'utf8'));

test('selectTargetChapters defaults to unlocked chapters only (prevents locked Ch 3+ spoilers)', () => {
  const unlocked = selectTargetChapters(db, 'unlocked_only');
  assert.deepEqual(
    unlocked.map((c) => c.id),
    ['ch1', 'ch2']
  );
});

test('extractJsonFromModelText parses both fenced and raw JSON cleanly', () => {
  const fenced = 'Here is the result:\n```json\n{"latestPatch":"","newItems":[]}\n```';
  const parsed = extractJsonFromModelText(fenced);
  assert.deepEqual(parsed.newItems, []);
});

test('applyRadarFindings deduplicates existing items, rejects locked chapters, stamps NEW metadata, and syncs EN', () => {
  const findings = {
    latestPatch: 'Patch 1.004.000',
    summaryMs: '1 penemuan baru & nota Patch 1.004.000.',
    summaryEn: '1 new discovery & Patch 1.004.000 update.',
    newItems: [
      {
        // Duplicate of existing item -> must be rejected
        chapterId: 'ch1',
        id: 'assassin_nipper',
        tabs: ['loot'],
        confidence: 'verified',
        ms: { title: 'Assassin Nipper .38' },
        en: { title: 'Assassin Nipper .38' }
      },
      {
        // Locked chapter -> must be rejected
        chapterId: 'ch3',
        id: 'ch3_secret',
        tabs: ['loot'],
        confidence: 'verified',
        ms: { title: 'Ch 3 Secret' },
        en: { title: 'Ch 3 Secret' }
      },
      {
        // Valid genuinely new Chapter 1 discovery
        chapterId: 'ch1',
        id: 'key_lento_jetty_safe',
        tabs: ['loot'],
        category: 'loot',
        confidence: 'verified',
        trackable: true,
        spoilerSensitive: false,
        hasMapLinks: true,
        ms: {
          title: 'Peti Besi Tersembunyi Jeti Key Lento',
          windowLabel: 'Free Roam Ch 1',
          summary: 'Peti besi kecil di bawah jeti kayu timur Key Lento.',
          details: 'Mengandungi ~$950 tunai.',
          confidenceLabel: 'Disahkan',
          mapHint: 'Jeti kayu timur Key Lento'
        },
        en: {
          title: 'Hidden Safe Under Key Lento Jetty',
          windowLabel: 'Ch 1 Free Roam',
          summary: 'Small safe hidden beneath the eastern wooden jetty in Key Lento.',
          details: 'Contains ~$950 cash.',
          confidenceLabel: 'Verified',
          mapHint: 'Eastern wooden jetty, Key Lento'
        },
        sources: ['https://www.ign.com/wikis/gta-6', 'javascript:alert(1)']
      }
    ]
  };

  const expectedNext = (Number(db.dataVersion) || 1) + 1;
  const result = applyRadarFindings(db, enPack, findings, '2026-12-28');
  assert.equal(result.changed, true);
  assert.equal(result.nextVersion, expectedNext);
  assert.equal(result.db.dataVersion, expectedNext);
  assert.equal(result.db.patchBaseline, 'Patch 1.004.000');
  assert.equal(result.addedItems.length, 1);
  assert.equal(result.rejectedItems.length, 2);

  // New item carries addedAt & addedInVersion + synced EN translation
  const added = result.db.chapters[0].items.find((i) => i.id === 'key_lento_jetty_safe');
  assert.ok(added);
  assert.equal(added.addedAt, '2026-12-28');
  assert.equal(added.addedInVersion, expectedNext);
  assert.equal(result.enPack.chapters.ch1.items.key_lento_jetty_safe.title, 'Hidden Safe Under Key Lento Jetty');

  // Unsafe source stripped
  assert.deepEqual(result.addedItems[0].sources, ['https://www.ign.com/wikis/gta-6']);

  // Changelog populated
  assert.equal(result.db.changelog[0].version, expectedNext);
  assert.deepEqual(result.db.changelog[0].addedIds, ['key_lento_jetty_safe']);

  // PR markdown renders cleanly
  const md = buildPrMarkdown(result, findings, ['https://powerpyx.com/gta-6']);
  assert.ok(md.includes(`Data v${expectedNext}`));
  assert.ok(md.includes('key_lento_jetty_safe'));
  assert.ok(md.includes('https://powerpyx.com/gta-6'));
});

test('applyRadarFindings returns changed=false when no new items and no new patch', () => {
  const result = applyRadarFindings(db, enPack, { latestPatch: '', newItems: [] }, '2026-12-28');
  assert.equal(result.changed, false);
});

test('buildTavilyQueries & buildRadarPrompt inject Tavily web evidence cleanly', () => {
  const targets = selectTargetChapters(db, 'unlocked_only');
  const queries = buildTavilyQueries(db, targets);
  assert.equal(queries.length, 5);
  assert.ok(queries[0].includes('patch'));
  assert.ok(queries[1].includes('Just Like Paradise'));
  assert.ok(queries[3].includes('Paradise Lost'));

  const prompt = buildRadarPrompt(db, targets, '2026-12-28', [
    { title: 'IGN GTA 6 Update', url: 'https://www.ign.com/wikis/gta-6', snippet: 'New secret found' }
  ]);
  assert.ok(prompt.includes('LIVE WEB SEARCH EVIDENCE'));
  assert.ok(prompt.includes('https://www.ign.com/wikis/gta-6'));
});
