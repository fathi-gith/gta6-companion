import { normalizeLang, t } from './i18n.js';

export const SAVINGS_CAP = 5000;
export const NEW_BADGE_MAX_DAYS = 14;

export function createDefaultUserState(defaultMissionOrder = 16) {
  return {
    schemaVersion: 2,
    lang: 'ms',
    activeChapterId: 'ch1',
    currentMissionOrder: defaultMissionOrder,
    activeTab: 'timeline',
    lootFilter: 'all',
    missionFilter: 'all',
    mosesSort: 'roi',
    hideCompleted: false,
    lastSeenDataVersion: 1,
    dismissedNewIds: [],
    completedIds: [],
    ignoredIds: [],
    completedMissions: [],
    revealedSpoilers: [],
    savingsAmount: 0,
    chapterProgress: {},
    customItems: []
  };
}

export function getActiveChapter(db, userState) {
  const chapters = Array.isArray(db?.chapters) ? db.chapters : [];
  const wantedId = userState?.activeChapterId || 'ch1';
  const match = chapters.find((c) => c.id === wantedId && c.unlocked && Array.isArray(c.missions) && c.missions.length > 0);
  if (match) return match;
  return chapters.find((c) => c.unlocked && Array.isArray(c.missions) && c.missions.length > 0) || chapters[0];
}

export function mergeAtlasOverlay(rawDb, rawEn, atlasOverlay, atlasEn) {
  if (!rawDb || !atlasOverlay?.chapters) {
    return { db: rawDb, enPack: rawEn };
  }
  const mergedDb = structuredClone(rawDb);
  const mergedEn = rawEn ? structuredClone(rawEn) : { chapters: {} };
  if (!mergedEn.chapters) mergedEn.chapters = {};

  for (const ch of mergedDb.chapters || []) {
    const atlasItems = atlasOverlay.chapters[ch.id];
    if (!Array.isArray(atlasItems) || atlasItems.length === 0) continue;

    // Companion-owned items ALWAYS win on ID or exact mapgenieId collision (sync never deletes or overwrites missables!)
    const companionIds = new Set((ch.items || []).map((i) => i.id));
    const companionExactPins = new Set(
      (ch.items || [])
        .filter((i) => i.mapgenieId && i.mapPinType !== 'nearby')
        .map((i) => String(i.mapgenieId))
    );
    const additions = atlasItems.filter((a) => {
      if (!a || !a.id || companionIds.has(a.id)) return false;
      if (a.mapgenieId && !a.allowSharedPin && companionExactPins.has(String(a.mapgenieId))) {
        return false;
      }
      return true;
    });
    ch.items = [...(ch.items || []), ...additions];

    const enAdditions = atlasEn?.chapters?.[ch.id];
    if (enAdditions && typeof enAdditions === 'object') {
      if (!mergedEn.chapters[ch.id]) mergedEn.chapters[ch.id] = { items: {} };
      if (!mergedEn.chapters[ch.id].items) mergedEn.chapters[ch.id].items = {};
      for (const a of additions) {
        if (enAdditions[a.id] && !mergedEn.chapters[ch.id].items[a.id]) {
          mergedEn.chapters[ch.id].items[a.id] = enAdditions[a.id];
        }
      }
    }
  }

  return { db: mergedDb, enPack: mergedEn };
}

export function switchActiveChapter(userState, nextChapter) {
  if (!nextChapter || !nextChapter.unlocked) return userState;
  const currentId = userState.activeChapterId || 'ch1';
  if (currentId === nextChapter.id) return userState;

  const progressMap = { ...(userState.chapterProgress || {}) };
  progressMap[currentId] = {
    currentMissionOrder: Number(userState.currentMissionOrder) || 1,
    completedMissions: Array.isArray(userState.completedMissions) ? [...userState.completedMissions] : [],
    savingsAmount: Number(userState.savingsAmount) || 0
  };

  const maxNext = Array.isArray(nextChapter.missions) && nextChapter.missions.length > 0 ? nextChapter.missions.length : 22;
  const savedNext = progressMap[nextChapter.id];
  const nextMission =
    savedNext && Number.isInteger(Number(savedNext.currentMissionOrder)) && Number(savedNext.currentMissionOrder) >= 1 && Number(savedNext.currentMissionOrder) <= maxNext
      ? Number(savedNext.currentMissionOrder)
      : Number(nextChapter.defaultMissionOrder) || 1;
  const nextCompletedMissions = Array.isArray(savedNext?.completedMissions)
    ? savedNext.completedMissions.filter((n) => Number.isInteger(n) && n >= 1 && n <= maxNext)
    : [];
  const nextSavings = Number.isFinite(Number(savedNext?.savingsAmount)) && Number(savedNext.savingsAmount) >= 0
    ? Math.floor(Number(savedNext.savingsAmount))
    : 0;

  return {
    ...userState,
    activeChapterId: nextChapter.id,
    currentMissionOrder: nextMission,
    completedMissions: nextCompletedMissions,
    savingsAmount: nextSavings,
    missionFilter: 'all',
    chapterProgress: progressMap
  };
}

export function isItemNew(item, db, userState, nowDate = new Date()) {
  if (!item || item.isCustom) return false;
  const addedIn = Number(item.addedInVersion);
  if (!Number.isInteger(addedIn) || addedIn <= 1) return false;

  const completed = userState?.completedIds || [];
  if (completed.includes(item.id)) return false;

  const ignored = userState?.ignoredIds || [];
  if (ignored.includes(item.id)) return false;

  const dismissed = userState?.dismissedNewIds || [];
  if (dismissed.includes(item.id)) return false;

  const currentMission = Number(userState?.currentMissionOrder) || 16;
  const revealed = userState?.revealedSpoilers || [];
  if (isSpoilerLocked(item, currentMission, revealed)) return false;

  if (typeof item.addedAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.addedAt)) {
    const addedMs = Date.parse(`${item.addedAt}T00:00:00Z`);
    const nowMs = nowDate instanceof Date ? nowDate.getTime() : Date.parse(String(nowDate));
    if (Number.isFinite(addedMs) && Number.isFinite(nowMs)) {
      const ageDays = (nowMs - addedMs) / 86_400_000;
      if (ageDays > NEW_BADGE_MAX_DAYS) return false;
    }
  }

  return true;
}

export function getUnseenUpdateSummary(db, chapter, userState, nowDate = new Date()) {
  const latestVersion = Number(db?.dataVersion) || 1;
  const seenVersion = Number(userState?.lastSeenDataVersion) || 0;
  const entries = (db?.changelog || []).filter((c) => Number(c.version) > seenVersion);

  const currentMission = Number(userState?.currentMissionOrder) || chapter?.defaultMissionOrder || 16;
  const revealed = userState?.revealedSpoilers || [];
  const itemsById = new Map((chapter?.items || []).map((i) => [i.id, i]));

  const addedIdSet = new Set();
  for (const entry of entries) {
    for (const id of entry.addedIds || []) {
      addedIdSet.add(id);
    }
  }

  const visibleNewItems = [];
  for (const id of addedIdSet) {
    const item = itemsById.get(id);
    if (!item) continue;
    // Strictly never leak spoiler-locked items in What's New
    if (isSpoilerLocked(item, currentMission, revealed)) continue;
    visibleNewItems.push(item);
  }

  // Also include any active isItemNew items for badge-dismiss helper
  const allActiveNewIds = (chapter?.items || [])
    .filter((i) => isItemNew(i, db, userState, nowDate))
    .map((i) => i.id);

  const hasUpdate = latestVersion > seenVersion && (entries.length > 0 || visibleNewItems.length > 0);
  return {
    hasUpdate,
    latestVersion,
    entries,
    visibleNewItems,
    allActiveNewIds
  };
}

export function toggleMissionDone(completedMissions = [], missionOrder, maxMission = 30) {
  const order = Number(missionOrder);
  if (!Number.isInteger(order) || order < 1 || order > maxMission) {
    return Array.isArray(completedMissions) ? [...completedMissions] : [];
  }
  const set = new Set(completedMissions || []);
  if (set.has(order)) {
    set.delete(order);
  } else {
    set.add(order);
  }
  return Array.from(set).sort((a, b) => a - b);
}

export function markMissionsBeforeDone(completedMissions = [], currentMissionOrder) {
  const current = Number(currentMissionOrder) || 1;
  const set = new Set(completedMissions || []);
  for (let i = 1; i < current; i++) {
    set.add(i);
  }
  return Array.from(set).sort((a, b) => a - b);
}

export function filterMissions(missions = [], completedMissions = [], filter = 'all') {
  const doneSet = new Set(completedMissions || []);
  if (filter === 'todo') {
    return missions.filter((m) => !doneSet.has(m.order));
  }
  if (filter === 'done') {
    return missions.filter((m) => doneSet.has(m.order));
  }
  return missions;
}

export function isSpoilerLocked(item, currentMissionOrder, revealedSpoilers = []) {
  if (!item || !item.spoilerSensitive) return false;
  const unlockAt = Number(item.availableFrom) || 999;
  if (currentMissionOrder >= unlockAt) return false;
  return !revealedSpoilers.includes(item.id);
}

export function classifyTimelineItem(item, currentMissionOrder, revealedSpoilers = []) {
  const cutoffType = item.cutoffType || 'before';
  const cutoffMission = Number(item.cutoffMission) || 999;
  const availableFrom = Number(item.availableFrom) || 1;

  if (cutoffType === 'during' && currentMissionOrder > cutoffMission) {
    return 'dah_lepas';
  }
  if (cutoffType === 'before' && currentMissionOrder >= cutoffMission) {
    return 'dah_lepas';
  }

  if (item.spoilerSensitive && currentMissionOrder < availableFrom) {
    return 'spoiler_shield';
  }

  if (cutoffType === 'during' && currentMissionOrder === cutoffMission) {
    return 'buat_sekarang';
  }

  return 'sebelum_lockout';
}

export function getTimelineBuckets(chapter, userState) {
  const lang = normalizeLang(userState.lang);
  const current = Number(userState.currentMissionOrder) || chapter.defaultMissionOrder || 16;
  const revealed = Array.isArray(userState.revealedSpoilers) ? userState.revealedSpoilers : [];
  const missionsByOrder = new Map((chapter.missions || []).map((m) => [m.order, m]));

  const officialTimeline = (chapter.items || []).filter((i) => i.tabs.includes('timeline'));
  const customTimeline = (userState.customItems || [])
    .filter((c) => c.targetTab === 'timeline' && (!c.chapterId || c.chapterId === chapter.id))
    .map((c) => ({
      ...c,
      tabs: ['timeline'],
      category: 'custom',
      availableFrom: 1,
      cutoffType: 'before',
      cutoffMission: Number(c.cutoffMission) || (chapter.missions?.length || 20),
      windowLabel: c.cutoffMission
        ? `${t(lang, 'customBadge')} · ${t(lang, 'beforePrefix')} #${c.cutoffMission}`
        : t(lang, 'customBadge'),
      confidence: 'verified',
      confidenceLabel: t(lang, 'customBadge'),
      trackable: false,
      spoilerSensitive: false,
      isCustom: true
    }));

  const buatSekarang = [];
  const lockoutMap = new Map();
  const spoilerShield = [];
  const dahLepas = [];

  for (const item of [...officialTimeline, ...customTimeline]) {
    const bucket = classifyTimelineItem(item, current, revealed);
    if (bucket === 'buat_sekarang') {
      buatSekarang.push(item);
    } else if (bucket === 'spoiler_shield') {
      spoilerShield.push({
        ...item,
        isRevealed: revealed.includes(item.id)
      });
    } else if (bucket === 'dah_lepas') {
      dahLepas.push(item);
    } else {
      const cutoff = Number(item.cutoffMission) || 999;
      const mission = missionsByOrder.get(cutoff);
      const groupKey = `${item.cutoffType === 'during' ? 'during' : 'before'}_${cutoff}`;
      if (!lockoutMap.has(groupKey)) {
        const prefix = item.cutoffType === 'during' ? t(lang, 'duringPrefix') : t(lang, 'beforePrefix');
        const title = mission ? `${prefix} #${mission.order} ${mission.title}` : t(lang, 'beforeChapterEnd');
        const remaining = mission ? Math.max(0, mission.order - current) : 99;
        lockoutMap.set(groupKey, {
          key: groupKey,
          cutoffMission: cutoff,
          cutoffType: item.cutoffType || 'before',
          title,
          remaining,
          urgent: remaining <= 1,
          items: []
        });
      }
      lockoutMap.get(groupKey).items.push(item);
    }
  }

  const lockoutGroups = Array.from(lockoutMap.values()).sort((a, b) => a.cutoffMission - b.cutoffMission);

  return {
    buatSekarang,
    lockoutGroups,
    spoilerShield,
    dahLepas
  };
}

export function getLockoutSummary(chapter, currentMissionOrder) {
  const current = Number(currentMissionOrder) || 1;
  return (chapter.missions || [])
    .filter((m) => (m.lockout === 'major' || m.lockout === 'point_of_no_return') && m.order > current)
    .map((m) => ({
      missionOrder: m.order,
      title: m.title,
      remaining: m.order - current,
      severity: m.lockout
    }));
}

export function getChapterProgress(chapter, userState) {
  const current = Number(userState.currentMissionOrder) || chapter.defaultMissionOrder || 16;
  const completedSet = new Set(userState.completedIds || []);
  const ignoredSet = new Set(userState.ignoredIds || []);
  const revealed = userState.revealedSpoilers || [];

  let total = 0;
  let completed = 0;
  let skipped = 0;

  for (const item of chapter.items || []) {
    if (!item.trackable) continue;
    // Keep bulk MapGenie Atlas entries checkable in Loot tab without inflating critical header progress
    if (item.atlasOptional) continue;

    // Exclude locked future spoilers until revealed or reached
    if (isSpoilerLocked(item, current, revealed)) continue;

    // Exclude already-passed timeline/prep items unless user already checked them
    const hasCutoff = typeof item.cutoffMission === 'number';
    if (hasCutoff) {
      const bucket = classifyTimelineItem(item, current, revealed);
      if (bucket === 'dah_lepas' && !completedSet.has(item.id)) {
        continue;
      }
    }

    // Dynamic Denominator (Option A): skipped items leave the target pool cleanly
    if (ignoredSet.has(item.id)) {
      skipped += 1;
      continue;
    }

    total += 1;
    if (completedSet.has(item.id)) {
      completed += 1;
    }
  }

  const percent = total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0;
  return { completed, total, skipped, percent };
}

export function evaluateSavings(rawAmount, lang = 'ms', financialGoal = null) {
  const goalType = financialGoal?.type === 'target' ? 'target' : 'cap';
  const target = Number(financialGoal?.target) > 0 ? Number(financialGoal.target) : SAVINGS_CAP;
  const parsed = Number(rawAmount);
  const amount = Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
  const clampedPercent = Math.min(100, Math.round((amount / target) * 100));

  if (amount === 0) {
    return { amount, target, goalType, clampedPercent: 0, status: 'empty', warning: null };
  }
  if (amount < target) {
    return { amount, target, goalType, clampedPercent, status: 'in_progress', warning: null };
  }
  if (goalType === 'target' || amount === target) {
    return { amount, target, goalType, clampedPercent: 100, status: 'optimal', warning: null };
  }

  const overflow = amount - target;
  return {
    amount,
    target,
    goalType,
    clampedPercent: 100,
    status: 'overflow',
    warning: t(lang, 'savingsOverflow', { over: overflow.toLocaleString('en-US') })
  };
}

export function searchItems(chapter, userState, query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return [];

  const current = Number(userState.currentMissionOrder) || chapter.defaultMissionOrder || 16;
  const revealed = userState.revealedSpoilers || [];
  const hits = [];

  for (const item of chapter.items || []) {
    // Strictly block unrevealed future spoilers from matching search queries
    if (isSpoilerLocked(item, current, revealed)) {
      continue;
    }

    const haystack = [
      item.title,
      item.summary,
      item.details,
      item.windowLabel,
      item.mapHint,
      item.copyCode
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    if (haystack.includes(q)) {
      hits.push({
        id: item.id,
        title: item.title,
        summary: item.summary,
        tabs: item.tabs,
        windowLabel: item.windowLabel || '',
        copyCode: item.copyCode || null,
        isCustom: false
      });
    }
  }

  for (const c of userState.customItems || []) {
    const haystack = [c.title, c.summary].filter(Boolean).join(' ').toLowerCase();
    if (haystack.includes(q)) {
      hits.push({
        id: c.id,
        title: c.title,
        summary: c.summary || '',
        tabs: [c.targetTab || 'notes'],
        windowLabel: 'Nota Sendiri',
        copyCode: null,
        isCustom: true
      });
    }
  }

  return hits;
}

export function sanitizeExternalUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export function buildMapEmbedUrl(item, mapProviders) {
  const base =
    sanitizeExternalUrl(mapProviders?.mapgenie?.embedUrl) ||
    'https://mapgenie.io/grand-theft-auto-6/maps/leonida';
  const rawId = item?.mapgenieId ? String(item.mapgenieId).trim() : '';
  const safeId = /^\d+$/.test(rawId) ? rawId : null;
  if (safeId) {
    return `${base}?embed=dark&locationIds=${safeId}`;
  }
  return `${base}?embed=dark`;
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
