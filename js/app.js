import { localizeChapter, localizeDbMetadata, normalizeLang, t } from './i18n.js';
import {
  createDefaultUserState,
  evaluateSavings,
  markMissionsBeforeDone,
  sanitizeExternalUrl,
  searchItems,
  toggleMissionDone
} from './state.js';
import {
  exportBackupJson,
  loadUserState,
  parseBackupJson,
  saveUserState
} from './storage.js';
import {
  renderHeader,
  renderMainContent,
  renderMissionPicker,
  renderSearchResults,
  renderSettingsDialog,
  showToast,
  updateSavingsReadoutLive
} from './ui.js';

let rawDb = null;
let enPack = null;
let userState = null;

function getViewModels() {
  const lang = normalizeLang(userState.lang);
  const localizedDb = localizeDbMetadata(rawDb, lang, enPack);
  const localizedChapter = localizeChapter(rawDb.chapters[0], lang, enPack);
  return { lang, db: localizedDb, chapter: localizedChapter };
}

function persistAndRender({ preserveScroll = true } = {}) {
  saveUserState(window.localStorage, userState);
  const { db, chapter } = getViewModels();
  const main = document.getElementById('main-content');
  const prevScroll = main.scrollTop;
  renderHeader(db, chapter, userState);
  renderMainContent(db, chapter, userState);
  if (preserveScroll) {
    main.scrollTop = prevScroll;
  } else {
    main.scrollTop = 0;
  }
}

function setLanguage(nextLang) {
  const normalized = normalizeLang(nextLang);
  if (userState.lang === normalized) return;
  userState.lang = normalized;
  persistAndRender({ preserveScroll: true });
  const { db, chapter } = getViewModels();
  const settingsDialog = document.getElementById('settings-dialog');
  if (settingsDialog?.open) {
    renderSettingsDialog(db, chapter, userState);
  }
  const missionDialog = document.getElementById('mission-dialog');
  if (missionDialog?.open) {
    renderMissionPicker(chapter, userState);
  }
  showToast(t(normalized, 'toastLangSwitched'));
}

function closeDialogSafe(dialog) {
  if (!dialog) return;
  if (typeof dialog.close === 'function' && dialog.open) {
    dialog.close();
  }
  dialog.removeAttribute('open');
}

function wireDialogLightDismiss(dialogId) {
  const dialog = document.getElementById(dialogId);
  if (!dialog) return;
  dialog.addEventListener('click', (e) => {
    const rect = dialog.getBoundingClientRect();
    const clickedOutside =
      e.target === dialog &&
      (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom);
    if (clickedOutside) {
      closeDialogSafe(dialog);
    }
  });
}

function triggerExportBackup() {
  const { lang } = getViewModels();
  const json = exportBackupJson(userState);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `leonida-companion-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast(t(lang, 'toastBackupExported'));
}

async function handleImportFile(fileInput) {
  const file = fileInput.files?.[0];
  if (!file) return;
  const { lang, chapter } = getViewModels();
  try {
    const text = await file.text();
    const result = parseBackupJson(text, chapter.defaultMissionOrder);
    if (!result.ok) {
      showToast(result.error);
    } else {
      userState = result.state;
      closeDialogSafe(document.getElementById('settings-dialog'));
      persistAndRender({ preserveScroll: false });
      showToast(t(userState.lang, 'toastBackupRestored'));
    }
  } catch {
    showToast(t(lang, 'toastBackupReadError'));
  } finally {
    fileInput.value = '';
  }
}

async function copyText(text) {
  const { lang } = getViewModels();
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    showToast(t(lang, 'toastCodeCopied', { code: text }));
  } catch {
    showToast(t(lang, 'toastCodeFallback', { code: text }));
  }
}

function bindEvents() {
  // Bottom Nav tabs
  document.getElementById('bottom-nav').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tab]');
    if (!btn) return;
    userState.activeTab = btn.dataset.tab;
    persistAndRender({ preserveScroll: false });
  });

  // Top Header Language Switch
  document.getElementById('lang-toggle-btn').addEventListener('click', () => {
    setLanguage(userState.lang === 'en' ? 'ms' : 'en');
  });

  // Top Header Buttons
  document.getElementById('mission-picker-btn').addEventListener('click', () => {
    const { chapter } = getViewModels();
    renderMissionPicker(chapter, userState);
    const dialog = document.getElementById('mission-dialog');
    dialog.showModal();
    const selectedRow = dialog.querySelector('.mission-row.is-selected');
    selectedRow?.scrollIntoView({ block: 'center' });
  });

  document.getElementById('open-search-btn').addEventListener('click', () => {
    const { lang } = getViewModels();
    const dialog = document.getElementById('search-dialog');
    const input = document.getElementById('search-input');
    input.value = '';
    renderSearchResults([], '', lang);
    dialog.showModal();
    input.focus();
  });

  document.getElementById('open-settings-btn').addEventListener('click', () => {
    const dialog = document.getElementById('settings-dialog');
    if (dialog.open) {
      closeDialogSafe(dialog);
      return;
    }
    const { db, chapter } = getViewModels();
    renderSettingsDialog(db, chapter, userState);
    dialog.showModal();
  });

  // Close buttons on all dialogs (works reliably in standard browsers & VS Code Live Preview)
  document.addEventListener('click', (e) => {
    const closeBtn = e.target.closest('[data-close-dialog]');
    if (!closeBtn) return;
    e.stopPropagation();
    closeDialogSafe(document.getElementById(closeBtn.dataset.closeDialog));
  });

  // Explicit Escape fallback for embedded webviews (e.g. VS Code Live Preview)
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const openDialogs = Array.from(document.querySelectorAll('dialog[open]'));
    if (openDialogs.length > 0) {
      e.preventDefault();
      closeDialogSafe(openDialogs[openDialogs.length - 1]);
    }
  });

  wireDialogLightDismiss('mission-dialog');
  wireDialogLightDismiss('search-dialog');
  wireDialogLightDismiss('settings-dialog');
  wireDialogLightDismiss('confirm-dialog');

  // Mission Picker: filter, mark done, bulk mark before current, or select current mission
  const missionDialog = document.getElementById('mission-dialog');
  missionDialog.addEventListener('click', (e) => {
    const { lang, chapter } = getViewModels();
    const filterBtn = e.target.closest('[data-mission-filter]');
    if (filterBtn) {
      userState.missionFilter = filterBtn.dataset.missionFilter;
      saveUserState(window.localStorage, userState);
      renderMissionPicker(chapter, userState);
      return;
    }

    const bulkBtn = e.target.closest('[data-mark-missions-before]');
    if (bulkBtn) {
      const beforeOrder = Number(bulkBtn.dataset.markMissionsBefore);
      userState.completedMissions = markMissionsBeforeDone(userState.completedMissions, beforeOrder);
      saveUserState(window.localStorage, userState);
      renderMissionPicker(chapter, userState);
      showToast(t(lang, 'toastBulkMissionsDone', { end: beforeOrder - 1 }));
      return;
    }

    const toggleDoneBtn = e.target.closest('[data-toggle-mission-done]');
    if (toggleDoneBtn) {
      const order = Number(toggleDoneBtn.dataset.toggleMissionDone);
      userState.completedMissions = toggleMissionDone(userState.completedMissions, order);
      saveUserState(window.localStorage, userState);
      renderMissionPicker(chapter, userState);
      return;
    }

    const selectBtn = e.target.closest('[data-select-mission]');
    if (selectBtn) {
      const order = Number(selectBtn.dataset.selectMission);
      if (!Number.isInteger(order)) return;
      userState.currentMissionOrder = order;
      closeDialogSafe(missionDialog);
      const mission = chapter.missions.find((m) => m.order === order);
      persistAndRender({ preserveScroll: false });
      if (mission) {
        showToast(t(lang, 'toastMissionSwitched', { order: mission.order, title: mission.title }));
      }
    }
  });

  // Settings Dialog actions
  const settingsDialog = document.getElementById('settings-dialog');
  settingsDialog.addEventListener('click', (e) => {
    const langChoice = e.target.closest('[data-set-lang]');
    if (langChoice) {
      setLanguage(langChoice.dataset.setLang);
      return;
    }
    if (e.target.closest('[data-toggle-hide-completed]')) {
      userState.hideCompleted = !userState.hideCompleted;
      persistAndRender({ preserveScroll: true });
      const { db, chapter } = getViewModels();
      renderSettingsDialog(db, chapter, userState);
      return;
    }
    if (e.target.closest('[data-export-backup]')) {
      triggerExportBackup();
      return;
    }
    if (e.target.closest('[data-open-reset]')) {
      closeDialogSafe(settingsDialog);
      document.getElementById('confirm-dialog').showModal();
    }
  });

  settingsDialog.addEventListener('change', (e) => {
    if (e.target.classList.contains('import-backup-file')) {
      handleImportFile(e.target);
    }
  });

  // Search modal input & result click
  document.getElementById('search-input').addEventListener('input', (e) => {
    const { lang, chapter } = getViewModels();
    const q = e.target.value;
    const hits = searchItems(chapter, userState, q);
    renderSearchResults(hits, q, lang);
  });

  document.getElementById('search-results').addEventListener('click', (e) => {
    const hit = e.target.closest('[data-jump-item]');
    if (!hit) return;
    const targetTab = hit.dataset.jumpTab || 'timeline';
    const itemId = hit.dataset.jumpItem;
    closeDialogSafe(document.getElementById('search-dialog'));

    if (userState.activeTab !== targetTab || userState.hideCompleted) {
      userState.activeTab = targetTab;
      userState.hideCompleted = false;
      persistAndRender({ preserveScroll: false });
    }

    requestAnimationFrame(() => {
      const card = document.querySelector(`[data-item-id="${CSS.escape(itemId)}"]`);
      if (card) {
        const parentDetails = card.closest('details');
        if (parentDetails) parentDetails.open = true;
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  });

  // Main content delegated clicks
  const main = document.getElementById('main-content');
  main.addEventListener('click', (e) => {
    const { lang } = getViewModels();

    const checkBtn = e.target.closest('[data-toggle-check]');
    if (checkBtn) {
      const id = checkBtn.dataset.toggleCheck;
      const set = new Set(userState.completedIds);
      if (set.has(id)) {
        set.delete(id);
      } else {
        set.add(id);
      }
      userState.completedIds = Array.from(set);
      persistAndRender({ preserveScroll: true });
      return;
    }

    const hideBtn = e.target.closest('[data-toggle-hide-completed]');
    if (hideBtn) {
      userState.hideCompleted = !userState.hideCompleted;
      persistAndRender({ preserveScroll: true });
      return;
    }

    const spoilerBtn = e.target.closest('[data-toggle-spoiler]');
    if (spoilerBtn) {
      const id = spoilerBtn.dataset.toggleSpoiler;
      const set = new Set(userState.revealedSpoilers);
      if (set.has(id)) {
        set.delete(id);
        showToast(t(lang, 'toastSpoilerHidden'));
      } else {
        set.add(id);
        showToast(t(lang, 'toastSpoilerRevealed'));
      }
      userState.revealedSpoilers = Array.from(set);
      persistAndRender({ preserveScroll: true });
      return;
    }

    const lootFilterBtn = e.target.closest('[data-loot-filter]');
    if (lootFilterBtn) {
      userState.lootFilter = lootFilterBtn.dataset.lootFilter;
      persistAndRender({ preserveScroll: true });
      return;
    }

    const copyBtn = e.target.closest('[data-copy-code]');
    if (copyBtn) {
      copyText(copyBtn.dataset.copyCode);
      return;
    }

    const setSavingsBtn = e.target.closest('[data-set-savings]');
    if (setSavingsBtn) {
      const val = Number(setSavingsBtn.dataset.setSavings) || 0;
      userState.savingsAmount = val;
      if (val === 5000 && !userState.completedIds.includes('prep_family_savings')) {
        userState.completedIds = [...userState.completedIds, 'prep_family_savings'];
      }
      persistAndRender({ preserveScroll: true });
      showToast(t(lang, 'toastSavingsSet'));
      return;
    }

    const deleteBtn = e.target.closest('[data-delete-custom]');
    if (deleteBtn) {
      const id = deleteBtn.dataset.deleteCustom;
      userState.customItems = userState.customItems.filter((c) => c.id !== id);
      userState.completedIds = userState.completedIds.filter((cid) => cid !== id);
      persistAndRender({ preserveScroll: true });
      showToast(t(lang, 'toastCustomDeleted'));
      return;
    }

    if (e.target.closest('#export-backup-btn')) {
      triggerExportBackup();
      return;
    }

    if (e.target.closest('#open-reset-btn')) {
      document.getElementById('confirm-dialog').showModal();
    }
  });

  // Live BuckMe Savings input without destroying input focus
  main.addEventListener('input', (e) => {
    if (e.target.id !== 'savings-input') return;
    const { lang } = getViewModels();
    const evalResult = evaluateSavings(e.target.value, lang);
    userState.savingsAmount = evalResult.amount;
    saveUserState(window.localStorage, userState);
    updateSavingsReadoutLive(e.target.value, lang);
  });

  // Custom item form submit
  main.addEventListener('submit', (e) => {
    if (e.target.id !== 'custom-item-form') return;
    e.preventDefault();
    const { lang } = getViewModels();
    const titleEl = document.getElementById('custom-title');
    const tabEl = document.getElementById('custom-tab');
    const cutoffEl = document.getElementById('custom-cutoff');
    const summaryEl = document.getElementById('custom-summary');
    const urlEl = document.getElementById('custom-url');

    const title = titleEl.value.trim();
    if (!title) return;

    const rawUrl = urlEl.value.trim();
    const safeUrl = sanitizeExternalUrl(rawUrl);
    if (rawUrl && !safeUrl) {
      showToast(t(lang, 'toastBadUrl'));
      return;
    }

    const newItem = {
      id: `custom_${Date.now().toString(36)}`,
      title: title.slice(0, 140),
      targetTab: tabEl.value,
      cutoffMission: cutoffEl.value ? Number(cutoffEl.value) : null,
      summary: summaryEl.value.trim().slice(0, 600),
      mapUrl: safeUrl
    };

    userState.customItems = [newItem, ...userState.customItems];
    persistAndRender({ preserveScroll: false });
    showToast(t(lang, 'toastCustomAdded'));
  });

  // Import backup JSON file
  main.addEventListener('change', async (e) => {
    if (e.target.id !== 'import-backup-input') return;
    await handleImportFile(e.target);
  });

  // Confirm Reset (preserves user's chosen language)
  document.getElementById('confirm-reset-btn').addEventListener('click', () => {
    const keepLang = normalizeLang(userState.lang);
    const { chapter } = getViewModels();
    userState = createDefaultUserState(chapter.defaultMissionOrder);
    userState.lang = keepLang;
    closeDialogSafe(document.getElementById('confirm-dialog'));
    persistAndRender({ preserveScroll: false });
    showToast(t(keepLang, 'toastResetDone'));
  });
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Ignore registration failures in restricted preview contexts
    });
  }
}

async function init() {
  try {
    const [dbRes, enRes] = await Promise.all([
      fetch('./data/chapters.json'),
      fetch('./data/chapters-en.json').catch(() => null)
    ]);
    if (!dbRes.ok) throw new Error(`HTTP ${dbRes.status}`);
    rawDb = await dbRes.json();
    if (enRes && enRes.ok) {
      enPack = await enRes.json();
    }

    userState = loadUserState(window.localStorage, rawDb.chapters[0].defaultMissionOrder);
    const { db, chapter } = getViewModels();

    bindEvents();
    renderHeader(db, chapter, userState);
    renderMainContent(db, chapter, userState);
    registerServiceWorker();
  } catch (err) {
    const main = document.getElementById('main-content');
    main.innerHTML = `<div class="empty-state">${t('ms', 'loadError')} (${err.message})</div>`;
  }
}

init();
