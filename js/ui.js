import { normalizeLang, t } from './i18n.js';
import {
  SAVINGS_CAP,
  buildMapEmbedUrl,
  escapeHtml,
  evaluateSavings,
  filterMissions,
  getChapterProgress,
  getLockoutSummary,
  getTimelineBuckets,
  getUnseenUpdateSummary,
  isItemNew,
  sanitizeExternalUrl
} from './state.js';

const ICONS = {
  check: `<svg class="ui-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4.5 10.5L8.2 14.2L15.8 6.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  circle: `<svg class="ui-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="6.5" stroke="currentColor" stroke-width="2"/></svg>`,
  chevron: `<svg class="accordion-chevron" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M5 7.5L10 12.5L15 7.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  verified: `<svg class="ui-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M10 2.5L16 5v5c0 3.7-2.6 6.4-6 7.5-3.4-1.1-6-3.8-6-7.5V5l6-2.5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M7.3 10.2l1.8 1.8 3.6-3.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  warn: `<svg class="ui-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M10 3.2L17.5 16.5H2.5L10 3.2Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M10 8.2v3.6M10 14.3h.01" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  patch: `<svg class="ui-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M12.8 4.2a3.8 3.8 0 0 0-4.9 4.9L3.8 13.2a1.7 1.7 0 1 0 2.4 2.4l4.1-4.1a3.8 3.8 0 0 0 4.9-4.9l-2 2-2.4-2.4 2-2Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>`,
  bolt: `<svg class="ui-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M11 2.5L4.5 11h5l-1 6.5L15.5 9h-5l.5-6.5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
  lock: `<svg class="ui-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true"><rect x="4.5" y="9" width="11" height="8" rx="2" stroke="currentColor" stroke-width="1.8"/><path d="M7 9V6.5a3 3 0 0 1 6 0V9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  unlock: `<svg class="ui-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true"><rect x="4.5" y="9" width="11" height="8" rx="2" stroke="currentColor" stroke-width="1.8"/><path d="M7 9V6.5a3 3 0 0 1 5.6-1.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  pin: `<svg class="ui-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M10 17.2s5.2-4.6 5.2-8.7a5.2 5.2 0 1 0-10.4 0c0 4.1 5.2 8.7 5.2 8.7Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="10" cy="8.5" r="1.8" stroke="currentColor" stroke-width="1.7"/></svg>`,
  route: `<svg class="ui-icon ui-icon--md" viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="5" cy="15" r="2" stroke="currentColor" stroke-width="1.8"/><circle cx="15" cy="5" r="2" stroke="currentColor" stroke-width="1.8"/><path d="M7 15h3a2 2 0 0 0 2-2V7a2 2 0 0 1 2-2h-1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  trophy: `<svg class="ui-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M6.5 3.5h7v4a3.5 3.5 0 0 1-7 0v-4Z" stroke="currentColor" stroke-width="1.8"/><path d="M6.5 5H4a1.5 1.5 0 0 0 0 3h2.5M13.5 5H16a1.5 1.5 0 0 1 0 3h-2.5M10 11v4.5M7 16.5h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  copy: `<svg class="ui-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true"><rect x="7" y="7" width="9" height="9" rx="1.8" stroke="currentColor" stroke-width="1.8"/><path d="M13 7V5.5A1.5 1.5 0 0 0 11.5 4h-6A1.5 1.5 0 0 0 4 5.5v6A1.5 1.5 0 0 0 5.5 13H7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  play: `<svg class="ui-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M6.5 4.8L15.2 10l-8.7 5.2V4.8Z" fill="currentColor"/></svg>`,
  history: `<svg class="ui-icon ui-icon--md" viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="6.8" stroke="currentColor" stroke-width="1.8"/><path d="M10 6.5V10l2.6 1.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  skip: `<svg class="ui-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="6.5" stroke="currentColor" stroke-width="1.8"/><path d="M5.6 14.4L14.4 5.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  undo: `<svg class="ui-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M5.5 8.5H12a3.8 3.8 0 1 1 0 7.5H8.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M8.2 5.5L5.2 8.5l3 3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`
};

const TAB_INDEX = { timeline: 0, loot: 1, prep: 2, notes: 3 };

function renderConfidenceBadge(item, lang) {
  let cls = 'badge--verified';
  let icon = ICONS.verified;
  if (item.confidence === 'critical') {
    cls = 'badge--critical';
    icon = ICONS.warn;
  } else if (item.confidence === 'branching') {
    cls = 'badge--branching';
    icon = ICONS.bolt;
  } else if (item.confidence === 'patch') {
    cls = 'badge--patch';
    icon = ICONS.patch;
  } else if (item.confidence === 'speculation' || item.confidence === 'disputed') {
    cls = 'badge--speculation';
    icon = ICONS.warn;
  } else if (item.confidence === 'false_alarm') {
    cls = 'badge--false-alarm';
    icon = ICONS.check;
  }
  const fallback = lang === 'en' ? 'Verified' : 'Disahkan';
  return `<span class="badge ${cls}">${icon} ${escapeHtml(item.confidenceLabel || fallback)}</span>`;
}

function renderWeaponBadge(item, lang) {
  if (item.weaponTier === 'yellow') {
    return `<span class="badge badge--yellow"><span class="tier-dot tier-dot--gold"></span>${escapeHtml(t(lang, 'uniqueYellow'))}</span>`;
  }
  if (item.weaponTier === 'blue') {
    return `<span class="badge badge--blue"><span class="tier-dot tier-dot--blue"></span>${escapeHtml(t(lang, 'storeBlue'))}</span>`;
  }
  return '';
}

const SHORT_MAP_LABELS = {
  gtabase: 'GTABase',
  mapgenie: 'MapGenie',
  ign: 'IGN'
};

function renderMapActionHtml(item, lang) {
  const customUrl = sanitizeExternalUrl(item.mapUrl);
  if (!item.hasMapLinks && !customUrl) return '';

  const parts = [];
  if (item.hasMapLinks) {
    const isNearby = item.mapPinType === 'nearby';
    const hasExactPin = Boolean(item.mapgenieId && /^\d+$/.test(String(item.mapgenieId)));
    const label = isNearby
      ? t(lang, 'openMapNearbyBtn')
      : hasExactPin
        ? t(lang, 'openMapPinBtn')
        : t(lang, 'openMapGeneralBtn');
    const pinCls = isNearby
      ? 'map-open-btn--nearby'
      : hasExactPin
        ? 'map-open-btn--exact'
        : '';
    parts.push(
      `<button type="button" class="map-open-btn ${pinCls}" data-open-map="${escapeHtml(item.id)}">${ICONS.pin}<span>${escapeHtml(label)}</span></button>`
    );
  }
  if (customUrl) {
    parts.push(
      `<a class="map-link" href="${escapeHtml(customUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(t(lang, 'mapLinkCustom'))}</a>`
    );
  }
  return parts.length > 0 ? `<div class="map-links">${parts.join('')}</div>` : '';
}

function buildCardFooterActionsHtml(itemId, isChecked, isSkipped, lang) {
  const escapedId = escapeHtml(itemId);
  const skipBtnHtml = !isChecked
    ? `
      <button type="button" class="skip-pill-btn ${isSkipped ? 'is-skipped' : ''}" data-toggle-skip="${escapedId}" aria-pressed="${isSkipped ? 'true' : 'false'}">
        ${isSkipped ? ICONS.undo : ICONS.skip}
        <span>${escapeHtml(isSkipped ? t(lang, 'undoSkipBtn') : t(lang, 'skipBtn'))}</span>
      </button>
    `
    : '';
  const doneBtnHtml = `
    <button type="button" class="done-pill-btn ${isChecked ? 'is-checked' : ''}" data-toggle-check="${escapedId}" aria-pressed="${isChecked ? 'true' : 'false'}">
      ${isChecked ? ICONS.check : ICONS.circle}
      <span>${escapeHtml(isChecked ? t(lang, 'doneCheck') : t(lang, 'markDone'))}</span>
    </button>
  `;
  return `${skipBtnHtml}${doneBtnHtml}`;
}

function renderItemCard(item, options) {
  const {
    isChecked,
    isSkipped = false,
    isNew = false,
    tone = '',
    showCheckbox = true,
    lang = 'ms'
  } = options;
  const baseTone = tone
    ? `item-card--${tone}`
    : item.weaponTier === 'yellow'
      ? 'item-card--gold'
      : item.weaponTier === 'blue'
        ? 'item-card--blue'
        : '';
  const effectiveSkipped = isSkipped && !isChecked;
  const stateClass = isChecked ? 'item-card--checked' : effectiveSkipped ? 'item-card--skipped' : baseTone;

  const copyBlock = item.copyCode
    ? `
      <div class="code-strip">
        <div class="code-meta">
          <span class="code-label">${escapeHtml(item.copyCodeLabel || t(lang, 'codeFallbackLabel'))}</span>
          <span class="code-value">${escapeHtml(item.copyCode)}</span>
        </div>
        <button type="button" class="copy-btn" data-copy-code="${escapeHtml(item.copyCode)}">${ICONS.copy}${escapeHtml(t(lang, 'copyCodeBtn'))}</button>
      </div>
    `
    : '';

  const mapLinksHtml = renderMapActionHtml(item, lang);
  const actionsHtml = showCheckbox
    ? `<div class="card-footer-actions">${buildCardFooterActionsHtml(item.id, isChecked, effectiveSkipped, lang)}</div>`
    : '';

  const footerHtml =
    mapLinksHtml || actionsHtml
      ? `
        <div class="card-footer-row ${!mapLinksHtml ? 'card-footer-row--end' : ''}">
          ${mapLinksHtml}
          ${actionsHtml}
        </div>
      `
      : '';

  return `
    <article class="item-card ${stateClass}" data-item-id="${escapeHtml(item.id)}" data-base-tone="${escapeHtml(baseTone)}">
      <div class="card-main">
        <div class="card-body">
          <div class="card-title-row">
            <h3 class="card-title">${escapeHtml(item.title)}</h3>
            ${
              item.isCustom
                ? `<button type="button" class="delete-btn" data-delete-custom="${escapeHtml(item.id)}">${escapeHtml(t(lang, 'deleteBtn'))}</button>`
                : ''
            }
          </div>
          <div class="badge-row">
            ${isNew && !effectiveSkipped ? `<span class="badge badge--new">${escapeHtml(t(lang, 'newBadge'))}</span>` : ''}
            ${effectiveSkipped ? `<span class="badge badge--window badge--skipped-tag">${escapeHtml(t(lang, 'skippedBadge'))}</span>` : ''}
            ${item.isCustom ? `<span class="badge badge--custom">${escapeHtml(t(lang, 'customBadge'))}</span>` : renderConfidenceBadge(item, lang)}
            ${item.accessStatus === 'cross_region' || item.accessStatus === 'accessible_ch1' ? `<span class="badge badge--branching">${escapeHtml(item.region || '')}</span>` : ''}
            ${item.earliestChapter === 'ch3+' ? `<span class="badge badge--critical">CH 3+</span>` : ''}
            ${!showCheckbox ? `<span class="badge badge--window">${escapeHtml(t(lang, 'optionalInfoBadge'))}</span>` : ''}
            ${renderWeaponBadge(item, lang)}
            ${item.windowLabel ? `<span class="badge badge--window">${escapeHtml(item.windowLabel)}</span>` : ''}
          </div>
          ${item.summary ? `<p class="card-summary">${escapeHtml(item.summary)}</p>` : ''}
          ${item.details ? `<p class="card-details">${escapeHtml(item.details)}</p>` : ''}
          ${copyBlock}
          ${item.mapHint ? `<p class="map-hint">${ICONS.pin}<span>${escapeHtml(item.mapHint)}</span></p>` : ''}
          ${footerHtml}
        </div>
      </div>
    </article>
  `;
}

export function patchItemStateInPlace(itemId, { isChecked = false, isSkipped = false } = {}, lang = 'ms') {
  const safeLang = normalizeLang(lang);
  const effectiveSkipped = isSkipped && !isChecked;
  const cards = document.querySelectorAll(`[data-item-id="${CSS.escape(itemId)}"]`);
  cards.forEach((card) => {
    const baseTone = card.dataset.baseTone || '';
    card.classList.remove('item-card--checked', 'item-card--skipped', 'item-card--flash');
    if (baseTone) card.classList.remove(baseTone);

    if (isChecked) {
      card.classList.add('item-card--checked', 'item-card--flash');
      card.querySelector('.badge--new')?.remove();
      setTimeout(() => card.classList.remove('item-card--flash'), 360);
    } else if (effectiveSkipped) {
      card.classList.add('item-card--skipped', 'item-card--flash');
      card.querySelector('.badge--new')?.remove();
      setTimeout(() => card.classList.remove('item-card--flash'), 360);
    } else if (baseTone) {
      card.classList.add(baseTone);
    }

    const badgeRow = card.querySelector('.badge-row');
    if (badgeRow) {
      const existingSkipTag = badgeRow.querySelector('.badge--skipped-tag');
      if (effectiveSkipped && !existingSkipTag) {
        const span = document.createElement('span');
        span.className = 'badge badge--window badge--skipped-tag';
        span.textContent = t(safeLang, 'skippedBadge');
        badgeRow.prepend(span);
      } else if (!effectiveSkipped && existingSkipTag) {
        existingSkipTag.remove();
      }
    }

    const actionsWrap = card.querySelector('.card-footer-actions');
    if (actionsWrap) {
      actionsWrap.innerHTML = buildCardFooterActionsHtml(itemId, isChecked, effectiveSkipped, safeLang);
    }
  });
}

export function updateNavIndicator(activeTab) {
  const idx = TAB_INDEX[activeTab] ?? 0;
  const indicator = document.getElementById('nav-indicator');
  if (indicator) {
    indicator.style.transform = `translateX(${idx * 100}%)`;
  }
  document.querySelectorAll('#bottom-nav .nav-tab').forEach((btn) => {
    const active = btn.dataset.tab === activeTab;
    btn.classList.toggle('is-active', active);
    if (active) {
      btn.setAttribute('aria-current', 'page');
    } else {
      btn.removeAttribute('aria-current');
    }
  });
}

export function renderChrome(lang) {
  const safeLang = normalizeLang(lang);
  document.documentElement.lang = safeLang;

  const langBtn = document.getElementById('lang-toggle-btn');
  if (langBtn) {
    langBtn.textContent = safeLang === 'en' ? 'EN' : 'BM';
    langBtn.setAttribute('aria-label', t(safeLang, 'langAria'));
  }

  document.getElementById('open-search-btn')?.setAttribute('aria-label', t(safeLang, 'searchAria'));
  document.getElementById('open-settings-btn')?.setAttribute('aria-label', t(safeLang, 'settingsAria'));

  const setText = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };
  const setHtml = (id, html) => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = html;
  };

  setText('nav-label-timeline', t(safeLang, 'navTimeline'));
  setText('nav-label-loot', t(safeLang, 'navLoot'));
  setText('nav-label-prep', t(safeLang, 'navPrep'));
  setText('nav-label-notes', t(safeLang, 'navNotes'));

  setHtml('mission-dialog-hint', t(safeLang, 'missionDialogHint'));
  setText('settings-dialog-title', t(safeLang, 'settingsDialogTitle'));
  setText('updates-dialog-title', t(safeLang, 'updatesDialogTitle'));
  setText('search-dialog-title', t(safeLang, 'searchDialogTitle'));
  const searchInput = document.getElementById('search-input');
  if (searchInput) searchInput.placeholder = t(safeLang, 'searchPlaceholder');

  setText('confirm-dialog-title', t(safeLang, 'confirmTitle'));
  setText('confirm-dialog-body', t(safeLang, 'confirmBody'));
  setText('confirm-cancel-btn', t(safeLang, 'confirmCancel'));
  setText('confirm-reset-label', t(safeLang, 'confirmReset'));
}

export function renderHeader(db, chapter, userState) {
  const lang = normalizeLang(userState.lang);
  renderChrome(lang);

  const mission =
    chapter.missions.find((m) => m.order === userState.currentMissionOrder) || chapter.missions[0];
  document.getElementById('header-chapter-kicker').textContent =
    `CH ${chapter.number} · ${chapter.title.toUpperCase()}`;
  document.getElementById('header-mission-num').textContent = `#${mission.order}`;
  document.getElementById('header-mission-title').textContent = mission.title;

  const switcherEl = document.getElementById('chapter-switcher');
  if (switcherEl) {
    const unlockedChapters = (db.chapters || []).filter((c) => c.unlocked && Array.isArray(c.missions) && c.missions.length > 0);
    if (unlockedChapters.length > 1) {
      switcherEl.hidden = false;
      switcherEl.innerHTML = unlockedChapters
        .map(
          (c) =>
            `<button type="button" class="chapter-pill-btn ${c.id === chapter.id ? 'is-active' : ''}" data-switch-chapter="${escapeHtml(c.id)}" aria-pressed="${c.id === chapter.id ? 'true' : 'false'}">CH ${c.number}</button>`
        )
        .join('');
    } else {
      switcherEl.hidden = true;
      switcherEl.innerHTML = '';
    }
  }

  const lockouts = getLockoutSummary(chapter, userState.currentMissionOrder);
  const stripEl = document.getElementById('lockout-strip');
  if (lockouts.length === 0) {
    stripEl.innerHTML = `<span class="lockout-pill lockout-pill--critical">${ICONS.warn}${escapeHtml(t(lang, 'finalPhase', { num: chapter.number }))}</span>`;
  } else {
    stripEl.innerHTML = lockouts
      .map((l) => {
        const cls =
          l.severity === 'point_of_no_return' || l.remaining <= 1 ? 'lockout-pill--critical' : '';
        const icon = l.severity === 'point_of_no_return' ? ICONS.warn : ICONS.bolt;
        return `<span class="lockout-pill ${cls}">${icon}${escapeHtml(t(lang, 'missionsTo', { count: l.remaining, title: l.title }))}</span>`;
      })
      .join('');
  }

  const progress = getChapterProgress(chapter, userState);
  const bar = document.getElementById('header-progress-bar');
  const fill = document.getElementById('header-progress-fill');
  const label = document.getElementById('header-progress-text');
  bar.setAttribute('aria-valuenow', String(progress.percent));
  fill.style.width = `${progress.percent}%`;
  label.textContent = t(lang, 'progressLabel', {
    done: progress.completed,
    total: progress.total,
    percent: progress.percent
  });
}

function renderTimelineTab(db, chapter, userState, justUnmaskedId = null) {
  const lang = normalizeLang(userState.lang);
  const buckets = getTimelineBuckets(chapter, userState);
  const completedSet = new Set(userState.completedIds || []);
  const ignoredSet = new Set(userState.ignoredIds || []);
  const hideDone = Boolean(userState.hideCompleted);
  const filterVisible = (arr) =>
    hideDone ? arr.filter((i) => !completedSet.has(i.id) && !ignoredSet.has(i.id)) : arr;

  const nowItems = filterVisible(buckets.buatSekarang);
  const nextChapter = (db.chapters || []).find((c) => c.number === chapter.number + 1);

  const nowSection = `
    <section class="section-block">
      <div class="section-header">
        <h2 class="section-title"><span class="section-dot section-dot--now"></span>${escapeHtml(t(lang, 'doNow'))}</h2>
        <span class="section-count">${escapeHtml(t(lang, 'itemCount', { count: nowItems.length }))}</span>
      </div>
      <div class="card-stack">
        ${
          nowItems.length > 0
            ? nowItems
                .map((item) =>
                  renderItemCard(item, {
                    isChecked: completedSet.has(item.id),
                    isSkipped: ignoredSet.has(item.id),
                    isNew: isItemNew(item, db, userState),
                    tone: 'now',
                    showCheckbox: item.trackable !== false || item.isCustom,
                    lang
                  })
                )
                .join('')
            : `<div class="empty-state">${t(lang, 'emptyNow')}</div>`
        }
      </div>
    </section>
  `;

  const lockoutSections = buckets.lockoutGroups
    .map((group) => {
      const visible = filterVisible(group.items);
      if (visible.length === 0 && hideDone) return '';
      return `
        <section class="section-block">
          <div class="section-header">
            <h2 class="section-title"><span class="section-dot section-dot--soon"></span>${escapeHtml(group.title)}</h2>
            <span class="section-count">${escapeHtml(group.remaining === 0 ? t(lang, 'activeNow') : t(lang, 'missionsLeft', { count: group.remaining }))}</span>
          </div>
          <div class="card-stack">
            ${visible
              .map((item) =>
                renderItemCard(item, {
                  isChecked: completedSet.has(item.id),
                  isSkipped: ignoredSet.has(item.id),
                  isNew: isItemNew(item, db, userState),
                  tone: group.urgent ? 'urgent' : '',
                  showCheckbox: item.trackable !== false || item.isCustom,
                  lang
                })
              )
              .join('')}
          </div>
        </section>
      `;
    })
    .join('');

  const spoilerSection = `
    <section class="section-block">
      <div class="section-header">
        <h2 class="section-title"><span class="section-dot section-dot--shield"></span>${escapeHtml(t(lang, 'spoilerShieldTitle'))}</h2>
        <span class="section-count">${escapeHtml(t(lang, 'lockedCount', { count: buckets.spoilerShield.length }))}</span>
      </div>
      <div class="card-stack">
        ${buckets.spoilerShield
          .map((item) => {
            if (!item.isRevealed) {
              return `
                <article class="spoiler-card" data-item-id="${escapeHtml(item.id)}">
                  <div class="spoiler-top">
                    <h3 class="spoiler-title">${ICONS.lock}<span>${escapeHtml(item.spoilerMaskTitle || t(lang, 'spoilerMaskFallback'))}</span></h3>
                    <button type="button" class="btn btn-ghost" data-toggle-spoiler="${escapeHtml(item.id)}">${escapeHtml(t(lang, 'revealDetails'))}</button>
                  </div>
                  <p class="spoiler-note">${t(lang, 'spoilerLockHint', { mission: item.availableFrom })}</p>
                </article>
              `;
            }
            const unmaskCls = justUnmaskedId === item.id ? 'spoiler-card--unmasked' : '';
            return `
              <div class="spoiler-card ${unmaskCls}">
                <div class="spoiler-top" style="margin-bottom: 10px;">
                  <span class="badge badge--speculation">${ICONS.unlock}${escapeHtml(t(lang, 'spoilerRevealedBadge'))}</span>
                  <button type="button" class="btn btn-ghost" data-toggle-spoiler="${escapeHtml(item.id)}">${escapeHtml(t(lang, 'hideAgain'))}</button>
                </div>
                ${renderItemCard(item, {
                  isChecked: completedSet.has(item.id),
                  isSkipped: ignoredSet.has(item.id),
                  tone: 'urgent',
                  lang
                })}
              </div>
            `;
          })
          .join('')}
        ${
          nextChapter
            ? nextChapter.unlocked
              ? `
                <div class="chapter-locked-card" style="border-color: var(--accent-cyan-border); background: var(--accent-cyan-soft);">
                  <div>
                    <strong style="color: var(--text-primary); display: inline-flex; align-items: center; gap: 6px;">${ICONS.unlock}<span>Chapter ${nextChapter.number}: ${escapeHtml(nextChapter.title)}</span></strong>
                    <div style="font-size: 12px; color: var(--text-secondary); margin-top: 3px;">${escapeHtml(nextChapter.region)}</div>
                  </div>
                  <button type="button" class="update-view-btn" data-switch-chapter="${escapeHtml(nextChapter.id)}">${escapeHtml(t(lang, 'chapterOpenBtn', { num: nextChapter.number }))}</button>
                </div>
              `
              : `
                <div class="chapter-locked-card">
                  <div>
                    <strong style="color: var(--text-secondary); display: inline-flex; align-items: center; gap: 6px;">${ICONS.lock}<span>Chapter ${nextChapter.number}: ${escapeHtml(nextChapter.title)}</span></strong>
                    <div style="font-size: 12px; margin-top: 3px;">${escapeHtml(t(lang, 'chapterLockedNote', { region: nextChapter.region }))}</div>
                  </div>
                  <span class="badge badge--window">${escapeHtml(t(lang, 'lockedPill'))}</span>
                </div>
              `
            : ''
        }
      </div>
    </section>
  `;

  const pastSection =
    buckets.dahLepas.length > 0
      ? `
        <section class="section-block">
          <details class="accordion">
            <summary>
              <span class="accordion-summary-label">${ICONS.history}<span>${escapeHtml(t(lang, 'pastAccordion', { count: buckets.dahLepas.length }))}</span></span>
              ${ICONS.chevron}
            </summary>
            <div class="accordion-body">
              <p class="card-details" style="margin: 0 0 10px;">${escapeHtml(t(lang, 'pastReassurance'))}</p>
              <div class="card-stack">
                ${buckets.dahLepas
                  .map((item) =>
                    renderItemCard(item, {
                      isChecked: completedSet.has(item.id),
                      isSkipped: ignoredSet.has(item.id),
                      tone: 'past',
                      showCheckbox: item.trackable !== false,
                      lang
                    })
                  )
                  .join('')}
              </div>
            </div>
          </details>
        </section>
      `
      : '';

  return `
    <div class="tab-toolbar">
      <h1 class="tab-heading">${escapeHtml(t(lang, 'timelineHeading'))}</h1>
      <button type="button" class="toggle-pill ${hideDone ? 'is-active' : ''}" data-toggle-hide-completed>
        ${escapeHtml(hideDone ? t(lang, 'showAll') : t(lang, 'hideDone'))}
      </button>
    </div>
    ${nowSection}
    ${lockoutSections}
    ${spoilerSection}
    ${pastSection}
  `;
}

function renderLootTab(db, chapter, userState) {
  const lang = normalizeLang(userState.lang);
  const completedSet = new Set(userState.completedIds || []);
  const ignoredSet = new Set(userState.ignoredIds || []);
  const activeFilter = userState.lootFilter || 'all';

  const officialLoot = chapter.items.filter((i) => i.tabs.includes('loot'));
  const customLoot = (userState.customItems || [])
    .filter((c) => c.targetTab === 'loot' && (!c.chapterId || c.chapterId === chapter.id))
    .map((c) => ({
      ...c,
      tabs: ['loot'],
      category: 'loot',
      windowLabel: c.cutoffMission
        ? `${t(lang, 'customBadge')} · ${t(lang, 'beforePrefix')} #${c.cutoffMission}`
        : t(lang, 'customBadge'),
      confidence: 'verified',
      confidenceLabel: t(lang, 'customBadge'),
      isCustom: true
    }));

  const allLoot = [...officialLoot, ...customLoot];
  const filtered = allLoot.filter((item) => {
    if (activeFilter === 'all') return true;
    if (activeFilter === 'incomplete') return !completedSet.has(item.id) && !ignoredSet.has(item.id);
    return item.category === activeFilter;
  });

  const countCat = (cat) => allLoot.filter((i) => i.category === cat).length;
  const incompleteCount = allLoot.filter((i) => !completedSet.has(i.id) && !ignoredSet.has(i.id)).length;
  const activeLootPool = allLoot.filter((i) => !ignoredSet.has(i.id));
  const doneLootCount = activeLootPool.filter((i) => completedSet.has(i.id)).length;

  const filters = [
    { id: 'all', label: t(lang, 'filterAll', { count: allLoot.length }) },
    { id: 'weapon', label: t(lang, 'filterWeapon', { count: countCat('weapon') }), count: countCat('weapon') },
    { id: 'op', label: t(lang, 'filterOp', { count: countCat('op') }), count: countCat('op') },
    { id: 'loot', label: t(lang, 'filterLoot', { count: countCat('loot') }), count: countCat('loot') },
    { id: 'mystery', label: t(lang, 'filterMystery', { count: countCat('mystery') }), count: countCat('mystery') },
    { id: 'book', label: t(lang, 'filterBook', { count: countCat('book') }), count: countCat('book') },
    { id: 'style', label: t(lang, 'filterStyle', { count: countCat('style') }), count: countCat('style') },
    { id: 'incomplete', label: t(lang, 'filterIncomplete', { count: incompleteCount }) }
  ].filter((f) => f.id === 'all' || f.id === 'incomplete' || f.count > 0);

  return `
    <div class="tab-toolbar">
      <h1 class="tab-heading">${escapeHtml(t(lang, 'lootHeading'))}</h1>
      <span class="section-count" id="loot-atlas-progress">${doneLootCount}/${activeLootPool.length}</span>
    </div>

    <div class="legend-bar">
      <div class="legend-pill legend-pill--gold"><strong><span class="tier-dot tier-dot--gold"></span>${escapeHtml(t(lang, 'legendGoldTitle'))}</strong><div>${escapeHtml(t(lang, 'legendGoldDesc'))}</div></div>
      <div class="legend-pill legend-pill--blue"><strong><span class="tier-dot tier-dot--blue"></span>${escapeHtml(t(lang, 'legendBlueTitle'))}</strong><div>${escapeHtml(t(lang, 'legendBlueDesc'))}</div></div>
      <div class="legend-pill legend-pill--white"><strong><span class="tier-dot tier-dot--white"></span>${escapeHtml(t(lang, 'legendWhiteTitle'))}</strong><div>${escapeHtml(t(lang, 'legendWhiteDesc'))}</div></div>
    </div>

    ${
      Array.isArray(chapter.quickRoute) && chapter.quickRoute.length > 0
        ? `
          <section class="section-block">
            <details class="accordion">
              <summary>
                <span class="accordion-summary-label">${ICONS.route}<span>${escapeHtml(chapter.quickRouteTitle || t(lang, 'quickRouteTitle'))}</span></span>
                ${ICONS.chevron}
              </summary>
              <div class="accordion-body">
                <ol class="route-list">
                  ${chapter.quickRoute
                    .map(
                      (r) => `
                        <li class="route-step">
                          <span class="route-num">${r.step}</span>
                          <div>
                            <strong>${escapeHtml(r.place)}</strong>
                            <p>${escapeHtml(r.action)}</p>
                          </div>
                        </li>
                      `
                    )
                    .join('')}
                </ol>
              </div>
            </details>
          </section>
        `
        : ''
    }

    ${
      Array.isArray(chapter.safeCodes) && chapter.safeCodes.length > 0
        ? `
          <section class="section-block">
            <details class="accordion">
              <summary>
                <span class="accordion-summary-label">${ICONS.lock}<span>${escapeHtml(t(lang, 'safeCodesTitle', { count: chapter.safeCodes.length }))}</span></span>
                ${ICONS.chevron}
              </summary>
              <div class="accordion-body">
                ${chapter.safeCodesShortcut ? `<div class="callout callout--ok" style="margin: 0 0 10px;">${escapeHtml(chapter.safeCodesShortcut)}</div>` : ''}
                <div class="ref-list">
                  ${chapter.safeCodes
                    .map((sc) => {
                      const isNumeric = /^\d+$/.test(String(sc.code || '').trim());
                      return `
                        <div class="ref-row">
                          <div class="ref-row-main">
                            <strong>${escapeHtml(sc.location)}</strong>
                            ${sc.region ? `<div class="ref-row-meta">${escapeHtml(sc.region)}</div>` : ''}
                            ${sc.loot ? `<p class="ref-row-note">${escapeHtml(sc.loot)}</p>` : ''}
                          </div>
                          ${
                            isNumeric
                              ? `<button type="button" class="ref-code-chip" data-copy-code="${escapeHtml(sc.code)}">${ICONS.copy}${escapeHtml(sc.code)}</button>`
                              : `<span class="ref-code-static">${escapeHtml(sc.code)}</span>`
                          }
                        </div>
                      `;
                    })
                    .join('')}
                </div>
              </div>
            </details>
          </section>
        `
        : ''
    }

    ${
      chapter.vehicleGuide && Array.isArray(chapter.vehicleGuide.cars) && chapter.vehicleGuide.cars.length > 0
        ? `
          <section class="section-block">
            <details class="accordion">
              <summary>
                <span class="accordion-summary-label">${ICONS.bolt}<span>${escapeHtml(t(lang, 'vehicleGuideTitle', { count: chapter.vehicleGuide.cars.length }))}</span></span>
                ${ICONS.chevron}
              </summary>
              <div class="accordion-body">
                ${chapter.vehicleGuide.ironLaw ? `<div class="callout callout--warn" style="margin: 0 0 10px;">${escapeHtml(chapter.vehicleGuide.ironLaw)}</div>` : ''}
                <div class="ref-list">
                  ${chapter.vehicleGuide.cars
                    .map(
                      (car) => `
                        <div class="ref-row">
                          <div class="ref-row-main">
                            <strong>${escapeHtml(car.name)}</strong>
                            <div class="ref-row-meta">${escapeHtml(car.location)}</div>
                            <p class="ref-row-note">${escapeHtml(car.note)}</p>
                          </div>
                          <span class="ref-fee-pill">${escapeHtml(car.fee)}</span>
                        </div>
                      `
                    )
                    .join('')}
                </div>
                ${
                  Array.isArray(chapter.vehicleGuide.mosesNoTrackerList) && chapter.vehicleGuide.mosesNoTrackerList.length > 0
                    ? (() => {
                        const sortBy = userState.mosesSort === 'storage' ? 'storage' : 'roi';
                        const sorted24 = [...chapter.vehicleGuide.mosesNoTrackerList].sort((a, b) =>
                          sortBy === 'storage'
                            ? (b.storageSlots - a.storageSlots) || ((b.roi ?? -999999) - (a.roi ?? -999999))
                            : (b.roi ?? -999999) - (a.roi ?? -999999)
                        );
                        return `
                          <div class="callout callout--ok" style="margin: 12px 0 8px; display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;">
                            <strong>${escapeHtml(lang === 'en' ? 'Kelly Tracker: None (Moses Ch 2)' : 'Calon Tracker: None (Moses Ch 2)')} (${sorted24.length})</strong>
                            <button type="button" class="toggle-pill" data-toggle-moses-sort style="min-height: 28px; padding: 3px 10px; font-size: 11px;">
                              ${escapeHtml(sortBy === 'roi' ? (lang === 'en' ? 'Sort: ROI ↓' : 'Susun: ROI ↓') : (lang === 'en' ? 'Sort: Storage ↓' : 'Susun: Slot ↓'))}
                            </button>
                          </div>
                          <div class="ref-list">
                            ${sorted24
                              .map((v) => {
                                const roiSign = v.roi >= 0 ? `+$${v.roi.toLocaleString('en-US')}` : `-$${Math.abs(v.roi).toLocaleString('en-US')}`;
                                const slotLbl = lang === 'en' ? `${v.storageSlots} slots` : `${v.storageSlots} slot`;
                                return `
                                  <div class="ref-row">
                                    <div class="ref-row-main">
                                      <strong>${escapeHtml(v.name)}</strong>
                                      <div class="ref-row-meta">${escapeHtml(v.region)} · ${escapeHtml(slotLbl)}</div>
                                      <p class="ref-row-note">${lang === 'en' ? 'Sell' : 'Jual'}: ${escapeHtml(v.sell)} · Reg: ${escapeHtml(v.fee)}</p>
                                    </div>
                                    <span class="ref-fee-pill" style="${v.roi >= 0 ? 'background: var(--accent-emerald-soft); border-color: var(--accent-emerald-border); color: #6EE7B7;' : ''}">${escapeHtml(roiSign)}</span>
                                  </div>
                                `;
                              })
                              .join('')}
                          </div>
                        `;
                      })()
                    : ''
                }
                ${
                  Array.isArray(chapter.vehicleGuide.landNoRegSummary) && chapter.vehicleGuide.landNoRegSummary.length > 0
                    ? `
                      <div class="callout callout--warn" style="margin: 12px 0 8px;"><strong>${escapeHtml(lang === 'en' ? 'Unlisted Registration Fee — Scan with WAiNK' : 'Yuran Daftar Belum Disenaraikan — Imbas WAiNK')} (${chapter.vehicleGuide.landNoRegSummary.length})</strong></div>
                      <div class="ref-list">
                        ${chapter.vehicleGuide.landNoRegSummary
                          .map(
                            (v) => `
                              <div class="ref-row">
                                <div class="ref-row-main">
                                  <strong>${escapeHtml(v.name)}</strong>
                                  <div class="ref-row-meta">${escapeHtml(v.region)} · ${v.storageSlots} ${lang === 'en' ? 'slots' : 'slot'}</div>
                                  <p class="ref-row-note">${lang === 'en' ? 'Sell' : 'Jual'}: ${escapeHtml(v.sell)} · ${escapeHtml(v.note)}</p>
                                </div>
                                <span class="ref-code-static">WAiNK</span>
                              </div>
                            `
                          )
                          .join('')}
                      </div>
                    `
                    : ''
                }
                ${
                  Array.isArray(chapter.vehicleGuide.stdStealCh2Summary) && chapter.vehicleGuide.stdStealCh2Summary.length > 0
                    ? `
                      <div class="callout callout--ok" style="margin: 12px 0 8px;"><strong>${escapeHtml(lang === 'en' ? 'Stealable Ch 2 / Register Ch 3 (Standard Tracker)' : 'Boleh Curi Ch 2 / Daftar Ch 3 (Standard Tracker)')} (${chapter.vehicleGuide.stdStealCh2Summary.length})</strong></div>
                      <div class="ref-list">
                        ${chapter.vehicleGuide.stdStealCh2Summary
                          .map(
                            (v) => `
                              <div class="ref-row">
                                <div class="ref-row-main">
                                  <strong>${escapeHtml(v.name)}</strong>
                                  <div class="ref-row-meta">${escapeHtml(v.region)} · ${escapeHtml(v.lock)} · ${v.storageSlots ?? 0} ${lang === 'en' ? 'slots' : 'slot'}</div>
                                  <p class="ref-row-note">${lang === 'en' ? 'Sell' : 'Jual'}: ${escapeHtml(v.sell)} · Reg: ${escapeHtml(v.fee)}</p>
                                </div>
                                <span class="ref-code-static">#${v.id}</span>
                              </div>
                            `
                          )
                          .join('')}
                      </div>
                    `
                    : ''
                }
                ${
                  Array.isArray(chapter.vehicleGuide.ch3LockedSummary) && chapter.vehicleGuide.ch3LockedSummary.length > 0
                    ? `
                      <div class="callout callout--danger" style="margin: 12px 0 8px;"><strong>${escapeHtml(lang === 'en' ? 'Locked Ch 3+ / Ch 4 (Scoop / Key Cloner / Cut-Off Tool)' : 'Dikunci Ch 3+ / Ch 4 (Scoop / Key Cloner / Cut-Off Tool)')} (${chapter.vehicleGuide.ch3LockedSummary.length})</strong></div>
                      <div class="ref-list">
                        ${chapter.vehicleGuide.ch3LockedSummary
                          .map(
                            (v) => `
                              <div class="ref-row">
                                <div class="ref-row-main">
                                  <strong>${escapeHtml(v.name)}</strong>
                                  <div class="ref-row-meta">${escapeHtml(v.region)} · ${v.storageSlots ?? 0} ${lang === 'en' ? 'slots' : 'slot'}</div>
                                  <p class="ref-row-note">${escapeHtml(v.lock)} (${lang === 'en' ? 'Sell' : 'Jual'}: ${escapeHtml(v.sell)} · Reg: ${escapeHtml(v.fee)})</p>
                                </div>
                                <span class="ref-code-static">${v.registerChapter === 'ch4' ? 'CH 3/4' : 'CH 3+'}</span>
                              </div>
                            `
                          )
                          .join('')}
                      </div>
                    `
                    : ''
                }
                ${chapter.vehicleGuide.extraNote ? `<p class="card-details" style="margin: 10px 0 0;">${escapeHtml(chapter.vehicleGuide.extraNote)}</p>` : ''}
              </div>
            </details>
          </section>
        `
        : ''
    }

    <div class="chip-row" role="tablist">
      ${filters
        .map(
          (f) => `
            <button type="button" role="tab" aria-selected="${activeFilter === f.id ? 'true' : 'false'}" class="chip ${activeFilter === f.id ? 'is-active' : ''}" data-loot-filter="${f.id}">
              ${escapeHtml(f.label)}
            </button>
          `
        )
        .join('')}
    </div>

    <div class="card-stack">
      ${
        filtered.length > 0
          ? filtered
              .map((item) =>
                renderItemCard(item, {
                  isChecked: completedSet.has(item.id),
                  isSkipped: ignoredSet.has(item.id),
                  isNew: isItemNew(item, db, userState),
                  showCheckbox: item.trackable !== false || item.isCustom,
                  lang
                })
              )
              .join('')
          : `<div class="empty-state">${escapeHtml(t(lang, 'emptyFilter'))}</div>`
      }
    </div>
  `;
}

function renderPrepTab(db, chapter, userState) {
  const lang = normalizeLang(userState.lang);
  const completedSet = new Set(userState.completedIds || []);
  const ignoredSet = new Set(userState.ignoredIds || []);
  const books = chapter.items.filter((i) => i.category === 'book');
  const activeBooks = books.filter((b) => !ignoredSet.has(b.id));
  const prepTasks = chapter.items.filter((i) => i.category === 'prep');
  const finGoal = chapter.financialGoal || { type: 'cap', target: SAVINGS_CAP };
  const prepMeta = chapter.prepMeta || {};
  const savingsEval = evaluateSavings(userState.savingsAmount, lang, finGoal);
  const targetStr = savingsEval.target.toLocaleString('en-US');

  const figClass =
    savingsEval.status === 'overflow'
      ? 'savings-figure--overflow'
      : savingsEval.status === 'optimal'
        ? 'savings-figure--optimal'
        : '';
  const fillClass =
    savingsEval.status === 'overflow'
      ? 'savings-bar-fill--overflow'
      : savingsEval.status === 'optimal'
        ? 'savings-bar-fill--optimal'
        : '';

  const savingsFeedback =
    savingsEval.status === 'overflow'
      ? `<div class="callout callout--danger" id="savings-feedback">${escapeHtml(savingsEval.warning)}</div>`
      : savingsEval.status === 'optimal'
        ? `<div class="callout callout--ok" id="savings-feedback">${escapeHtml(
            finGoal.type === 'target'
              ? t(lang, 'targetReachedOptimal', { target: targetStr })
              : t(lang, 'savingsOptimal')
          )}</div>`
        : `<div class="callout callout--warn" id="savings-feedback">${escapeHtml(
            finGoal.type === 'target'
              ? t(lang, 'targetRemaining', {
                  left: (savingsEval.target - savingsEval.amount).toLocaleString('en-US'),
                  target: targetStr
                })
              : t(lang, 'savingsRemaining', {
                  left: (savingsEval.target - savingsEval.amount).toLocaleString('en-US')
                })
          )}</div>`;

  return `
    <div class="tab-toolbar">
      <h1 class="tab-heading">${escapeHtml(prepMeta.heading || t(lang, 'prepHeading'))}</h1>
    </div>

    <section class="section-block">
      <div class="section-header">
        <h2 class="section-title"><span class="section-dot section-dot--now"></span>${escapeHtml(prepMeta.savingsSection || t(lang, 'savingsSection'))}</h2>
        <span class="section-count">${escapeHtml(prepMeta.carryOverBadge || t(lang, 'carryOverBadge'))}</span>
      </div>
      <div class="savings-card">
        <div class="savings-top">
          <span style="font-size: 13px; color: var(--text-secondary); font-weight: 700;">${escapeHtml(t(lang, 'savingsSavedLabel'))}</span>
          <span class="savings-figure ${figClass}" id="savings-figure">$${savingsEval.amount.toLocaleString('en-US')} / $${targetStr}</span>
        </div>
        <div class="savings-bar">
          <div class="savings-bar-fill ${fillClass}" id="savings-bar-fill" style="width: ${savingsEval.clampedPercent}%"></div>
        </div>
        <div class="savings-controls">
          <div class="savings-input-wrap">
            <span class="currency-prefix">$</span>
            <input
              type="number"
              id="savings-input"
              class="savings-input"
              inputmode="numeric"
              min="0"
              step="${finGoal.type === 'target' ? '500' : '100'}"
              value="${savingsEval.amount || ''}"
              placeholder="0"
              aria-label="${escapeHtml(prepMeta.savingsSection || t(lang, 'savingsSection'))}"
            />
          </div>
          <button type="button" class="btn btn-secondary" data-set-savings="${savingsEval.target}">${escapeHtml(t(lang, 'setTargetBtn', { target: targetStr }))}</button>
        </div>
        ${savingsFeedback}
      </div>
    </section>

    <section class="section-block">
      <div class="section-header">
        <h2 class="section-title"><span class="section-dot section-dot--soon"></span>${escapeHtml(prepMeta.booksSection || t(lang, 'booksSection'))}</h2>
        <span class="section-count" id="books-count-label">${activeBooks.filter((b) => completedSet.has(b.id)).length} / ${activeBooks.length}</span>
      </div>
      <div class="card-stack">
        ${books
          .map((item) =>
            renderItemCard(item, {
              isChecked: completedSet.has(item.id),
              isSkipped: ignoredSet.has(item.id),
              tone: 'urgent',
              lang
            })
          )
          .join('')}
      </div>
    </section>

    <section class="section-block">
      <div class="section-header">
        <h2 class="section-title"><span class="section-dot section-dot--now"></span>${escapeHtml(t(lang, 'finalPrepSection'))}</h2>
      </div>
      <div class="card-stack">
        ${prepTasks
          .map((item) =>
            renderItemCard(item, {
              isChecked: completedSet.has(item.id),
              isSkipped: ignoredSet.has(item.id),
              tone: 'now',
              lang
            })
          )
          .join('')}
      </div>
      <div class="callout callout--ok" style="margin-top: 10px;">
        <span style="display: inline-flex; align-items: center; gap: 6px;">${ICONS.trophy}<strong>${escapeHtml(t(lang, 'platinumLabel'))}</strong></span> ${escapeHtml(chapter.platinumNote)}
      </div>
    </section>

    <section class="section-block">
      <div class="section-header">
        <h2 class="section-title"><span class="section-dot section-dot--shield"></span>${escapeHtml(prepMeta.carryOverSection || t(lang, 'carryOverSection'))}</h2>
      </div>
      <div class="carryover-list">
        ${(chapter.carryOver || [])
          .map((row) => {
            const isKept = row.status === 'KEKAL' || row.status === 'KEPT';
            const isLost = row.status === 'HANGUS' || row.status === 'LOST';
            const pillCls = isKept
              ? 'status-pill--kekal'
              : isLost
                ? 'status-pill--hangus'
                : 'status-pill--ch1';
            return `
              <div class="carryover-row">
                <div class="carryover-head">
                  <span class="carryover-cat">${escapeHtml(row.category)}</span>
                  <span class="status-pill ${pillCls}">${escapeHtml(row.status)}</span>
                </div>
                <p class="carryover-action">${escapeHtml(row.action)}</p>
              </div>
            `;
          })
          .join('')}
      </div>

      ${
        chapter.brianMailboxNote
          ? `
            <div class="callout callout--warn" style="margin-top: 12px;">
              <strong style="display: inline-flex; align-items: center; gap: 6px;">${ICONS.warn}<span>${escapeHtml(chapter.brianMailboxNote.title)} (${escapeHtml(chapter.brianMailboxNote.badge)})</span></strong><br/>
              ${escapeHtml(chapter.brianMailboxNote.body)}
            </div>
          `
          : ''
      }
    </section>
  `;
}

function renderNotesTab(db, chapter, userState) {
  const lang = normalizeLang(userState.lang);
  const completedSet = new Set(userState.completedIds || []);
  const ignoredSet = new Set(userState.ignoredIds || []);
  const customItems = userState.customItems || [];

  return `
    <div class="tab-toolbar">
      <h1 class="tab-heading">${escapeHtml(t(lang, 'notesHeading'))}</h1>
    </div>

    <section class="section-block">
      <div class="section-header">
        <h2 class="section-title"><span class="section-dot section-dot--shield"></span>${escapeHtml(t(lang, 'addCustomSection'))}</h2>
      </div>
      <form id="custom-item-form" class="panel-card form-grid">
        <div class="field">
          <label for="custom-title">${escapeHtml(t(lang, 'customTitleLabel'))}</label>
          <input type="text" id="custom-title" class="text-input" required maxlength="140" placeholder="${escapeHtml(t(lang, 'customTitlePlaceholder'))}" />
        </div>
        <div class="field">
          <label for="custom-tab">${escapeHtml(t(lang, 'customTabLabel'))}</label>
          <select id="custom-tab" class="select-input">
            <option value="timeline">${escapeHtml(t(lang, 'customTabTimeline'))}</option>
            <option value="loot">${escapeHtml(t(lang, 'customTabLoot'))}</option>
            <option value="notes" selected>${escapeHtml(t(lang, 'customTabNotes'))}</option>
          </select>
        </div>
        <div class="field">
          <label for="custom-cutoff">${escapeHtml(t(lang, 'customCutoffLabel'))}</label>
          <select id="custom-cutoff" class="select-input">
            <option value="">${escapeHtml(t(lang, 'customCutoffNone'))}</option>
            ${(chapter.missions || [])
              .filter((m) => m.lockout === 'major' || m.lockout === 'point_of_no_return')
              .map(
                (m) =>
                  `<option value="${m.order}">${escapeHtml(`${t(lang, 'beforePrefix')} #${m.order} ${m.title}`)}</option>`
              )
              .join('')}
            <option value="${chapter.missions.length}">${escapeHtml(t(lang, 'customCutoffChapterEnd', { num: chapter.number }))}</option>
          </select>
        </div>
        <div class="field">
          <label for="custom-summary">${escapeHtml(t(lang, 'customSummaryLabel'))}</label>
          <textarea id="custom-summary" class="textarea-input" maxlength="600" placeholder="${escapeHtml(t(lang, 'customSummaryPlaceholder'))}"></textarea>
        </div>
        <div class="field">
          <label for="custom-url">${escapeHtml(t(lang, 'customUrlLabel'))}</label>
          <input type="url" id="custom-url" class="text-input" placeholder="https://www.gtabase.com/gta-6/map" />
        </div>
        <button type="submit" class="btn btn-primary">${escapeHtml(t(lang, 'customSubmitBtn'))}</button>
      </form>
    </section>

    <section class="section-block">
      <div class="section-header">
        <h2 class="section-title"><span class="section-dot section-dot--now"></span>${escapeHtml(t(lang, 'customListSection'))}</h2>
        <span class="section-count">${escapeHtml(t(lang, 'itemCount', { count: customItems.length }))}</span>
      </div>
      <div class="card-stack">
        ${
          customItems.length > 0
            ? customItems
                .map((c) =>
                  renderItemCard(
                    {
                      ...c,
                      windowLabel:
                        c.targetTab === 'timeline'
                          ? `${t(lang, 'navTimeline')}${c.cutoffMission ? ` · ${t(lang, 'beforePrefix')} #${c.cutoffMission}` : ''}`
                          : c.targetTab === 'loot'
                            ? t(lang, 'navLoot')
                            : t(lang, 'customTabNotes'),
                      isCustom: true
                    },
                    {
                      isChecked: completedSet.has(c.id),
                      isSkipped: ignoredSet.has(c.id),
                      lang
                    }
                  )
                )
                .join('')
            : `<div class="empty-state">${escapeHtml(t(lang, 'customEmpty'))}</div>`
        }
      </div>
    </section>

    <section class="section-block">
      <div class="section-header">
        <h2 class="section-title"><span class="section-dot section-dot--soon"></span>${escapeHtml(t(lang, 'backupSection'))}</h2>
      </div>
      <div class="panel-card">
        <p class="card-details" style="margin: 0 0 12px;">${t(lang, 'backupHint')}</p>
        <div class="btn-row">
          <button type="button" id="export-backup-btn" class="btn btn-secondary">${escapeHtml(t(lang, 'exportBtn'))}</button>
          <label class="btn btn-secondary" for="import-backup-input" style="cursor: pointer;">
            ${escapeHtml(t(lang, 'importBtn'))}
            <input type="file" id="import-backup-input" accept="application/json,.json" hidden />
          </label>
        </div>
        <div style="margin-top: 10px;">
          <button type="button" id="open-reset-btn" class="btn btn-danger" style="width: 100%;">${escapeHtml(t(lang, 'resetBtn'))}</button>
        </div>
      </div>
    </section>

    <section class="section-block">
      <div class="section-header">
        <h2 class="section-title"><span class="section-dot section-dot--past"></span>${escapeHtml(t(lang, 'dbInfoSection'))}</h2>
      </div>
      <div class="panel-card">
        <p class="card-details" style="margin: 0 0 6px;"><strong>${escapeHtml(t(lang, 'lastVerifiedLabel'))}</strong> ${escapeHtml(db.lastVerified)} · <strong>${escapeHtml(db.patchBaseline)}</strong></p>
        <p class="card-details" style="margin: 0 0 6px;"><strong>${escapeHtml(t(lang, 'sourcesLabel'))}</strong> ${escapeHtml(db.sources.join(', '))}</p>
        <p class="card-details" style="margin: 0;">${t(lang, 'ch2UpdateHint')}</p>
      </div>
    </section>
  `;
}

function renderUpdateBanner(db, chapter, userState) {
  const lang = normalizeLang(userState.lang);
  const summary = getUnseenUpdateSummary(db, chapter, userState);
  if (!summary.hasUpdate) return '';
  const desc =
    summary.visibleNewItems.length > 0
      ? t(lang, 'updateBannerDesc', { count: summary.visibleNewItems.length })
      : t(lang, 'updateBannerPatchOnly');
  return `
    <div class="update-banner" role="region" aria-label="${escapeHtml(t(lang, 'updatesDialogTitle'))}">
      <div class="update-banner-text">
        <strong>${escapeHtml(t(lang, 'updateBannerTitle', { version: summary.latestVersion }))}</strong>
        <span>${escapeHtml(desc)}</span>
      </div>
      <div class="update-banner-actions">
        <button type="button" class="update-view-btn" data-open-updates>${escapeHtml(t(lang, 'updateViewBtn'))}</button>
        <button type="button" class="update-dismiss-btn" data-dismiss-update-banner aria-label="Tutup">
          <svg class="ui-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
        </button>
      </div>
    </div>
  `;
}

export function renderUpdatesDialog(db, chapter, userState) {
  const lang = normalizeLang(userState.lang);
  const container = document.getElementById('updates-content');
  if (!container) return;
  const summary = getUnseenUpdateSummary(db, chapter, userState);

  const entriesHtml = summary.entries
    .map((entry) => {
      const text = lang === 'en' ? entry.summaryEn || entry.summaryMs : entry.summaryMs || entry.summaryEn;
      return `
        <div class="changelog-entry">
          <div class="changelog-meta">
            <span>v${entry.version} · ${escapeHtml(entry.patchBaseline || db.patchBaseline)}</span>
            <span>${escapeHtml(entry.date || '')}</span>
          </div>
          <p class="changelog-summary">${escapeHtml(text || '')}</p>
        </div>
      `;
    })
    .join('');

  const itemsHtml = summary.visibleNewItems
    .map((item) => {
      const primaryTab = item.tabs?.[0] || 'timeline';
      return `
        <button type="button" class="search-hit" data-update-jump-item="${escapeHtml(item.id)}" data-update-jump-tab="${escapeHtml(primaryTab)}">
          <strong>${escapeHtml(item.title)}</strong>
          <p>${escapeHtml(item.summary || '')}</p>
        </button>
      `;
    })
    .join('');

  container.innerHTML = `
    ${entriesHtml}
    ${itemsHtml ? `<div class="card-stack">${itemsHtml}</div>` : ''}
    <p class="card-details" style="margin: 0;">${escapeHtml(t(lang, 'updatesSpoilerSafeNote'))}</p>
    <button type="button" class="btn btn-primary" data-mark-updates-read>${escapeHtml(t(lang, 'updatesMarkReadBtn'))}</button>
  `;
}

export function renderMainContent(db, chapter, userState, options = {}) {
  const { transition = 'none', justUnmaskedId = null } = options;
  const main = document.getElementById('main-content');
  let html;
  if (userState.activeTab === 'loot') {
    html = renderLootTab(db, chapter, userState);
  } else if (userState.activeTab === 'prep') {
    html = renderPrepTab(db, chapter, userState);
  } else if (userState.activeTab === 'notes') {
    html = renderNotesTab(db, chapter, userState);
  } else {
    html = renderTimelineTab(db, chapter, userState, justUnmaskedId);
  }

  const bannerHtml = renderUpdateBanner(db, chapter, userState);

  const stageCls =
    transition === 'right'
      ? 'tab-stage tab-stage--from-right'
      : transition === 'left'
        ? 'tab-stage tab-stage--from-left'
        : transition === 'fade'
          ? 'tab-stage tab-stage--fade'
          : 'tab-stage';

  main.innerHTML = `<div class="${stageCls}">${bannerHtml}${html}</div>`;
  updateNavIndicator(userState.activeTab);
}

function buildMissionBadgesHtml(m, selected, isDone, lang) {
  const badges = [];
  if (selected) badges.push(`<span class="badge badge--patch">${ICONS.play}${escapeHtml(t(lang, 'missionCurrentBadge'))}</span>`);
  if (isDone) badges.push(`<span class="badge badge--verified">${ICONS.check}${escapeHtml(t(lang, 'missionDoneBadge'))}</span>`);
  if (m.lockout === 'point_of_no_return') {
    badges.push(`<span class="badge badge--patch">${ICONS.warn}${escapeHtml(t(lang, 'missionPnrBadge'))}</span>`);
  } else if (m.lockout === 'major') {
    badges.push(`<span class="badge badge--speculation">${ICONS.bolt}${escapeHtml(t(lang, 'missionLockoutBadge'))}</span>`);
  } else if (m.hasSpoiler) {
    badges.push(`<span class="badge badge--custom">${ICONS.lock}${escapeHtml(t(lang, 'missionSpoilerBadge'))}</span>`);
  }
  return badges.join('');
}

function renderMissionToolbar(chapter, userState) {
  const lang = normalizeLang(userState.lang);
  const currentMissionOrder = userState.currentMissionOrder;
  const completedSet = new Set(userState.completedMissions || []);
  const activeFilter = userState.missionFilter || 'all';
  const totalCount = chapter.missions.length;
  const doneCount = completedSet.size;
  const todoCount = totalCount - doneCount;

  const toolbar = document.getElementById('mission-toolbar');
  const hasUnmarkedBefore =
    currentMissionOrder > 1 &&
    Array.from({ length: currentMissionOrder - 1 }, (_, idx) => idx + 1).some((n) => !completedSet.has(n));

  toolbar.innerHTML = `
    <div class="chip-row" role="tablist">
      <button type="button" role="tab" aria-selected="${activeFilter === 'all' ? 'true' : 'false'}" class="chip ${activeFilter === 'all' ? 'is-active' : ''}" data-mission-filter="all">${escapeHtml(t(lang, 'missionFilterAll', { count: totalCount }))}</button>
      <button type="button" role="tab" aria-selected="${activeFilter === 'todo' ? 'true' : 'false'}" class="chip ${activeFilter === 'todo' ? 'is-active' : ''}" data-mission-filter="todo">${escapeHtml(t(lang, 'missionFilterTodo', { count: todoCount }))}</button>
      <button type="button" role="tab" aria-selected="${activeFilter === 'done' ? 'true' : 'false'}" class="chip ${activeFilter === 'done' ? 'is-active' : ''}" data-mission-filter="done">${escapeHtml(t(lang, 'missionFilterDone', { count: doneCount }))}</button>
    </div>
    ${
      hasUnmarkedBefore
        ? `<button type="button" class="mission-quick-btn" data-mark-missions-before="${currentMissionOrder}">${ICONS.check}<span>${escapeHtml(t(lang, 'missionBulkDone', { end: currentMissionOrder - 1 }))}</span></button>`
        : ''
    }
  `;
}

export function patchMissionRowInPlace(chapter, userState, missionOrder) {
  const lang = normalizeLang(userState.lang);
  const m = chapter.missions.find((item) => item.order === missionOrder);
  if (!m) return;
  const isDone = (userState.completedMissions || []).includes(missionOrder);
  const selected = userState.currentMissionOrder === missionOrder;

  const row = document.querySelector(`.mission-row[data-mission-order="${missionOrder}"]`);
  if (row) {
    row.classList.toggle('is-done', isDone);
    const checkBtn = row.querySelector('.check-btn');
    if (checkBtn) {
      checkBtn.classList.toggle('is-checked', isDone);
      checkBtn.setAttribute('aria-pressed', isDone ? 'true' : 'false');
      if (isDone) {
        checkBtn.classList.remove('is-just-checked');
        void checkBtn.offsetWidth;
        checkBtn.classList.add('is-just-checked');
      } else {
        checkBtn.classList.remove('is-just-checked');
      }
    }
    const badgesEl = row.querySelector('.mission-row-badges');
    if (badgesEl) {
      const html = buildMissionBadgesHtml(m, selected, isDone, lang);
      badgesEl.innerHTML = html;
      badgesEl.hidden = !html;
    }
  }

  renderMissionToolbar(chapter, userState);
}

export function renderMissionPicker(chapter, userState) {
  const lang = normalizeLang(userState.lang);
  const titleEl = document.getElementById('mission-dialog-title');
  if (titleEl) {
    titleEl.textContent = `Chapter ${chapter.number} · ${chapter.title}`;
  }
  const currentMissionOrder = userState.currentMissionOrder;
  const completedSet = new Set(userState.completedMissions || []);
  const activeFilter = userState.missionFilter || 'all';

  renderMissionToolbar(chapter, userState);

  const visibleMissions = filterMissions(chapter.missions, userState.completedMissions, activeFilter);
  const list = document.getElementById('mission-list');

  if (visibleMissions.length === 0) {
    list.innerHTML = `<div class="empty-state">${escapeHtml(t(lang, 'missionEmptyFilter'))}</div>`;
    return;
  }

  list.innerHTML = visibleMissions
    .map((m) => {
      const selected = m.order === currentMissionOrder;
      const isDone = completedSet.has(m.order);
      const badgesHtml = buildMissionBadgesHtml(m, selected, isDone, lang);

      return `
        <div class="mission-row ${selected ? 'is-selected' : ''} ${isDone ? 'is-done' : ''}" data-mission-order="${m.order}">
          <button
            type="button"
            class="check-btn ${isDone ? 'is-checked' : ''}"
            data-toggle-mission-done="${m.order}"
            aria-pressed="${isDone ? 'true' : 'false'}"
            aria-label="#${m.order} ${escapeHtml(m.title)}"
          >${ICONS.check}</button>
          <button type="button" class="mission-select-btn" data-select-mission="${m.order}">
            <div class="mission-title-line">
              <span class="mission-row-num">#${m.order}</span>
              <span class="mission-row-title">${escapeHtml(m.title)}</span>
            </div>
            ${m.note ? `<span class="mission-row-note">${escapeHtml(m.note)}</span>` : ''}
            <div class="mission-row-badges" ${!badgesHtml ? 'hidden' : ''}>${badgesHtml}</div>
          </button>
        </div>
      `;
    })
    .join('');
}

export function renderSettingsDialog(db, chapter, userState) {
  const lang = normalizeLang(userState.lang);
  const container = document.getElementById('settings-content');
  if (!container) return;
  const doneMissionsCount = (userState.completedMissions || []).length;
  const hideDone = Boolean(userState.hideCompleted);
  const unlockedChapters = (db.chapters || []).filter((c) => c.unlocked && Array.isArray(c.missions) && c.missions.length > 0);

  container.innerHTML = `
    ${
      unlockedChapters.length > 1
        ? `
          <div class="settings-row">
            <div>
              <strong style="font-size: 14px;">${escapeHtml(t(lang, 'settingsChapterTitle'))}</strong>
              <div style="font-size: 12px; color: var(--text-secondary);">${escapeHtml(t(lang, 'settingsChapterDesc'))}</div>
            </div>
            <div class="lang-segmented" role="group" aria-label="Chapter">
              ${unlockedChapters
                .map(
                  (c) =>
                    `<button type="button" class="lang-seg-btn ${c.id === chapter.id ? 'is-active' : ''}" data-switch-chapter="${escapeHtml(c.id)}">CH ${c.number}</button>`
                )
                .join('')}
            </div>
          </div>
        `
        : ''
    }

    <div class="settings-row">
      <div>
        <strong style="font-size: 14px;">${escapeHtml(t(lang, 'settingsLangTitle'))}</strong>
        <div style="font-size: 12px; color: var(--text-secondary);">${escapeHtml(t(lang, 'settingsLangDesc'))}</div>
      </div>
      <div class="lang-segmented" role="group" aria-label="Language">
        <button type="button" class="lang-seg-btn ${lang === 'ms' ? 'is-active' : ''}" data-set-lang="ms">BM</button>
        <button type="button" class="lang-seg-btn ${lang === 'en' ? 'is-active' : ''}" data-set-lang="en">EN</button>
      </div>
    </div>

    <div class="settings-row">
      <div>
        <strong style="font-size: 14px;">${escapeHtml(t(lang, 'settingsHideTitle'))}</strong>
        <div style="font-size: 12px; color: var(--text-secondary);">${escapeHtml(t(lang, 'settingsHideDesc'))}</div>
      </div>
      <button type="button" class="toggle-pill ${hideDone ? 'is-active' : ''}" data-toggle-hide-completed>
        ${escapeHtml(hideDone ? t(lang, 'settingsOn') : t(lang, 'settingsOff'))}
      </button>
    </div>

    <div class="panel-card">
      <p class="card-details" style="margin: 0 0 10px;">${t(lang, 'settingsStats', {
        items: (userState.completedIds || []).length,
        skipped: (userState.ignoredIds || []).length,
        missions: doneMissionsCount,
        totalMissions: chapter.missions.length,
        custom: (userState.customItems || []).length
      })}</p>
      <div class="btn-row">
        <button type="button" class="btn btn-secondary" data-export-backup>${escapeHtml(t(lang, 'exportBtn'))}</button>
        <label class="btn btn-secondary" for="settings-import-input" style="cursor: pointer;">
          ${escapeHtml(t(lang, 'importBtn'))}
          <input type="file" id="settings-import-input" class="import-backup-file" accept="application/json,.json" hidden />
        </label>
      </div>
      <div style="margin-top: 10px;">
        <button type="button" class="btn btn-danger" data-open-reset style="width: 100%;">${escapeHtml(t(lang, 'resetBtn'))}</button>
      </div>
    </div>

    <div class="panel-card">
      <p class="card-details" style="margin: 0 0 6px;"><strong>${escapeHtml(t(lang, 'lastVerifiedLabel'))}</strong> ${escapeHtml(db.lastVerified)} · <strong>${escapeHtml(db.patchBaseline)}</strong></p>
      <p class="card-details" style="margin: 0;"><strong>${escapeHtml(t(lang, 'sourcesLabel'))}</strong> ${escapeHtml(db.sources.join(', '))}</p>
    </div>

    <button type="button" class="btn btn-secondary" data-close-dialog="settings-dialog">${escapeHtml(t(lang, 'settingsCloseBtn'))}</button>
  `;
}

export function renderSearchResults(hits, query, lang = 'ms') {
  const safeLang = normalizeLang(lang);
  const container = document.getElementById('search-results');
  if (!String(query || '').trim()) {
    container.innerHTML = `<div class="empty-state">${t(safeLang, 'searchPrompt')}</div>`;
    return;
  }
  if (hits.length === 0) {
    container.innerHTML = `<div class="empty-state">${escapeHtml(t(safeLang, 'searchEmpty', { query }))}</div>`;
    return;
  }
  container.innerHTML = hits
    .map((hit) => {
      const primaryTab = hit.tabs[0] || 'timeline';
      return `
        <button type="button" class="search-hit" data-jump-item="${escapeHtml(hit.id)}" data-jump-tab="${escapeHtml(primaryTab)}">
          <strong>${escapeHtml(hit.title)}</strong>
          <p>${escapeHtml(hit.summary)}</p>
        </button>
      `;
    })
    .join('');
}

export function updateSavingsReadoutLive(rawAmount, lang = 'ms', financialGoal = null) {
  const safeLang = normalizeLang(lang);
  const finGoal = financialGoal || { type: 'cap', target: SAVINGS_CAP };
  const evalResult = evaluateSavings(rawAmount, safeLang, finGoal);
  const targetStr = evalResult.target.toLocaleString('en-US');
  const fig = document.getElementById('savings-figure');
  const fill = document.getElementById('savings-bar-fill');
  const feedback = document.getElementById('savings-feedback');
  if (!fig || !fill || !feedback) return;

  fig.textContent = `$${evalResult.amount.toLocaleString('en-US')} / $${targetStr}`;
  fig.className = `savings-figure ${
    evalResult.status === 'overflow'
      ? 'savings-figure--overflow'
      : evalResult.status === 'optimal'
        ? 'savings-figure--optimal'
        : ''
  }`;

  fill.style.width = `${evalResult.clampedPercent}%`;
  fill.className = `savings-bar-fill ${
    evalResult.status === 'overflow'
      ? 'savings-bar-fill--overflow'
      : evalResult.status === 'optimal'
        ? 'savings-bar-fill--optimal'
        : ''
  }`;

  if (evalResult.status === 'overflow') {
    feedback.className = 'callout callout--danger';
    feedback.textContent = evalResult.warning;
  } else if (evalResult.status === 'optimal') {
    feedback.className = 'callout callout--ok';
    feedback.textContent =
      finGoal.type === 'target'
        ? t(safeLang, 'targetReachedOptimal', { target: targetStr })
        : t(safeLang, 'savingsOptimal');
  } else {
    feedback.className = 'callout callout--warn';
    feedback.textContent =
      finGoal.type === 'target'
        ? t(safeLang, 'targetRemaining', {
            left: (evalResult.target - evalResult.amount).toLocaleString('en-US'),
            target: targetStr
          })
        : t(safeLang, 'savingsRemaining', {
            left: (evalResult.target - evalResult.amount).toLocaleString('en-US')
          });
  }
}

export function renderMapSheet(item, db, lang = 'ms') {
  const safeLang = normalizeLang(lang);
  const titleEl = document.getElementById('map-dialog-title');
  const badgeEl = document.getElementById('map-sheet-badge');
  const hintEl = document.getElementById('map-sheet-hint');
  const loadingEl = document.getElementById('map-loading');
  const loadingText = document.getElementById('map-loading-text');
  const offlineEl = document.getElementById('map-offline');
  const offlineTitle = document.getElementById('map-offline-title');
  const offlineBody = document.getElementById('map-offline-body');
  const iframe = document.getElementById('map-iframe');
  const extEl = document.getElementById('map-sheet-external');
  const tipEl = document.getElementById('map-consent-tip');

  const isNearby = item?.mapPinType === 'nearby';
  const hasExactPin = Boolean(item?.mapgenieId && /^\d+$/.test(String(item.mapgenieId)));
  const embedUrl = buildMapEmbedUrl(item, db.mapProviders);
  const directMapGenieUrl = hasExactPin
    ? `https://mapgenie.io/grand-theft-auto-6/maps/leonida?locationIds=${encodeURIComponent(String(item.mapgenieId))}`
    : sanitizeExternalUrl(db.mapProviders?.mapgenie?.url) || 'https://mapgenie.io/grand-theft-auto-6';

  titleEl.textContent = item?.title || t(safeLang, 'mapRegionBadge');
  badgeEl.textContent = isNearby
    ? t(safeLang, 'mapNearbyBadge')
    : hasExactPin
      ? t(safeLang, 'mapExactBadge')
      : t(safeLang, 'mapRegionBadge');
  badgeEl.className = `badge ${isNearby ? 'badge--speculation' : hasExactPin ? 'badge--verified' : 'badge--custom'}`;

  if (item?.mapHint) {
    hintEl.hidden = false;
    hintEl.textContent = item.mapHint;
  } else {
    hintEl.hidden = true;
    hintEl.textContent = '';
  }

  loadingText.textContent = t(safeLang, 'mapLoadingText');
  offlineTitle.textContent = t(safeLang, 'mapOfflineTitle');
  offlineBody.textContent = t(safeLang, 'mapOfflineBody');
  tipEl.textContent = t(safeLang, 'mapConsentTip');

  const extLinks = [
    `<a class="map-link" href="${escapeHtml(directMapGenieUrl)}" target="_blank" rel="noopener noreferrer">MapGenie ↗</a>`
  ];
  for (const key of ['gtabase', 'ign']) {
    const provider = db.mapProviders?.[key];
    const safeHref = sanitizeExternalUrl(provider?.url);
    if (safeHref) {
      const label = SHORT_MAP_LABELS[key] || provider.label;
      extLinks.push(
        `<a class="map-link" href="${escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)} ↗</a>`
      );
    }
  }
  extEl.innerHTML = `<span>${escapeHtml(t(safeLang, 'mapExternalLabel'))}</span>${extLinks.join('')}`;

  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  if (isOffline) {
    offlineEl.hidden = false;
    loadingEl.classList.add('is-hidden');
    iframe.src = 'about:blank';
  } else {
    offlineEl.hidden = true;
    loadingEl.classList.remove('is-hidden');
    iframe.onload = () => {
      loadingEl.classList.add('is-hidden');
    };
    iframe.src = embedUrl;
  }
}

export function showToast(message) {
  const region = document.getElementById('toast-region');
  if (!region) return;
  while (region.children.length >= 2) {
    region.firstElementChild?.remove();
  }
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  region.appendChild(el);

  setTimeout(() => {
    el.classList.add('is-leaving');
    setTimeout(() => el.remove(), 290);
  }, 2300);
}
