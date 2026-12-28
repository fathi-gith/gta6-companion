import { localizeChapter, localizeDbMetadata, normalizeLang, t } from './i18n.js';
import {
  createDefaultUserState,
  escapeHtml,
  evaluateSavings,
  getActiveChapter,
  getUnseenUpdateSummary,
  markMissionsBeforeDone,
  mergeAtlasOverlay,
  sanitizeExternalUrl,
  searchItems,
  switchActiveChapter,
  toggleMissionDone
} from './state.js';
import {
  exportBackupJson,
  loadUserState,
  parseBackupJson,
  saveUserState
} from './storage.js';
import {
  patchItemStateInPlace,
  patchMissionRowInPlace,
  renderHeader,
  renderMainContent,
  renderMapSheet,
  renderMissionPicker,
  renderSearchResults,
  renderSettingsDialog,
  renderUpdatesDialog,
  showToast,
  updateSavingsReadoutLive
} from './ui.js';

const TAB_ORDER = { timeline: 0, loot: 1, prep: 2, notes: 3 };
const REDUCED_MOTION = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

let rawDb = null;
let enPack = null;
let userState = null;

function getViewModels() {
  const lang = normalizeLang(userState.lang);
  const localizedDb = localizeDbMetadata(rawDb, lang, enPack);
  const rawChapter = getActiveChapter(rawDb, userState);
  const localizedChapter = localizeChapter(rawChapter, lang, enPack);
  return { lang, db: localizedDb, chapter: localizedChapter };
}

function handleSwitchChapter(chapterId) {
  const target = (rawDb?.chapters || []).find((c) => c.id === chapterId && c.unlocked);
  if (!target || target.id === userState.activeChapterId) return;
  userState = switchActiveChapter(userState, target);
  persistAndRender({ preserveScroll: false, transition: 'fade' });
  const { lang, db, chapter } = getViewModels();
  const settingsDialog = document.getElementById('settings-dialog');
  if (settingsDialog?.open) {
    renderSettingsDialog(db, chapter, userState);
  }
  showToast(t(lang, 'chapterSwitched', { num: chapter.number, title: chapter.title }));
}

function persistAndRender({ preserveScroll = true, transition = 'none', justUnmaskedId = null } = {}) {
  saveUserState(window.localStorage, userState);
  const { db, chapter } = getViewModels();
  const main = document.getElementById('main-content');
  const prevScroll = main.scrollTop;
  renderHeader(db, chapter, userState);
  renderMainContent(db, chapter, userState, { transition, justUnmaskedId });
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
  persistAndRender({ preserveScroll: true, transition: 'fade' });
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

function openDialogAnimated(dialog) {
  if (!dialog) return;
  dialog.classList.remove('is-closing');
  if (!dialog.open) {
    dialog.showModal();
  }
}

function closeDialogAnimated(dialog) {
  if (!dialog || !dialog.open || dialog.classList.contains('is-closing')) return;
  const clearMapIfNeeded = () => {
    if (dialog.id === 'map-dialog') {
      const iframe = document.getElementById('map-iframe');
      if (iframe) {
        iframe.onload = null;
        iframe.src = 'about:blank';
      }
    }
  };
  if (REDUCED_MOTION()) {
    dialog.close();
    dialog.removeAttribute('open');
    clearMapIfNeeded();
    return;
  }
  dialog.classList.add('is-closing');
  const finish = () => {
    dialog.classList.remove('is-closing');
    if (dialog.open) dialog.close();
    dialog.removeAttribute('open');
    clearMapIfNeeded();
  };
  setTimeout(finish, 200);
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
      closeDialogAnimated(dialog);
    }
  });
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    closeDialogAnimated(dialog);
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
      closeDialogAnimated(document.getElementById('settings-dialog'));
      persistAndRender({ preserveScroll: false, transition: 'fade' });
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

function performReset() {
  const keepLang = normalizeLang(userState.lang);
  const { chapter } = getViewModels();
  userState = createDefaultUserState(chapter.defaultMissionOrder);
  userState.lang = keepLang;
  closeDialogAnimated(document.getElementById('confirm-dialog'));
  persistAndRender({ preserveScroll: false, transition: 'fade' });
  showToast(t(keepLang, 'toastResetDone'));
}

function wireHoldToConfirmReset() {
  const btn = document.getElementById('confirm-reset-btn');
  if (!btn) return;
  let holdTimer = null;
  let completedHold = false;

  const startHold = () => {
    if (holdTimer) return;
    completedHold = false;
    btn.classList.add('is-holding');
    holdTimer = setTimeout(() => {
      completedHold = true;
      holdTimer = null;
      btn.classList.remove('is-holding');
      performReset();
    }, 1300);
  };

  const cancelHold = (notifyEarly = false) => {
    if (!holdTimer) return;
    clearTimeout(holdTimer);
    holdTimer = null;
    btn.classList.remove('is-holding');
    if (notifyEarly && !completedHold) {
      const { lang } = getViewModels();
      showToast(t(lang, 'toastHoldHint'));
    }
  };

  btn.addEventListener('pointerdown', (e) => {
    if (e.button && e.button !== 0) return;
    startHold();
  });
  btn.addEventListener('pointerup', () => cancelHold(true));
  btn.addEventListener('pointerleave', () => cancelHold(false));
  btn.addEventListener('pointercancel', () => cancelHold(false));

  btn.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
      e.preventDefault();
      startHold();
    }
  });
  btn.addEventListener('keyup', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      cancelHold(true);
    }
  });
}

function bindEvents() {
  // Bottom Nav tabs with directional slide transition
  document.getElementById('bottom-nav').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tab]');
    if (!btn) return;
    const nextTab = btn.dataset.tab;
    if (nextTab === userState.activeTab) return;
    const prevIdx = TAB_ORDER[userState.activeTab] ?? 0;
    const nextIdx = TAB_ORDER[nextTab] ?? 0;
    const dir = nextIdx > prevIdx ? 'right' : 'left';
    userState.activeTab = nextTab;
    persistAndRender({ preserveScroll: false, transition: dir });
  });

  // Top Header Language Switch & Chapter Switcher
  document.getElementById('lang-toggle-btn').addEventListener('click', () => {
    setLanguage(userState.lang === 'en' ? 'ms' : 'en');
  });

  document.getElementById('chapter-switcher')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-switch-chapter]');
    if (!btn) return;
    handleSwitchChapter(btn.dataset.switchChapter);
  });

  // Top Header Buttons
  document.getElementById('mission-picker-btn').addEventListener('click', () => {
    const { chapter } = getViewModels();
    renderMissionPicker(chapter, userState);
    const dialog = document.getElementById('mission-dialog');
    openDialogAnimated(dialog);
    requestAnimationFrame(() => {
      dialog.querySelector('.mission-row.is-selected')?.scrollIntoView({ block: 'center' });
    });
  });

  document.getElementById('open-search-btn').addEventListener('click', () => {
    const { lang } = getViewModels();
    const dialog = document.getElementById('search-dialog');
    const input = document.getElementById('search-input');
    input.value = '';
    renderSearchResults([], '', lang);
    openDialogAnimated(dialog);
    input.focus();
  });

  document.getElementById('open-settings-btn').addEventListener('click', () => {
    const dialog = document.getElementById('settings-dialog');
    if (dialog.open) {
      closeDialogAnimated(dialog);
      return;
    }
    const { db, chapter } = getViewModels();
    renderSettingsDialog(db, chapter, userState);
    openDialogAnimated(dialog);
  });

  // Close buttons on all dialogs
  document.addEventListener('click', (e) => {
    const closeBtn = e.target.closest('[data-close-dialog]');
    if (!closeBtn) return;
    e.stopPropagation();
    closeDialogAnimated(document.getElementById(closeBtn.dataset.closeDialog));
  });

  // Explicit Escape fallback for embedded webviews (e.g. VS Code Live Preview)
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const openDialogs = Array.from(document.querySelectorAll('dialog[open]'));
    if (openDialogs.length > 0) {
      e.preventDefault();
      closeDialogAnimated(openDialogs[openDialogs.length - 1]);
    }
  });

  wireDialogLightDismiss('mission-dialog');
  wireDialogLightDismiss('search-dialog');
  wireDialogLightDismiss('settings-dialog');
  wireDialogLightDismiss('confirm-dialog');
  wireDialogLightDismiss('map-dialog');
  wireDialogLightDismiss('updates-dialog');
  wireHoldToConfirmReset();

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
      userState.completedMissions = toggleMissionDone(
        userState.completedMissions,
        order,
        chapter.missions.length
      );
      saveUserState(window.localStorage, userState);
      if (userState.missionFilter === 'all') {
        patchMissionRowInPlace(chapter, userState, order);
      } else {
        const scrollEl = missionDialog.querySelector('.sheet-scroll');
        const prevTop = scrollEl ? scrollEl.scrollTop : 0;
        renderMissionPicker(chapter, userState);
        if (scrollEl) scrollEl.scrollTop = prevTop;
      }
      return;
    }

    const selectBtn = e.target.closest('[data-select-mission]');
    if (selectBtn) {
      const order = Number(selectBtn.dataset.selectMission);
      if (!Number.isInteger(order)) return;
      userState.currentMissionOrder = order;
      closeDialogAnimated(missionDialog);
      const mission = chapter.missions.find((m) => m.order === order);
      persistAndRender({ preserveScroll: false, transition: 'fade' });
      if (mission) {
        showToast(t(lang, 'toastMissionSwitched', { order: mission.order, title: mission.title }));
      }
    }
  });

  // Settings Dialog actions
  const settingsDialog = document.getElementById('settings-dialog');
  settingsDialog.addEventListener('click', (e) => {
    const chBtn = e.target.closest('[data-switch-chapter]');
    if (chBtn) {
      handleSwitchChapter(chBtn.dataset.switchChapter);
      return;
    }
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
      closeDialogAnimated(settingsDialog);
      setTimeout(() => openDialogAnimated(document.getElementById('confirm-dialog')), 210);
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
    closeDialogAnimated(document.getElementById('search-dialog'));

    if (userState.activeTab !== targetTab || userState.hideCompleted) {
      userState.activeTab = targetTab;
      userState.hideCompleted = false;
      persistAndRender({ preserveScroll: false, transition: 'fade' });
    }

    requestAnimationFrame(() => {
      const card = document.querySelector(`[data-item-id="${CSS.escape(itemId)}"]`);
      if (card) {
        const parentDetails = card.closest('details');
        if (parentDetails) parentDetails.open = true;
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        card.classList.add('item-card--flash');
        setTimeout(() => card.classList.remove('item-card--flash'), 400);
      }
    });
  });

  // Updates Dialog actions (jump to new item or mark all read)
  const updatesDialog = document.getElementById('updates-dialog');
  updatesDialog.addEventListener('click', (e) => {
    const { lang, db, chapter } = getViewModels();
    const jumpBtn = e.target.closest('[data-update-jump-item]');
    if (jumpBtn) {
      const targetTab = jumpBtn.dataset.updateJumpTab || 'timeline';
      const itemId = jumpBtn.dataset.updateJumpItem;
      closeDialogAnimated(updatesDialog);
      userState.activeTab = targetTab;
      userState.hideCompleted = false;
      persistAndRender({ preserveScroll: false, transition: 'fade' });
      requestAnimationFrame(() => {
        const card = document.querySelector(`[data-item-id="${CSS.escape(itemId)}"]`);
        if (card) {
          card.scrollIntoView({ behavior: 'smooth', block: 'center' });
          card.classList.add('item-card--flash');
          setTimeout(() => card.classList.remove('item-card--flash'), 400);
        }
      });
      return;
    }

    if (e.target.closest('[data-mark-updates-read]')) {
      const summary = getUnseenUpdateSummary(db, chapter, userState);
      userState.lastSeenDataVersion = summary.latestVersion;
      userState.dismissedNewIds = Array.from(
        new Set([...(userState.dismissedNewIds || []), ...summary.allActiveNewIds])
      );
      closeDialogAnimated(updatesDialog);
      persistAndRender({ preserveScroll: true });
      showToast(t(lang, 'toastUpdatesRead'));
    }
  });

  // Main content delegated clicks
  const main = document.getElementById('main-content');
  main.addEventListener('click', (e) => {
    const { lang, db, chapter } = getViewModels();

    const checkBtn = e.target.closest('[data-toggle-check]');
    if (checkBtn) {
      const id = checkBtn.dataset.toggleCheck;
      const doneSet = new Set(userState.completedIds);
      const skipSet = new Set(userState.ignoredIds || []);
      let isNowChecked;
      if (doneSet.has(id)) {
        doneSet.delete(id);
        isNowChecked = false;
      } else {
        doneSet.add(id);
        skipSet.delete(id);
        isNowChecked = true;
      }
      userState.completedIds = Array.from(doneSet);
      userState.ignoredIds = Array.from(skipSet);
      saveUserState(window.localStorage, userState);

      const mustReflow =
        (userState.activeTab === 'timeline' && userState.hideCompleted) ||
        (userState.activeTab === 'loot' && userState.lootFilter === 'incomplete');

      if (mustReflow) {
        persistAndRender({ preserveScroll: true });
      } else {
        patchItemStateInPlace(id, { isChecked: isNowChecked, isSkipped: skipSet.has(id) }, lang);
        renderHeader(db, chapter, userState);
        const booksLabel = document.getElementById('books-count-label');
        if (booksLabel) {
          const activeBooks = chapter.items.filter((i) => i.category === 'book' && !skipSet.has(i.id));
          booksLabel.textContent = `${activeBooks.filter((b) => doneSet.has(b.id)).length} / ${activeBooks.length}`;
        }
        const lootLabel = document.getElementById('loot-atlas-progress');
        if (lootLabel) {
          const customLootIds = (userState.customItems || []).filter((c) => c.targetTab === 'loot' && (!c.chapterId || c.chapterId === chapter.id)).map((c) => c.id);
          const allLootIds = [...chapter.items.filter((i) => i.tabs.includes('loot')).map((i) => i.id), ...customLootIds];
          const activeLootIds = allLootIds.filter((lid) => !skipSet.has(lid));
          lootLabel.textContent = `${activeLootIds.filter((lid) => doneSet.has(lid)).length}/${activeLootIds.length}`;
        }
      }
      return;
    }

    const skipBtn = e.target.closest('[data-toggle-skip]');
    if (skipBtn) {
      const id = skipBtn.dataset.toggleSkip;
      const doneSet = new Set(userState.completedIds);
      const skipSet = new Set(userState.ignoredIds || []);
      let isNowSkipped;
      if (skipSet.has(id)) {
        skipSet.delete(id);
        isNowSkipped = false;
        showToast(t(lang, 'toastRestored'));
      } else {
        skipSet.add(id);
        doneSet.delete(id);
        isNowSkipped = true;
        showToast(t(lang, 'toastSkipped'));
      }
      userState.completedIds = Array.from(doneSet);
      userState.ignoredIds = Array.from(skipSet);
      saveUserState(window.localStorage, userState);

      const mustReflow =
        (userState.activeTab === 'timeline' && userState.hideCompleted) ||
        (userState.activeTab === 'loot' && userState.lootFilter === 'incomplete');

      if (mustReflow) {
        persistAndRender({ preserveScroll: true });
      } else {
        patchItemStateInPlace(id, { isChecked: false, isSkipped: isNowSkipped }, lang);
        renderHeader(db, chapter, userState);
        const booksLabel = document.getElementById('books-count-label');
        if (booksLabel) {
          const activeBooks = chapter.items.filter((i) => i.category === 'book' && !skipSet.has(i.id));
          booksLabel.textContent = `${activeBooks.filter((b) => doneSet.has(b.id)).length} / ${activeBooks.length}`;
        }
        const lootLabel = document.getElementById('loot-atlas-progress');
        if (lootLabel) {
          const customLootIds = (userState.customItems || []).filter((c) => c.targetTab === 'loot' && (!c.chapterId || c.chapterId === chapter.id)).map((c) => c.id);
          const allLootIds = [...chapter.items.filter((i) => i.tabs.includes('loot')).map((i) => i.id), ...customLootIds];
          const activeLootIds = allLootIds.filter((lid) => !skipSet.has(lid));
          lootLabel.textContent = `${activeLootIds.filter((lid) => doneSet.has(lid)).length}/${activeLootIds.length}`;
        }
      }
      return;
    }

    const hideBtn = e.target.closest('[data-toggle-hide-completed]');
    if (hideBtn) {
      userState.hideCompleted = !userState.hideCompleted;
      persistAndRender({ preserveScroll: true, transition: 'fade' });
      return;
    }

    const spoilerBtn = e.target.closest('[data-toggle-spoiler]');
    if (spoilerBtn) {
      const id = spoilerBtn.dataset.toggleSpoiler;
      const set = new Set(userState.revealedSpoilers);
      let unmaskedId = null;
      if (set.has(id)) {
        set.delete(id);
        showToast(t(lang, 'toastSpoilerHidden'));
      } else {
        set.add(id);
        unmaskedId = id;
        showToast(t(lang, 'toastSpoilerRevealed'));
      }
      userState.revealedSpoilers = Array.from(set);
      persistAndRender({ preserveScroll: true, justUnmaskedId: unmaskedId });
      return;
    }

    const lootFilterBtn = e.target.closest('[data-loot-filter]');
    if (lootFilterBtn) {
      userState.lootFilter = lootFilterBtn.dataset.lootFilter;
      persistAndRender({ preserveScroll: true, transition: 'fade' });
      return;
    }

    if (e.target.closest('[data-toggle-moses-sort]')) {
      userState.mosesSort = userState.mosesSort === 'storage' ? 'roi' : 'storage';
      persistAndRender({ preserveScroll: true });
      requestAnimationFrame(() => {
        const btn = document.querySelector('[data-toggle-moses-sort]');
        const acc = btn?.closest('details');
        if (acc) acc.open = true;
      });
      return;
    }

    if (e.target.closest('[data-open-updates]')) {
      renderUpdatesDialog(db, chapter, userState);
      openDialogAnimated(document.getElementById('updates-dialog'));
      return;
    }

    if (e.target.closest('[data-dismiss-update-banner]')) {
      userState.lastSeenDataVersion = Number(db.dataVersion) || 1;
      persistAndRender({ preserveScroll: true });
      return;
    }

    const openMapBtn = e.target.closest('[data-open-map]');
    if (openMapBtn) {
      const itemId = openMapBtn.dataset.openMap;
      const item = chapter.items.find((i) => i.id === itemId);
      if (item) {
        renderMapSheet(item, db, lang);
        openDialogAnimated(document.getElementById('map-dialog'));
      }
      return;
    }

    const copyBtn = e.target.closest('[data-copy-code]');
    if (copyBtn) {
      copyText(copyBtn.dataset.copyCode);
      return;
    }

    const switchChBtn = e.target.closest('[data-switch-chapter]');
    if (switchChBtn) {
      handleSwitchChapter(switchChBtn.dataset.switchChapter);
      return;
    }

    const setSavingsBtn = e.target.closest('[data-set-savings]');
    if (setSavingsBtn) {
      const val = Number(setSavingsBtn.dataset.setSavings) || 0;
      userState.savingsAmount = val;
      const goalItemId = chapter.financialGoal?.linkedItemId || 'prep_family_savings';
      const targetVal = chapter.financialGoal?.target || 5000;
      if (val >= targetVal && !userState.completedIds.includes(goalItemId)) {
        userState.completedIds = [...userState.completedIds, goalItemId];
      }
      persistAndRender({ preserveScroll: true });
      showToast(
        chapter.financialGoal?.type === 'target'
          ? t(lang, 'targetReachedOptimal', { target: targetVal.toLocaleString('en-US') })
          : t(lang, 'toastSavingsSet')
      );
      return;
    }

    const deleteBtn = e.target.closest('[data-delete-custom]');
    if (deleteBtn) {
      const id = deleteBtn.dataset.deleteCustom;
      userState.customItems = userState.customItems.filter((c) => c.id !== id);
      userState.completedIds = userState.completedIds.filter((cid) => cid !== id);
      userState.ignoredIds = (userState.ignoredIds || []).filter((iid) => iid !== id);
      persistAndRender({ preserveScroll: true });
      showToast(t(lang, 'toastCustomDeleted'));
      return;
    }

    if (e.target.closest('#export-backup-btn')) {
      triggerExportBackup();
      return;
    }

    if (e.target.closest('#open-reset-btn')) {
      openDialogAnimated(document.getElementById('confirm-dialog'));
    }
  });

  // Live BuckMe Savings / Financial Goal input without destroying input focus
  main.addEventListener('input', (e) => {
    if (e.target.id !== 'savings-input') return;
    const { lang, chapter } = getViewModels();
    const evalResult = evaluateSavings(e.target.value, lang, chapter.financialGoal);
    userState.savingsAmount = evalResult.amount;
    saveUserState(window.localStorage, userState);
    updateSavingsReadoutLive(e.target.value, lang, chapter.financialGoal);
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
      chapterId: userState.activeChapterId || 'ch1',
      title: title.slice(0, 140),
      targetTab: tabEl.value,
      cutoffMission: cutoffEl.value ? Number(cutoffEl.value) : null,
      summary: summaryEl.value.trim().slice(0, 600),
      mapUrl: safeUrl
    };

    userState.customItems = [newItem, ...userState.customItems];
    persistAndRender({ preserveScroll: false, transition: 'fade' });
    showToast(t(lang, 'toastCustomAdded'));
  });

  // Import backup JSON file
  main.addEventListener('change', async (e) => {
    if (e.target.id !== 'import-backup-input') return;
    await handleImportFile(e.target);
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
    const [dbRes, enRes, atlasRes, atlasEnRes] = await Promise.all([
      fetch('./data/chapters.json'),
      fetch('./data/chapters-en.json').catch(() => null),
      fetch('./data/atlas-overlay.json').catch(() => null),
      fetch('./data/atlas-overlay-en.json').catch(() => null)
    ]);
    if (!dbRes.ok) throw new Error(`HTTP ${dbRes.status}`);
    const baseDb = await dbRes.json();
    const baseEn = enRes && enRes.ok ? await enRes.json() : null;
    const atlasOverlay = atlasRes && atlasRes.ok ? await atlasRes.json() : null;
    const atlasEn = atlasEnRes && atlasEnRes.ok ? await atlasEnRes.json() : null;

    const merged = mergeAtlasOverlay(baseDb, baseEn, atlasOverlay, atlasEn);
    rawDb = merged.db;
    enPack = merged.enPack;

    userState = loadUserState(window.localStorage, rawDb.chapters[0].defaultMissionOrder);
    const { db, chapter } = getViewModels();

    bindEvents();
    renderHeader(db, chapter, userState);
    renderMainContent(db, chapter, userState, { transition: 'fade' });
    registerServiceWorker();
  } catch (err) {
    const main = document.getElementById('main-content');
    main.innerHTML = `<div class="empty-state">${t('ms', 'loadError')} (${escapeHtml(err.message)})</div>`;
  }
}

init();
