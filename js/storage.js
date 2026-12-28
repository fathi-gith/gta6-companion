import { createDefaultUserState, sanitizeExternalUrl } from './state.js';

export const STORAGE_KEY = 'leonida_companion_v1';
export const BACKUP_APP_ID = 'gta6-leonida-companion';

const VALID_TABS = new Set(['timeline', 'loot', 'prep', 'notes']);
const VALID_CUSTOM_TABS = new Set(['timeline', 'loot', 'notes']);
const VALID_LOOT_FILTERS = new Set(['all', 'weapon', 'op', 'loot', 'mystery', 'book', 'style', 'incomplete']);
const VALID_MISSION_FILTERS = new Set(['all', 'todo', 'done']);
const VALID_MOSES_SORTS = new Set(['roi', 'storage']);

function normalizeUserState(raw, fallbackMissionOrder = 16) {
  const base = createDefaultUserState(fallbackMissionOrder);
  if (!raw || typeof raw !== 'object') return base;

  if (raw.lang === 'en' || raw.lang === 'ms') {
    base.lang = raw.lang;
  }

  if (typeof raw.activeChapterId === 'string' && /^ch\d+$/.test(raw.activeChapterId)) {
    base.activeChapterId = raw.activeChapterId;
  }

  const missionOrder = Number(raw.currentMissionOrder);
  if (Number.isInteger(missionOrder) && missionOrder >= 1 && missionOrder <= 50) {
    base.currentMissionOrder = missionOrder;
  }

  if (typeof raw.activeTab === 'string' && VALID_TABS.has(raw.activeTab)) {
    base.activeTab = raw.activeTab;
  }

  if (typeof raw.lootFilter === 'string' && VALID_LOOT_FILTERS.has(raw.lootFilter)) {
    base.lootFilter = raw.lootFilter;
  }

  if (typeof raw.missionFilter === 'string' && VALID_MISSION_FILTERS.has(raw.missionFilter)) {
    base.missionFilter = raw.missionFilter;
  }

  if (typeof raw.mosesSort === 'string' && VALID_MOSES_SORTS.has(raw.mosesSort)) {
    base.mosesSort = raw.mosesSort;
  }

  base.hideCompleted = Boolean(raw.hideCompleted);

  const seenVer = Number(raw.lastSeenDataVersion);
  if (Number.isInteger(seenVer) && seenVer >= 1) {
    base.lastSeenDataVersion = seenVer;
  }

  if (Array.isArray(raw.dismissedNewIds)) {
    base.dismissedNewIds = [...new Set(raw.dismissedNewIds.filter((x) => typeof x === 'string' && x.length > 0))];
  }

  if (Array.isArray(raw.completedIds)) {
    base.completedIds = [...new Set(raw.completedIds.filter((x) => typeof x === 'string' && x.length > 0))];
  }

  if (Array.isArray(raw.ignoredIds)) {
    const doneSet = new Set(base.completedIds);
    base.ignoredIds = [
      ...new Set(raw.ignoredIds.filter((x) => typeof x === 'string' && x.length > 0 && !doneSet.has(x)))
    ];
  }

  if (Array.isArray(raw.completedMissions)) {
    base.completedMissions = [
      ...new Set(
        raw.completedMissions
          .map((n) => Number(n))
          .filter((n) => Number.isInteger(n) && n >= 1 && n <= 50)
      )
    ].sort((a, b) => a - b);
  }

  if (Array.isArray(raw.revealedSpoilers)) {
    base.revealedSpoilers = [...new Set(raw.revealedSpoilers.filter((x) => typeof x === 'string' && x.length > 0))];
  }

  const savings = Number(raw.savingsAmount);
  base.savingsAmount = Number.isFinite(savings) && savings >= 0 ? Math.floor(savings) : 0;

  if (raw.chapterProgress && typeof raw.chapterProgress === 'object' && !Array.isArray(raw.chapterProgress)) {
    const cleanProgress = {};
    for (const [chId, entry] of Object.entries(raw.chapterProgress)) {
      if (!/^ch\d+$/.test(chId) || !entry || typeof entry !== 'object') continue;
      const mOrder = Number(entry.currentMissionOrder);
      const cMissions = Array.isArray(entry.completedMissions)
        ? [...new Set(entry.completedMissions.map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 50))].sort((a, b) => a - b)
        : [];
      const chSavings = Number(entry.savingsAmount);
      cleanProgress[chId] = {
        currentMissionOrder: Number.isInteger(mOrder) && mOrder >= 1 && mOrder <= 50 ? mOrder : 1,
        completedMissions: cMissions,
        savingsAmount: Number.isFinite(chSavings) && chSavings >= 0 ? Math.floor(chSavings) : 0
      };
    }
    base.chapterProgress = cleanProgress;
  }

  if (Array.isArray(raw.customItems)) {
    base.customItems = raw.customItems
      .filter((c) => c && typeof c === 'object' && typeof c.id === 'string' && typeof c.title === 'string' && c.title.trim().length > 0)
      .slice(0, 200)
      .map((c) => {
        const cutoff = Number(c.cutoffMission);
        return {
          id: c.id.slice(0, 64),
          chapterId: typeof c.chapterId === 'string' && /^ch\d+$/.test(c.chapterId) ? c.chapterId : 'ch1',
          title: c.title.trim().slice(0, 140),
          targetTab: VALID_CUSTOM_TABS.has(c.targetTab) ? c.targetTab : 'notes',
          cutoffMission: Number.isInteger(cutoff) && cutoff >= 1 && cutoff <= 50 ? cutoff : null,
          summary: typeof c.summary === 'string' ? c.summary.trim().slice(0, 600) : '',
          mapUrl: sanitizeExternalUrl(c.mapUrl)
        };
      });
  }

  return base;
}

export function loadUserState(storage, fallbackMissionOrder = 16) {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return createDefaultUserState(fallbackMissionOrder);
    const parsed = JSON.parse(raw);
    return normalizeUserState(parsed, fallbackMissionOrder);
  } catch {
    return createDefaultUserState(fallbackMissionOrder);
  }
}

export function saveUserState(storage, userState) {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(userState));
  } catch {
    // Ignore quota/private-mode storage write failures gracefully
  }
}

export function exportBackupJson(userState) {
  const payload = {
    app: BACKUP_APP_ID,
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    state: userState
  };
  return JSON.stringify(payload, null, 2);
}

export function parseBackupJson(jsonString, fallbackMissionOrder = 16) {
  if (typeof jsonString !== 'string' || jsonString.trim().length === 0) {
    return { ok: false, error: 'Fail backup kosong.' };
  }
  if (jsonString.length > 500_000) {
    return { ok: false, error: 'Saiz fail backup terlalu besar.' };
  }

  let parsed;
  try {
    parsed = JSON.parse(jsonString);
  } catch {
    return { ok: false, error: 'Format JSON tidak sah. Sila pilih fail backup Leonida Companion yang betul.' };
  }

  if (!parsed || typeof parsed !== 'object' || parsed.app !== BACKUP_APP_ID || !parsed.state || typeof parsed.state !== 'object') {
    return { ok: false, error: 'Fail ini bukan fail backup GTA 6 Leonida Companion.' };
  }

  const state = normalizeUserState(parsed.state, fallbackMissionOrder);
  return { ok: true, state };
}
