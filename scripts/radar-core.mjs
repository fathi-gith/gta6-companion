const ALLOWED_TABS = new Set(['timeline', 'loot', 'prep']);
const ALLOWED_CONFIDENCE = new Set(['verified', 'speculation', 'patch', 'critical', 'branching', 'disputed', 'false_alarm']);
const ALLOWED_CUTOFF_TYPES = new Set(['during', 'before']);
const ALLOWED_WEAPON_TIERS = new Set(['yellow', 'blue']);

export function selectTargetChapters(db, scope = 'unlocked_only') {
  const chapters = Array.isArray(db?.chapters) ? db.chapters : [];
  if (scope === 'all_chapters') {
    return chapters.filter((c) => Array.isArray(c.missions) && c.missions.length > 0);
  }
  return chapters.filter((c) => c.unlocked === true && Array.isArray(c.missions) && c.missions.length > 0);
}

function normalizeTitle(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function slugifyId(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
}

function sanitizeHttpUrl(raw) {
  try {
    const u = new URL(String(raw || '').trim());
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
  } catch {
    return null;
  }
}

export function buildTavilyQueries(db, targetChapters) {
  const queries = [
    `GTA 6 latest patch notes update changes after ${db.patchBaseline || '1.003'} 2026`
  ];
  for (const ch of targetChapters) {
    queries.push(
      `GTA 6 Chapter ${ch.number} "${ch.title}" missables unique weapons secrets discoveries IGN PowerPyx Reddit`
    );
    queries.push(
      `GTA 6 Chapter ${ch.number} hidden secrets Easter eggs patch changes Output Lag ESO 2026`
    );
  }
  return queries.slice(0, 5);
}

export function buildRadarPrompt(db, targetChapters, todayIso, searchEvidence = []) {
  const chapterSummaries = targetChapters.map((ch) => ({
    chapterId: ch.id,
    chapterNumber: ch.number,
    chapterTitle: ch.title,
    missionRange: `1..${ch.missions.length}`,
    existingItemIds: (ch.items || []).map((i) => i.id),
    existingTitles: (ch.items || []).map((i) => i.title)
  }));

  const evidenceBlock =
    Array.isArray(searchEvidence) && searchEvidence.length > 0
      ? [
          '',
          'LIVE WEB SEARCH EVIDENCE (use ONLY verified facts supported by these sources; cite exact URLs in sources[]):',
          JSON.stringify(searchEvidence, null, 2),
          ''
        ]
      : [
          '',
          'Use Google Search to check recent GTA 6 community discoveries, Rockstar patch notes, IGN, PowerPyx, Output Lag, ESO, GTABase, and Reddit discussions.',
          ''
        ];

  return [
    `You are a strict GTA 6 (Grand Theft Auto VI) research verifier running on ${todayIso}.`,
    `Current database patchBaseline: "${db.patchBaseline}", lastVerified: "${db.lastVerified}".`,
    `Target chapters to check (STRICTLY stay inside these chapters; NEVER include spoilers or items from later locked chapters):`,
    JSON.stringify(chapterSummaries, null, 2),
    ...evidenceBlock,
    'Report ONLY genuinely NEW discoveries, verified missables, unique weapons, hidden secrets, or important patch/conflict updates that are NOT already in existingItemIds or existingTitles.',
    'If nothing genuinely new or verified was discovered since lastVerified, return an empty newItems array ([]). Do NOT invent, speculate wildly, or duplicate existing items.',
    '',
    'Return ONLY valid JSON matching this exact schema (no prose outside JSON):',
    '{',
    '  "latestPatch": "Patch X.XXX.XXX or empty string if unchanged",',
    '  "summaryMs": "Ringkasan 1 ayat Bahasa Melayu perubahan baru (atau kosong jika tiada)",',
    '  "summaryEn": "1-sentence English summary of new changes (or empty if none)",',
    '  "newItems": [',
    '    {',
    '      "chapterId": "ch1",',
    '      "id": "unique_snake_case_id",',
    '      "tabs": ["timeline" or "loot" or "prep"],',
    '      "category": "missable | weapon | loot | mystery | book | prep",',
    '      "weaponTier": "yellow | blue | null",',
    '      "availableFrom": 1,',
    '      "cutoffType": "before | during | null",',
    '      "cutoffMission": 20,',
    '      "confidence": "verified | speculation | patch",',
    '      "trackable": true,',
    '      "spoilerSensitive": false,',
    '      "hasMapLinks": true,',
    '      "copyCode": null,',
    '      "ms": {',
    '        "title": "Tajuk Bahasa Melayu (kekalkan nama misi/item rasmi Inggeris)",',
    '        "spoilerMaskTitle": "Tajuk tanpa spoiler (jika spoilerSensitive true)",',
    '        "windowLabel": "cth: Sebelum #20 Tourist Trap",',
    '        "summary": "Ringkasan padat 1-2 ayat",',
    '        "details": "Butiran tambahan, syarat, atau nota patch",',
    '        "confidenceLabel": "Disahkan | Spekulasi | Nota Patch",',
    '        "mapHint": "Petunjuk mercu tanda lokasi (jika berkaitan)"',
    '      },',
    '      "en": {',
    '        "title": "English title",',
    '        "spoilerMaskTitle": "Spoiler-free masked title (if spoilerSensitive true)",',
    '        "windowLabel": "e.g. Before #20 Tourist Trap",',
    '        "summary": "Concise 1-2 sentence summary",',
    '        "details": "Extra details, conditions, or patch note",',
    '        "confidenceLabel": "Verified | Speculation | Patch Note",',
    '        "mapHint": "Location landmark hint (if applicable)"',
    '      },',
    '      "sources": ["https://..."]',
    '    }',
    '  ],',
    '  "notesForReviewer": ["Optional short bullet notes for human PR reviewer"]',
    '}'
  ].join('\n');
}

export function extractJsonFromModelText(text) {
  const raw = String(text || '').trim();
  if (!raw) throw new Error('Empty model response');
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : raw;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace <= firstBrace) {
    throw new Error('No JSON object found in model output');
  }
  return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
}

function formatDateMalay(iso) {
  const months = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return `${d} ${months[m - 1] || m} ${y}`;
}

function formatDateEn(iso) {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return `${d} ${months[m - 1] || m} ${y}`;
}

export function applyRadarFindings(db, enPack, findings, todayIso) {
  const nextDb = structuredClone(db);
  const nextEn = structuredClone(enPack);

  const currentVersion = Number(nextDb.dataVersion) || 1;
  const nextVersion = currentVersion + 1;
  const chaptersById = new Map((nextDb.chapters || []).map((c) => [c.id, c]));

  const addedItems = [];
  const rejectedItems = [];

  for (const cand of findings?.newItems || []) {
    if (!cand || typeof cand !== 'object') continue;
    const chapter = chaptersById.get(cand.chapterId);
    if (!chapter || !chapter.unlocked || !Array.isArray(chapter.missions) || chapter.missions.length === 0) {
      rejectedItems.push({ id: cand.id || 'unknown', reason: 'Target chapter is locked or invalid' });
      continue;
    }

    const ms = cand.ms || {};
    const en = cand.en || {};
    const titleMs = String(ms.title || en.title || '').trim();
    const titleEn = String(en.title || ms.title || '').trim();
    if (!titleMs || !titleEn) {
      rejectedItems.push({ id: cand.id || 'unknown', reason: 'Missing title' });
      continue;
    }

    const id = slugifyId(cand.id || titleEn);
    if (!id) {
      rejectedItems.push({ id: 'empty', reason: 'Invalid ID' });
      continue;
    }

    // Deduplicate against existing IDs and normalized titles (both MS and EN)
    const existingIds = new Set((chapter.items || []).map((i) => i.id));
    const existingTitles = new Set(
      (chapter.items || []).flatMap((i) => {
        const enItem = nextEn?.chapters?.[chapter.id]?.items?.[i.id];
        return [normalizeTitle(i.title), normalizeTitle(enItem?.title)];
      })
    );

    if (existingIds.has(id) || existingTitles.has(normalizeTitle(titleMs)) || existingTitles.has(normalizeTitle(titleEn))) {
      rejectedItems.push({ id, reason: 'Duplicate of existing item' });
      continue;
    }

    const tabs = (Array.isArray(cand.tabs) ? cand.tabs : ['loot']).filter((x) => ALLOWED_TABS.has(x));
    if (tabs.length === 0) tabs.push('loot');

    const confidence = ALLOWED_CONFIDENCE.has(cand.confidence) ? cand.confidence : 'speculation';
    const maxMission = chapter.missions.length;

    const msItem = {
      id,
      title: titleMs.slice(0, 140),
      tabs,
      category: String(cand.category || 'loot').slice(0, 24),
      windowLabel: String(ms.windowLabel || '').trim().slice(0, 100),
      summary: String(ms.summary || en.summary || '').trim().slice(0, 500),
      details: String(ms.details || en.details || '').trim().slice(0, 700),
      confidence,
      confidenceLabel:
        String(ms.confidenceLabel || '').trim().slice(0, 40) ||
        (confidence === 'verified' ? 'Disahkan' : confidence === 'patch' ? 'Nota Patch' : 'Spekulasi'),
      trackable: cand.trackable !== false,
      spoilerSensitive: Boolean(cand.spoilerSensitive),
      addedAt: todayIso,
      addedInVersion: nextVersion
    };

    if (ALLOWED_WEAPON_TIERS.has(cand.weaponTier)) {
      msItem.weaponTier = cand.weaponTier;
    }
    if (tabs.includes('timeline') || Number.isInteger(Number(cand.cutoffMission))) {
      const avail = Math.min(maxMission, Math.max(1, Number(cand.availableFrom) || 1));
      const cutoff = Math.min(maxMission, Math.max(avail, Number(cand.cutoffMission) || maxMission));
      msItem.availableFrom = avail;
      msItem.cutoffType = ALLOWED_CUTOFF_TYPES.has(cand.cutoffType) ? cand.cutoffType : 'before';
      msItem.cutoffMission = cutoff;
    }
    if (msItem.spoilerSensitive) {
      msItem.spoilerMaskTitle =
        String(ms.spoilerMaskTitle || 'Item Rahsia Misi Hadapan').trim().slice(0, 120);
    }
    if (cand.hasMapLinks || ms.mapHint || en.mapHint) {
      msItem.hasMapLinks = true;
      if (ms.mapHint) msItem.mapHint = String(ms.mapHint).trim().slice(0, 180);
    }
    if (cand.copyCode && typeof cand.copyCode === 'string') {
      msItem.copyCode = cand.copyCode.trim().slice(0, 40);
    }

    const enItem = {
      title: titleEn.slice(0, 140),
      windowLabel: String(en.windowLabel || ms.windowLabel || '').trim().slice(0, 100),
      summary: String(en.summary || ms.summary || '').trim().slice(0, 500),
      details: String(en.details || ms.details || '').trim().slice(0, 700),
      confidenceLabel:
        String(en.confidenceLabel || '').trim().slice(0, 40) ||
        (confidence === 'verified' ? 'Verified' : confidence === 'patch' ? 'Patch Note' : 'Speculation')
    };
    if (msItem.spoilerSensitive) {
      enItem.spoilerMaskTitle =
        String(en.spoilerMaskTitle || 'Upcoming Missable Secret').trim().slice(0, 120);
    }
    if (en.mapHint) {
      enItem.mapHint = String(en.mapHint).trim().slice(0, 180);
    }

    chapter.items.push(msItem);
    if (!nextEn.chapters) nextEn.chapters = {};
    if (!nextEn.chapters[chapter.id]) nextEn.chapters[chapter.id] = { items: {} };
    if (!nextEn.chapters[chapter.id].items) nextEn.chapters[chapter.id].items = {};
    nextEn.chapters[chapter.id].items[id] = enItem;

    const safeSources = (Array.isArray(cand.sources) ? cand.sources : [])
      .map(sanitizeHttpUrl)
      .filter(Boolean);

    addedItems.push({
      chapterId: chapter.id,
      id,
      titleMs: msItem.title,
      titleEn: enItem.title,
      confidence,
      spoilerSensitive: msItem.spoilerSensitive,
      tabs,
      sources: safeSources
    });
  }

  const latestPatch = String(findings?.latestPatch || '').trim();
  const patchChanged = Boolean(latestPatch && latestPatch !== nextDb.patchBaseline);

  if (addedItems.length === 0 && !patchChanged) {
    return {
      changed: false,
      db: nextDb,
      enPack: nextEn,
      addedItems: [],
      rejectedItems,
      nextVersion: currentVersion,
      patchChanged: false
    };
  }

  nextDb.dataVersion = nextVersion;
  nextDb.lastVerified = formatDateMalay(todayIso);
  nextEn.lastVerified = formatDateEn(todayIso);

  if (patchChanged) {
    nextDb.patchBaseline = latestPatch;
    nextEn.patchBaseline = latestPatch;
  }

  if (!Array.isArray(nextDb.changelog)) nextDb.changelog = [];
  nextDb.changelog.unshift({
    version: nextVersion,
    date: todayIso,
    patchBaseline: nextDb.patchBaseline,
    summaryMs:
      String(findings?.summaryMs || '').trim() ||
      `${addedItems.length} penemuan baru ditambah melalui Radar Mingguan.`,
    summaryEn:
      String(findings?.summaryEn || '').trim() ||
      `${addedItems.length} new discoveries added via Weekly Radar.`,
    addedIds: addedItems.map((i) => i.id)
  });

  // Keep changelog concise (latest 20 releases)
  nextDb.changelog = nextDb.changelog.slice(0, 20);

  return {
    changed: true,
    db: nextDb,
    enPack: nextEn,
    addedItems,
    rejectedItems,
    nextVersion,
    patchChanged
  };
}

export function buildPrMarkdown(
  result,
  findings,
  groundingUrls = [],
  model = 'gemini-2.5-flash',
  searchProvider = 'Tavily Search + Gemini'
) {
  const lines = [
    `## GTA 6 Weekly Discovery Radar — Data v${result.nextVersion}`,
    '',
    `- **Engine:** \`${searchProvider}\` (\`${model}\`)`,
    `- **Patch Baseline:** \`${result.db.patchBaseline}\``,
    `- **New Items Proposed:** **${result.addedItems.length}**`,
    ''
  ];

  if (findings?.summaryMs || findings?.summaryEn) {
    lines.push(`> **Ringkasan:** ${findings.summaryMs || ''}`);
    if (findings.summaryEn) lines.push(`> **Summary:** ${findings.summaryEn}`);
    lines.push('');
  }

  if (result.addedItems.length > 0) {
    lines.push('### Proposed Additions');
    lines.push('| Chapter | ID | Title | Confidence | Spoiler | Tabs |');
    lines.push('| --- | --- | --- | --- | --- | --- |');
    for (const item of result.addedItems) {
      lines.push(
        `| \`${item.chapterId}\` | \`${item.id}\` | ${item.titleEn} | \`${item.confidence}\` | ${item.spoilerSensitive ? '🔒 Yes' : 'No'} | ${item.tabs.join(', ')} |`
      );
    }
    lines.push('');
  }

  const allSources = Array.from(
    new Set([
      ...result.addedItems.flatMap((i) => i.sources || []),
      ...groundingUrls.map(sanitizeHttpUrl).filter(Boolean)
    ])
  ).slice(0, 15);

  if (allSources.length > 0) {
    lines.push('### Sources');
    for (const url of allSources) {
      lines.push(`- ${url}`);
    }
    lines.push('');
  }

  if (Array.isArray(findings?.notesForReviewer) && findings.notesForReviewer.length > 0) {
    lines.push('### Reviewer Notes');
    for (const note of findings.notesForReviewer) {
      lines.push(`- ${note}`);
    }
    lines.push('');
  }

  lines.push('### PR Gate Checklist (Before Merging)');
  lines.push('- [ ] Semak tiada rumor palsu / *hoax*');
  lines.push('- [ ] Sahkan tiada *spoiler* bocor bagi bab yang belum dimain');
  lines.push('- [ ] `node --test` lulus sepenuhnya (automatik dalam workflow)');
  lines.push('- [ ] Merge → GitHub Pages auto-deploy (~60s) → PWA di telefon paparkan bar **Kemas Kini Baru** & badge **BARU/NEW**!');

  return lines.join('\n');
}
