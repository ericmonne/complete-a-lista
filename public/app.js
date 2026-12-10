const STORAGE_THEME_KEY = 'complete-a-lista-theme';
const STORAGE_PROGRESS_KEY = 'complete-a-lista-progress';
const STORAGE_SIDEBAR_WIDTH_KEY = 'complete-a-lista-sidebar-width';
const MIN_SIDEBAR_WIDTH = 300;
const IS_STATIC = document.documentElement.dataset.static === 'true';

function normalizeRoutePath(rawPath) {
  let p = String(rawPath || '').trim();
  if (p.startsWith('#')) p = p.slice(1);
  if (!p.startsWith('/')) p = `/${p}`;
  return p === '' ? '/' : p;
}

function toHref(routePath) {
  const clean = normalizeRoutePath(routePath);
  return IS_STATIC ? `#${clean}` : clean;
}

function getCurrentRoutePath() {
  return IS_STATIC
    ? normalizeRoutePath(window.location.hash || '/')
    : normalizeRoutePath(window.location.pathname || '/');
}

function apiUrlLists() {
  return IS_STATIC ? './api/lists.json' : '/api/lists';
}

function apiUrlCategories() {
  return IS_STATIC ? './api/categories.json' : '/api/categories';
}

function apiUrlListDetail(slug) {
  const encoded = encodeURIComponent(slug);
  return IS_STATIC ? `./api/lists/${encoded}.json` : `/api/lists/${encoded}`;
}

const state = {
  categories: [],
  languages: [],
  lists: [],
  sidebarQuery: '',
  catalogQuery: '',
  catalogCategory: '',
  catalogSubcategory: '',
  catalogLang: '',
  idiomasQuery: '',
  idiomasLang: '',
  currentList: null,
  foundIds: new Set(),
  revealedAll: false,
  showTranslationHint: false,
  showYearsHint: false,
  extraHintIndices: new Map(), // itemId -> Set<charIndex>
  elapsedSeconds: 0,
  timerHandle: null,
  lastMatchedId: null
};

const appShell = document.querySelector('.app-shell');
const sidebarToggleBtn = document.getElementById('sidebar-toggle');
const sidebarResizer = document.getElementById('sidebar-resizer');
const sidebarBackdrop = document.getElementById('sidebar-backdrop');
const sidebarSearchInput = document.getElementById('sidebar-search');
const sidebarCategoriesEl = document.getElementById('sidebar-categories');
const sidebarTotalBadge = document.getElementById('sidebar-total-badge');
const sidebarLanguagesToggle = document.getElementById('sidebar-languages-toggle');
const sidebarLanguagesEl = document.getElementById('sidebar-languages');
const sidebarLangTotalBadge = document.getElementById('sidebar-lang-total-badge');
const mainContent = document.getElementById('main-content');
const themeToggleBtn = document.getElementById('theme-toggle');
const themeIcon = document.getElementById('theme-icon');
const themeLabel = document.getElementById('theme-label');
const confirmModal = document.getElementById('confirm-modal');
const confirmModalTitle = document.getElementById('confirm-modal-title');
const confirmModalMessage = document.getElementById('confirm-modal-message');
const confirmCancelBtn = document.getElementById('confirm-cancel');
const confirmAcceptBtn = document.getElementById('confirm-accept');

let pendingConfirmAction = null;

function closeConfirmModal() {
  if (!confirmModal) return;
  confirmModal.hidden = true;
  pendingConfirmAction = null;
}

function openConfirmModal({ title, message, confirmLabel, onConfirm }) {
  if (!confirmModal) return;
  if (confirmModalTitle && title) confirmModalTitle.textContent = title;
  if (confirmModalMessage && message) confirmModalMessage.textContent = message;
  if (confirmAcceptBtn && confirmLabel) confirmAcceptBtn.textContent = confirmLabel;
  pendingConfirmAction = typeof onConfirm === 'function' ? onConfirm : null;
  confirmModal.hidden = false;
  if (confirmCancelBtn) confirmCancelBtn.focus();
}

if (confirmCancelBtn) {
  confirmCancelBtn.addEventListener('click', closeConfirmModal);
}

if (confirmAcceptBtn) {
  confirmAcceptBtn.addEventListener('click', () => {
    const action = pendingConfirmAction;
    closeConfirmModal();
    if (action) action();
  });
}

if (confirmModal) {
  confirmModal.addEventListener('click', (e) => {
    if (e.target === confirmModal) closeConfirmModal();
  });
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && confirmModal && !confirmModal.hidden) {
    closeConfirmModal();
  }
});

function normalizeText(str) {
  return String(str || '')
    .toLocaleLowerCase('pt-BR')
    .replace(/ø/g, 'o')
    .replace(/ł/g, 'l')
    .replace(/đ/g, 'd')
    .replace(/ß/g, 'ss')
    .replace(/æ/g, 'ae')
    .replace(/œ/g, 'oe')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripDiacriticsChar(ch) {
  const folded = String(ch)
    .replace(/ø/g, 'o')
    .replace(/Ø/g, 'O')
    .replace(/ł/g, 'l')
    .replace(/Ł/g, 'L')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return folded || ch;
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatDuration(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function loadAllProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_PROGRESS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function getListProgress(slug) {
  const all = loadAllProgress();
  const entry = all[slug];
  if (!entry) {
    return { foundIds: [], elapsedSeconds: 0, revealedAll: false };
  }
  return {
    foundIds: Array.isArray(entry.foundIds) ? entry.foundIds : [],
    elapsedSeconds: Number(entry.elapsedSeconds) || 0,
    revealedAll: Boolean(entry.revealedAll)
  };
}

function saveListProgress(slug, foundIdsSet, elapsedSeconds, revealedAll) {
  const all = loadAllProgress();
  all[slug] = {
    foundIds: Array.from(foundIdsSet),
    elapsedSeconds,
    revealedAll
  };
  try {
    localStorage.setItem(STORAGE_PROGRESS_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage quota errors
  }
}

function applyTheme(theme) {
  const resolved = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', resolved);
  localStorage.setItem(STORAGE_THEME_KEY, resolved);
  if (resolved === 'dark') {
    themeIcon.textContent = '☀️';
    themeLabel.textContent = 'Modo claro';
  } else {
    themeIcon.textContent = '🌙';
    themeLabel.textContent = 'Modo escuro';
  }
}

function initTheme() {
  const saved = localStorage.getItem(STORAGE_THEME_KEY);
  applyTheme(saved === 'dark' ? 'dark' : 'light');
  themeToggleBtn.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    applyTheme(current === 'dark' ? 'light' : 'dark');
  });
}

function setSidebarCollapsed(collapsed) {
  appShell.classList.toggle('sidebar-collapsed', collapsed);
  sidebarToggleBtn.setAttribute('aria-expanded', String(!collapsed));
  if (window.innerWidth <= 900) {
    sidebarBackdrop.hidden = collapsed;
  } else {
    sidebarBackdrop.hidden = true;
  }
}

function getMaxSidebarWidth() {
  return Math.max(MIN_SIDEBAR_WIDTH, Math.floor(window.innerWidth * 0.5));
}

function clampSidebarWidth(px) {
  const num = Number(px);
  if (!Number.isFinite(num)) return MIN_SIDEBAR_WIDTH;
  return Math.min(getMaxSidebarWidth(), Math.max(MIN_SIDEBAR_WIDTH, Math.round(num)));
}

function applySidebarWidth(px, persist = false) {
  const width = clampSidebarWidth(px);
  document.documentElement.style.setProperty('--sidebar-width', `${width}px`);
  if (sidebarResizer) {
    sidebarResizer.setAttribute('aria-valuemin', String(MIN_SIDEBAR_WIDTH));
    sidebarResizer.setAttribute('aria-valuemax', String(getMaxSidebarWidth()));
    sidebarResizer.setAttribute('aria-valuenow', String(width));
  }
  if (persist) {
    try {
      localStorage.setItem(STORAGE_SIDEBAR_WIDTH_KEY, String(width));
    } catch {
      // Ignore storage quota errors
    }
  }
  return width;
}

function initSidebarResizer() {
  const savedWidth = localStorage.getItem(STORAGE_SIDEBAR_WIDTH_KEY);
  applySidebarWidth(savedWidth ? Number(savedWidth) : MIN_SIDEBAR_WIDTH, false);

  window.addEventListener('resize', () => {
    const current = localStorage.getItem(STORAGE_SIDEBAR_WIDTH_KEY);
    applySidebarWidth(current ? Number(current) : MIN_SIDEBAR_WIDTH, false);
  });

  if (!sidebarResizer) return;

  let activePointerId = null;
  let startX = 0;
  let startWidth = MIN_SIDEBAR_WIDTH;

  const stopResizing = (persist) => {
    if (activePointerId === null) return;
    activePointerId = null;
    appShell.classList.remove('sidebar-resizing');
    document.body.classList.remove('is-resizing-sidebar');
    if (persist) {
      const currentVar = document.documentElement.style.getPropertyValue('--sidebar-width');
      const parsed = Number.parseInt(currentVar, 10);
      applySidebarWidth(Number.isFinite(parsed) ? parsed : MIN_SIDEBAR_WIDTH, true);
    }
  };

  sidebarResizer.addEventListener('pointerdown', (e) => {
    if (window.innerWidth <= 900 || appShell.classList.contains('sidebar-collapsed')) return;
    activePointerId = e.pointerId;
    startX = e.clientX;
    const currentVar = document.documentElement.style.getPropertyValue('--sidebar-width');
    startWidth = clampSidebarWidth(Number.parseInt(currentVar, 10) || MIN_SIDEBAR_WIDTH);
    appShell.classList.add('sidebar-resizing');
    document.body.classList.add('is-resizing-sidebar');
    if (typeof sidebarResizer.setPointerCapture === 'function') {
      sidebarResizer.setPointerCapture(e.pointerId);
    }
    e.preventDefault();
  });

  sidebarResizer.addEventListener('pointermove', (e) => {
    if (activePointerId !== e.pointerId) return;
    const deltaX = e.clientX - startX;
    applySidebarWidth(startWidth + deltaX, false);
  });

  sidebarResizer.addEventListener('pointerup', (e) => {
    if (activePointerId !== e.pointerId) return;
    stopResizing(true);
  });

  sidebarResizer.addEventListener('pointercancel', (e) => {
    if (activePointerId !== e.pointerId) return;
    stopResizing(true);
  });

  sidebarResizer.addEventListener('dblclick', () => {
    applySidebarWidth(MIN_SIDEBAR_WIDTH, true);
  });

  sidebarResizer.addEventListener('keydown', (e) => {
    const currentVar = document.documentElement.style.getPropertyValue('--sidebar-width');
    const currentWidth = clampSidebarWidth(Number.parseInt(currentVar, 10) || MIN_SIDEBAR_WIDTH);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      applySidebarWidth(currentWidth + 24, true);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      applySidebarWidth(currentWidth - 24, true);
    } else if (e.key === 'Home') {
      e.preventDefault();
      applySidebarWidth(MIN_SIDEBAR_WIDTH, true);
    } else if (e.key === 'End') {
      e.preventDefault();
      applySidebarWidth(getMaxSidebarWidth(), true);
    }
  });
}

function initSidebar() {
  initSidebarResizer();

  if (window.innerWidth <= 900) {
    setSidebarCollapsed(true);
  }

  sidebarToggleBtn.addEventListener('click', () => {
    const isCollapsed = appShell.classList.contains('sidebar-collapsed');
    setSidebarCollapsed(!isCollapsed);
  });

  sidebarBackdrop.addEventListener('click', () => {
    setSidebarCollapsed(true);
  });

  sidebarSearchInput.addEventListener('input', (e) => {
    state.sidebarQuery = e.target.value;
    renderSidebar();
  });
}

function filterListsLocal(lists, query) {
  const q = normalizeText(query);
  if (!q) return lists;
  return lists.filter((list) => {
    const haystack = [
      list.title,
      list.category,
      list.subcategory,
      list.language,
      list.languageLabel,
      list.description,
      ...(list.tags || [])
    ]
      .map(normalizeText)
      .join(' ');
    return haystack.includes(q);
  });
}

function renderSidebarListLink(list, activeSlug) {
  const progress = getListProgress(list.slug);
  const foundCount = progress.foundIds.length;
  const isCompleted = list.itemCount > 0 && foundCount >= list.itemCount;
  const isActive = list.slug === activeSlug;
  const classes = ['sidebar-list-link'];
  if (isActive) classes.push('active');
  if (isCompleted) classes.push('completed');

  const badgeText =
    foundCount > 0 ? `${foundCount}/${list.itemCount}` : `${list.itemCount}`;

  return `
    <a href="${toHref(`/jogo/${encodeURIComponent(list.slug)}`)}" class="${classes.join(' ')}" title="${escapeHtml(list.title)}" data-link>
      <span class="sidebar-list-title">${escapeHtml(list.title)}</span>
      <span class="count-pill">${escapeHtml(badgeText)}</span>
    </a>
  `;
}

function renderSidebarGroupHtml(groups, activeSlug, query) {
  let totalShown = 0;
  let containsActiveGroup = false;
  const html = [];

  for (const group of groups) {
    const matchingLists = query
      ? filterListsLocal(group.lists, query)
      : group.lists;

    if (matchingLists.length === 0) continue;
    totalShown += matchingLists.length;

    const containsActive = matchingLists.some((l) => l.slug === activeSlug);
    if (containsActive) containsActiveGroup = true;
    const shouldOpen = Boolean(query) || containsActive;

    let innerHtml = '';
    if (group.subcategories && group.subcategories.length > 0) {
      const subParts = [];
      for (const sub of group.subcategories) {
        const subMatches = query ? filterListsLocal(sub.lists, query) : sub.lists;
        if (subMatches.length === 0) continue;
        const subContainsActive = subMatches.some((l) => l.slug === activeSlug);
        const subOpen = Boolean(query) || subContainsActive;
        subParts.push(`
          <details class="subcategory-toggle" ${subOpen ? 'open' : ''}>
            <summary class="subcategory-summary">
              <span class="subcategory-summary-left">
                <span class="subcategory-arrow" aria-hidden="true">▸</span>
                <span>${escapeHtml(sub.name)}</span>
              </span>
              <span class="count-pill">${subMatches.length}</span>
            </summary>
            <div class="subcategory-list">
              ${subMatches.map((list) => renderSidebarListLink(list, activeSlug)).join('')}
            </div>
          </details>
        `);
      }
      const ungrouped = group.ungroupedLists || [];
      const ungroupedMatches = query ? filterListsLocal(ungrouped, query) : ungrouped;
      const ungroupedHtml = ungroupedMatches.map((list) => renderSidebarListLink(list, activeSlug)).join('');
      innerHtml = `${subParts.join('')}${ungroupedHtml}`;
    } else {
      innerHtml = matchingLists.map((list) => renderSidebarListLink(list, activeSlug)).join('');
    }

    html.push(`
      <details class="category-toggle" ${shouldOpen ? 'open' : ''}>
        <summary class="category-summary">
          <span class="category-summary-left">
            <span class="category-arrow" aria-hidden="true">▸</span>
            <span>${escapeHtml(group.name)}</span>
          </span>
          <span class="count-pill">${matchingLists.length}</span>
        </summary>
        <div class="category-list">
          ${innerHtml}
        </div>
      </details>
    `);
  }

  return { totalShown, html, containsActiveGroup };
}

function renderSidebar() {
  const q = normalizeText(state.sidebarQuery);
  const currentPath = getCurrentRoutePath();
  const activeSlug = currentPath.startsWith('/jogo/')
    ? decodeURIComponent(currentPath.slice('/jogo/'.length).replace(/\/+$/, ''))
    : '';

  const catResult = renderSidebarGroupHtml(state.categories, activeSlug, q ? state.sidebarQuery : '');
  sidebarTotalBadge.textContent = String(catResult.totalShown);
  sidebarCategoriesEl.innerHTML =
    catResult.html.length > 0
      ? catResult.html.join('')
      : '<div class="sidebar-empty">Nenhuma lista encontrada para essa busca.</div>';

  if (sidebarLanguagesEl && sidebarLangTotalBadge) {
    const langResult = renderSidebarGroupHtml(state.languages, activeSlug, q ? state.sidebarQuery : '');
    sidebarLangTotalBadge.textContent = String(langResult.totalShown);
    sidebarLanguagesEl.innerHTML =
      langResult.html.length > 0
        ? langResult.html.join('')
        : '<div class="sidebar-empty">Nenhuma lista de idioma encontrada.</div>';

    if (sidebarLanguagesToggle && (Boolean(q) && langResult.totalShown > 0 || langResult.containsActiveGroup || currentPath === '/idiomas')) {
      sidebarLanguagesToggle.open = true;
    }
  }
}

function stopTimer() {
  if (state.timerHandle) {
    clearInterval(state.timerHandle);
    state.timerHandle = null;
  }
}

function startTimer() {
  stopTimer();
  state.timerHandle = setInterval(() => {
    if (!state.currentList) return;
    if (
      state.revealedAll ||
      state.foundIds.size >= state.currentList.itemCount
    ) {
      stopTimer();
      return;
    }
    state.elapsedSeconds += 1;
    saveListProgress(
      state.currentList.slug,
      state.foundIds,
      state.elapsedSeconds,
      state.revealedAll
    );
    const timerEl = document.getElementById('game-timer');
    if (timerEl) {
      timerEl.textContent = formatDuration(state.elapsedSeconds);
    }
  }, 1000);
}

function updateNavActiveState(pathname) {
  document.querySelectorAll('.nav-pill').forEach((pill) => {
    const target = normalizeRoutePath(pill.getAttribute('href'));
    pill.classList.toggle('active', target === pathname);
  });
}

function renderListCard(list) {
  const progress = getListProgress(list.slug);
  const foundCount = progress.foundIds.length;
  const pct =
    list.itemCount > 0 ? Math.round((foundCount / list.itemCount) * 100) : 0;
  const isPracticeLang = list.language && list.language !== 'pt';
  const hasOptionalClue = Boolean(list.hasTranslations || list.hasClues);
  const clueLabel = list.clueLabel || (list.hasTranslations ? 'Tradução' : 'Dica');
  const hasYears = Boolean(list.hasYears);
  const yearsLabel = list.yearsLabel || 'Nascimento';

  return `
    <article class="list-card">
      <div class="list-card-top">
        <div class="badge-group">
          <span class="category-badge">${escapeHtml(list.category)}</span>
          ${list.subcategory ? `<span class="subcategory-badge">${escapeHtml(list.subcategory)}</span>` : ''}
          ${isPracticeLang ? `<span class="lang-badge">${escapeHtml(list.languageLabel || list.language.toUpperCase())}</span>` : ''}
        </div>
        <span class="items-badge">${list.itemCount} itens</span>
      </div>
      <h3 class="list-card-title">${escapeHtml(list.title)}</h3>
      <p class="list-card-desc">${escapeHtml(list.description)}</p>
      <div class="card-progress">
        <div class="card-progress-meta">
          <span>Progresso</span>
          <span>${foundCount}/${list.itemCount} (${pct}%)</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width: ${pct}%"></div>
        </div>
      </div>
      <div class="list-card-footer">
        <a href="${toHref(`/jogo/${encodeURIComponent(list.slug)}`)}" class="play-link" data-link>
          Jogar agora →
        </a>
      </div>
    </article>
  `;
}

function renderHomeView() {
  stopTimer();
  state.currentList = null;

  const totalItems = state.lists.reduce((acc, l) => acc + l.itemCount, 0);
  const bolsa = state.lists.find((l) => l.slug === 'tem-na-bolsa-de-mulher');
  const otherLists = state.lists.filter((l) => l.slug !== 'tem-na-bolsa-de-mulher');
  const featured = bolsa ? [bolsa, ...otherLists].slice(0, 6) : state.lists.slice(0, 6);

  mainContent.innerHTML = `
    <section class="hero-card">
      <span class="hero-eyebrow">Jogo de Memória e Vocabulário</span>
      <h1 class="hero-title">Complete a Lista</h1>
      <p class="hero-subtitle">
        Escolha uma categoria e tente lembrar todos os itens da lista sabendo apenas a primeira letra
        e o total de letras — por exemplo, <span class="hero-example-code">B???? (5)</span> para <strong>Batom</strong>.
        Todas as listas estão organizadas em ordem alfabética!
      </p>
      <div class="hero-actions">
        <a href="${toHref('/listas')}" class="btn-primary" data-link>
          Ver todas as listas
        </a>
        <a href="${toHref('/idiomas')}" class="btn-pink" data-link>
          Praticar Idiomas (EN / ES)
        </a>
        ${
          bolsa
            ? `<a href="${toHref(`/jogo/${encodeURIComponent(bolsa.slug)}`)}" class="btn-secondary" data-link>
                Jogar: ${escapeHtml(bolsa.title)}
              </a>`
            : ''
        }
      </div>
      <div class="hero-stats">
        <div class="stat-chip"><strong>${state.lists.length}</strong> listas disponíveis</div>
        <div class="stat-chip"><strong>${state.categories.length}</strong> categorias</div>
        <div class="stat-chip"><strong>${state.languages.length}</strong> idiomas para praticar</div>
        <div class="stat-chip"><strong>${totalItems}</strong> itens para descobrir</div>
      </div>
    </section>

    <section>
      <div class="section-header">
        <h2 class="section-title">Listas em destaque</h2>
        <a href="${toHref('/listas')}" class="btn-neutral" data-link>Explorar catálogo completo →</a>
      </div>
      <div class="lists-grid">
        ${featured.map(renderListCard).join('')}
      </div>
    </section>
  `;
}

function renderCatalogView() {
  stopTimer();
  state.currentList = null;

  const filtered = filterListsLocal(state.lists, state.catalogQuery).filter((list) => {
    if (state.catalogLang && (list.language || 'pt') !== state.catalogLang) return false;
    if (state.catalogCategory && list.category !== state.catalogCategory) return false;
    if (state.catalogSubcategory && list.subcategory !== state.catalogSubcategory) return false;
    return true;
  });

  const ptCount = state.lists.filter((l) => !l.language || l.language === 'pt').length;
  const langPillsHtml = [
    `<button type="button" class="filter-pill ${state.catalogLang === '' ? 'active' : ''}" data-lang="">Todos os idiomas (${state.lists.length})</button>`,
    `<button type="button" class="filter-pill ${state.catalogLang === 'pt' ? 'active' : ''}" data-lang="pt">Português (${ptCount})</button>`,
    ...state.languages.map(
      (lang) => `
      <button type="button" class="filter-pill ${state.catalogLang === lang.code ? 'active' : ''}" data-lang="${escapeHtml(lang.code)}">
        ${escapeHtml(lang.name)} (${lang.count})
      </button>`
    )
  ].join('');

  const availableCategories = state.catalogLang && state.catalogLang !== 'pt'
    ? []
    : state.categories;

  const categoryPillsHtml = availableCategories.length > 0
    ? [
        `<button type="button" class="filter-pill ${state.catalogCategory === '' ? 'active' : ''}" data-cat="">Todas as categorias</button>`,
        ...availableCategories.map(
          (cat) => `
          <button type="button" class="filter-pill ${state.catalogCategory === cat.name ? 'active' : ''}" data-cat="${escapeHtml(cat.name)}">
            ${escapeHtml(cat.name)} (${cat.count})
          </button>`
        )
      ].join('')
    : '';

  const selectedCategoryObj = state.catalogCategory
    ? availableCategories.find((cat) => cat.name === state.catalogCategory)
    : null;
  const availableSubcategories =
    selectedCategoryObj && Array.isArray(selectedCategoryObj.subcategories)
      ? selectedCategoryObj.subcategories
      : [];

  const subcatPillsHtml = availableSubcategories.length > 0
    ? [
        `<button type="button" class="filter-pill ${state.catalogSubcategory === '' ? 'active' : ''}" data-subcat="">Todas em ${escapeHtml(selectedCategoryObj.name)}</button>`,
        ...availableSubcategories.map(
          (sub) => `
          <button type="button" class="filter-pill ${state.catalogSubcategory === sub.name ? 'active' : ''}" data-subcat="${escapeHtml(sub.name)}">
            ${escapeHtml(sub.name)} (${sub.count})
          </button>`
        )
      ].join('')
    : '';

  mainContent.innerHTML = `
    <div class="section-header">
      <div>
        <h1 class="section-title" style="font-size: 1.75rem;">Todas as Listas</h1>
        <p class="game-desc">Todas as listas disponíveis para jogo, organizadas em ordem alfabética.</p>
      </div>
      <a href="${apiUrlLists()}" target="_blank" rel="noopener" class="endpoint-link" title="Abrir endpoint JSON com todas as listas">
        ${IS_STATIC ? 'GET api/lists.json ↗' : 'GET /api/lists ↗'}
      </a>
    </div>

    <div class="catalog-toolbar">
      <div class="catalog-search-row">
        <div class="search-box">
          <span class="search-icon" aria-hidden="true">🔍</span>
          <input
            id="catalog-search"
            type="search"
            value="${escapeHtml(state.catalogQuery)}"
            placeholder="Buscar listas por título, categoria, idioma ou palavra-chave (ex: bolsa, inglês)..."
            autocomplete="off"
            aria-label="Buscar em todas as listas"
          />
        </div>
      </div>
      <div class="filter-pills" id="catalog-lang-pills">
        ${langPillsHtml}
      </div>
      ${
        categoryPillsHtml
          ? `<div class="filter-pills" id="catalog-filter-pills">${categoryPillsHtml}</div>`
          : ''
      }
      ${
        subcatPillsHtml
          ? `<div class="filter-pills" id="catalog-subcat-pills">${subcatPillsHtml}</div>`
          : ''
      }
    </div>

    ${
      filtered.length > 0
        ? `<div class="lists-grid">${filtered.map(renderListCard).join('')}</div>`
        : `<div class="empty-state">Nenhuma lista corresponde ao filtro atual.</div>`
    }
  `;

  const searchInput = document.getElementById('catalog-search');
  searchInput.addEventListener('input', (e) => {
    state.catalogQuery = e.target.value;
    const pos = e.target.selectionStart;
    renderCatalogView();
    const nextInput = document.getElementById('catalog-search');
    if (nextInput) {
      nextInput.focus();
      if (typeof pos === 'number') {
        nextInput.setSelectionRange(pos, pos);
      }
    }
  });

  document.querySelectorAll('#catalog-lang-pills .filter-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.catalogLang = btn.getAttribute('data-lang') || '';
      if (state.catalogLang && state.catalogLang !== 'pt') {
        state.catalogCategory = '';
        state.catalogSubcategory = '';
      }
      renderCatalogView();
    });
  });

  document.querySelectorAll('#catalog-filter-pills .filter-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.catalogCategory = btn.getAttribute('data-cat') || '';
      state.catalogSubcategory = '';
      renderCatalogView();
    });
  });

  document.querySelectorAll('#catalog-subcat-pills .filter-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.catalogSubcategory = btn.getAttribute('data-subcat') || '';
      renderCatalogView();
    });
  });
}

function renderLanguagesView() {
  stopTimer();
  state.currentList = null;

  const langLists = state.lists.filter((list) => list.language && list.language !== 'pt');
  const filtered = filterListsLocal(langLists, state.idiomasQuery).filter((list) => {
    if (state.idiomasLang && list.language !== state.idiomasLang) return false;
    return true;
  });

  const langPillsHtml = [
    `<button type="button" class="filter-pill ${state.idiomasLang === '' ? 'active' : ''}" data-lang="">Todos os idiomas (${langLists.length})</button>`,
    ...state.languages.map(
      (lang) => `
      <button type="button" class="filter-pill ${state.idiomasLang === lang.code ? 'active' : ''}" data-lang="${escapeHtml(lang.code)}">
        ${escapeHtml(lang.name)} (${lang.count})
      </button>`
    )
  ].join('');

  mainContent.innerHTML = `
    <div class="section-header">
      <div>
        <h1 class="section-title" style="font-size: 1.75rem;">Praticar Idiomas</h1>
        <p class="game-desc">Listas temáticas de vocabulário em outros idiomas. A tradução em português aparece após o acerto (ou pode ser ativada como dica opcional).</p>
      </div>
    </div>

    <div class="catalog-toolbar">
      <div class="catalog-search-row">
        <div class="search-box">
          <span class="search-icon" aria-hidden="true">🔍</span>
          <input
            id="idiomas-search"
            type="search"
            value="${escapeHtml(state.idiomasQuery)}"
            placeholder="Buscar listas de idiomas (ex: animals, verbos, cocina)..."
            autocomplete="off"
            aria-label="Buscar listas de idiomas"
          />
        </div>
      </div>
      <div class="filter-pills" id="idiomas-lang-pills">
        ${langPillsHtml}
      </div>
    </div>

    ${
      filtered.length > 0
        ? `<div class="lists-grid">${filtered.map(renderListCard).join('')}</div>`
        : `<div class="empty-state">Nenhuma lista de idioma encontrada para o filtro atual.</div>`
    }
  `;

  const searchInput = document.getElementById('idiomas-search');
  searchInput.addEventListener('input', (e) => {
    state.idiomasQuery = e.target.value;
    const pos = e.target.selectionStart;
    renderLanguagesView();
    const nextInput = document.getElementById('idiomas-search');
    if (nextInput) {
      nextInput.focus();
      if (typeof pos === 'number') {
        nextInput.setSelectionRange(pos, pos);
      }
    }
  });

  document.querySelectorAll('#idiomas-lang-pills .filter-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.idiomasLang = btn.getAttribute('data-lang') || '';
      renderLanguagesView();
    });
  });
}

function buildHintWithExtraLetters(item, revealedIndices) {
  if (!revealedIndices || revealedIndices.size === 0) {
    return item.hint;
  }
  const chars = Array.from(item.name.trim());
  let letterIdx = 0;
  let masked = '';

  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    if (/\p{L}|\p{N}/u.test(ch)) {
      const isWordInitial = i === 0 || /[\s\-/]/.test(chars[i - 1]);
      if (isWordInitial) {
        masked += stripDiacriticsChar(ch).toLocaleUpperCase('pt-BR');
      } else if (revealedIndices.has(letterIdx)) {
        masked += stripDiacriticsChar(ch).toLocaleLowerCase('pt-BR');
      } else {
        masked += '?';
      }
      letterIdx += 1;
    } else {
      masked += ch;
    }
  }
  const baseHint = `${masked} (${item.letterCount})`;
  return item.suffix ? `${baseHint} ${item.suffix}` : baseHint;
}

function renderGameItemsGrid() {
  const list = state.currentList;
  if (!list) return '';

  return list.items
    .map((item) => {
      const isFound = state.foundIds.has(item.id);
      const isMissed = !isFound && state.revealedAll;
      const isJustFound = item.id === state.lastMatchedId;

      const classes = ['item-slot'];
      if (isFound) classes.push('found');
      if (isMissed) classes.push('missed');
      if (isJustFound) classes.push('just-found');

      const displayText =
        isFound || isMissed
          ? item.displayName || item.name
          : buildHintWithExtraLetters(item, state.extraHintIndices.get(item.id));

      const itemClue = item.translation || item.clue || '';
      const showClue = Boolean(itemClue) && (isFound || isMissed || state.showTranslationHint);
      const showYears = Boolean(item.years) && (isFound || isMissed || state.showYearsHint);
      const metaParts = [];
      if (showClue) metaParts.push(itemClue);
      if (showYears) metaParts.push(item.years);

      return `
        <div class="${classes.join(' ')}" data-item-id="${item.id}">
          <span class="item-index">${item.id}.</span>
          <div class="item-content">
            <span class="item-text">${escapeHtml(displayText)}</span>
            ${metaParts.length > 0 ? `<span class="item-translation">${escapeHtml(metaParts.join(' · '))}</span>` : ''}
          </div>
        </div>
      `;
    })
    .join('');
}

function updateGameHeaderMetrics() {
  const list = state.currentList;
  if (!list) return;

  const foundCount = state.foundIds.size;
  const pct =
    list.itemCount > 0 ? Math.round((foundCount / list.itemCount) * 100) : 0;

  const scoreEl = document.getElementById('game-score');
  const pctEl = document.getElementById('game-pct');
  const barEl = document.getElementById('game-progress-fill');

  if (scoreEl) scoreEl.textContent = `${foundCount}/${list.itemCount}`;
  if (pctEl) pctEl.textContent = `${pct}%`;
  if (barEl) barEl.style.width = `${pct}%`;
}

function setFeedback(message, tone = '') {
  const el = document.getElementById('game-feedback');
  if (!el) return;
  el.textContent = message;
  el.className = `feedback-line ${tone}`.trim();
}

function matchGuess(guessText, includeFound = false) {
  const list = state.currentList;
  if (!list) return null;
  const norm = normalizeText(guessText);
  if (!norm) return null;

  for (const item of list.items) {
    if (!includeFound && state.foundIds.has(item.id)) continue;
    if (normalizeText(item.name) === norm) return item;
    if (item.displayName && normalizeText(item.displayName) === norm) return item;
    for (const alias of item.aliases || []) {
      if (normalizeText(alias) === norm) return item;
    }
  }
  return null;
}

function handleFoundItem(item) {
  state.foundIds.add(item.id);
  state.lastMatchedId = item.id;
  saveListProgress(
    state.currentList.slug,
    state.foundIds,
    state.elapsedSeconds,
    state.revealedAll
  );

  const grid = document.getElementById('game-items-grid');
  if (grid) {
    grid.innerHTML = renderGameItemsGrid();
  }
  updateGameHeaderMetrics();
  renderSidebar();

  if (state.foundIds.size >= state.currentList.itemCount) {
    stopTimer();
    setFeedback(`Parabéns! Você completou todos os ${state.currentList.itemCount} itens!`, 'success');
    renderGameView(state.currentList);
  } else {
    const label = item.displayName || item.name;
    const extraParts = [];
    if (item.translation || item.clue) extraParts.push(item.translation || item.clue);
    if (item.years) extraParts.push(item.years);
    const msg = extraParts.length > 0 ? `${label} (${extraParts.join(' · ')})` : label;
    setFeedback(`Acertou: ${msg}!`, 'success');
  }
}

function renderGameView(list) {
  state.currentList = list;
  const foundCount = state.foundIds.size;
  const pct =
    list.itemCount > 0 ? Math.round((foundCount / list.itemCount) * 100) : 0;
  const isCompleted = list.itemCount > 0 && foundCount >= list.itemCount;

  const isPracticeLang = list.language && list.language !== 'pt';
  const hasOptionalClue = Boolean(list.hasTranslations || list.hasClues);
  const clueLabel = list.clueLabel || (list.hasTranslations ? 'Tradução' : 'Dica');
  const hasYears = Boolean(list.hasYears);
  const yearsLabel = list.yearsLabel || 'Nascimento';

  mainContent.innerHTML = `
    <nav class="breadcrumb" aria-label="Caminho">
      <a href="${toHref('/')}" data-link>Início</a>
      <span>/</span>
      <a href="${toHref(isPracticeLang ? '/idiomas' : '/listas')}" data-link>${isPracticeLang ? 'Idiomas' : 'Todas as Listas'}</a>
      <span>/</span>
      <span>${escapeHtml(isPracticeLang ? list.languageLabel : list.category)}</span>
      ${!isPracticeLang && list.subcategory ? `<span>/</span><span>${escapeHtml(list.subcategory)}</span>` : ''}
      <span>/</span>
      <strong>${escapeHtml(list.title)}</strong>
    </nav>

    <section class="game-header-card">
      <div class="game-title-row">
        <div>
          <div class="badge-group">
            <span class="category-badge">${escapeHtml(list.category)}</span>
            ${list.subcategory ? `<span class="subcategory-badge">${escapeHtml(list.subcategory)}</span>` : ''}
            ${isPracticeLang ? `<span class="lang-badge">${escapeHtml(list.languageLabel)}</span>` : ''}
          </div>
          <h1 class="game-title">${escapeHtml(list.title)}</h1>
          <p class="game-desc">${escapeHtml(list.description)}</p>
        </div>
        <div class="game-metrics">
          <div class="metric-box">
            <span class="metric-label">Acertos</span>
            <span id="game-score" class="metric-value">${foundCount}/${list.itemCount}</span>
          </div>
          <div class="metric-box">
            <span class="metric-label">Progresso</span>
            <span id="game-pct" class="metric-value">${pct}%</span>
          </div>
          <div class="metric-box">
            <span class="metric-label">Tempo</span>
            <span id="game-timer" class="metric-value">${formatDuration(state.elapsedSeconds)}</span>
          </div>
        </div>
      </div>
      <div class="progress-track">
        <div id="game-progress-fill" class="progress-fill" style="width: ${pct}%"></div>
      </div>
    </section>

    ${
      isCompleted
        ? `<div class="victory-banner">
            <span>🎉 Lista completa! Você encontrou todos os ${list.itemCount} itens em ${formatDuration(state.elapsedSeconds)}.</span>
            <button id="btn-play-again" type="button" class="btn-green">Jogar novamente</button>
          </div>`
        : ''
    }

    <section class="game-controls-bar" aria-label="Controles do jogo">
      <div class="answer-row">
        <input
          id="answer-input"
          class="answer-input"
          type="text"
          placeholder="Digite um item da lista..."
          autocomplete="off"
          ${isCompleted || state.revealedAll ? 'disabled' : ''}
          aria-label="Digite um item da lista"
        />
        <div class="game-action-buttons">
          ${
            hasOptionalClue
              ? `<button
                  id="btn-toggle-translation"
                  type="button"
                  class="btn-neutral ${state.showTranslationHint ? 'btn-translation-on' : ''}"
                  aria-pressed="${String(state.showTranslationHint)}"
                  title="Mostrar ou ocultar ${escapeHtml(clueLabel.toLowerCase())} como dica opcional"
                >
                  ${escapeHtml(clueLabel)}: ${state.showTranslationHint ? 'ON' : 'OFF'}
                </button>`
              : ''
          }
          ${
            hasYears
              ? `<button
                  id="btn-toggle-years"
                  type="button"
                  class="btn-neutral ${state.showYearsHint ? 'btn-translation-on' : ''}"
                  aria-pressed="${String(state.showYearsHint)}"
                  title="Mostrar ou ocultar ${escapeHtml(yearsLabel.toLowerCase())} como dica opcional"
                >
                  ${escapeHtml(yearsLabel)}: ${state.showYearsHint ? 'ON' : 'OFF'}
                </button>`
              : ''
          }
          <button
            id="btn-hint"
            type="button"
            class="btn-pink"
            ${isCompleted || state.revealedAll ? 'disabled' : ''}
          >
            Dica
          </button>
          <button
            id="btn-give-up"
            type="button"
            class="btn-secondary"
            ${isCompleted || state.revealedAll ? 'disabled' : ''}
          >
            Revelar tudo
          </button>
          <button id="btn-reset" type="button" class="btn-neutral">
            Reiniciar
          </button>
        </div>
      </div>
      <div id="game-feedback" class="feedback-line">
        Dica: digite sem se preocupar com acentos ou maiúsculas. Os acertos entram automaticamente!
      </div>
    </section>

    <section aria-label="Itens da lista em ordem alfabética">
      <div id="game-items-grid" class="items-grid">
        ${renderGameItemsGrid()}
      </div>
    </section>
  `;

  const answerInput = document.getElementById('answer-input');
  if (answerInput && !answerInput.disabled) {
    answerInput.focus();

    answerInput.addEventListener('input', (e) => {
      const value = e.target.value;
      const matched = matchGuess(value, false);
      if (matched) {
        e.target.value = '';
        handleFoundItem(matched);
      }
    });

    answerInput.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const value = answerInput.value.trim();
      if (!value) return;

      const freshMatch = matchGuess(value, false);
      if (freshMatch) {
        answerInput.value = '';
        handleFoundItem(freshMatch);
        return;
      }

      const alreadyMatch = matchGuess(value, true);
      if (alreadyMatch) {
        setFeedback(`"${alreadyMatch.name}" já foi encontrado!`, 'warn');
        answerInput.value = '';
        return;
      }

      answerInput.classList.remove('shake');
      void answerInput.offsetWidth;
      answerInput.classList.add('shake');
      setFeedback('Item não encontrado nesta lista.', 'warn');
    });
  }

  const btnToggleTranslation = document.getElementById('btn-toggle-translation');
  if (btnToggleTranslation) {
    btnToggleTranslation.addEventListener('click', () => {
      state.showTranslationHint = !state.showTranslationHint;
      btnToggleTranslation.textContent = `${clueLabel}: ${state.showTranslationHint ? 'ON' : 'OFF'}`;
      btnToggleTranslation.classList.toggle('btn-translation-on', state.showTranslationHint);
      btnToggleTranslation.setAttribute('aria-pressed', String(state.showTranslationHint));
      const grid = document.getElementById('game-items-grid');
      if (grid) {
        grid.innerHTML = renderGameItemsGrid();
      }
      setFeedback(
        state.showTranslationHint
          ? `Dica de ${clueLabel.toLowerCase()} ativada.`
          : `Dica de ${clueLabel.toLowerCase()} ocultada.`,
        ''
      );
    });
  }

  const btnToggleYears = document.getElementById('btn-toggle-years');
  if (btnToggleYears) {
    btnToggleYears.addEventListener('click', () => {
      state.showYearsHint = !state.showYearsHint;
      btnToggleYears.textContent = `${yearsLabel}: ${state.showYearsHint ? 'ON' : 'OFF'}`;
      btnToggleYears.classList.toggle('btn-translation-on', state.showYearsHint);
      btnToggleYears.setAttribute('aria-pressed', String(state.showYearsHint));
      const grid = document.getElementById('game-items-grid');
      if (grid) {
        grid.innerHTML = renderGameItemsGrid();
      }
      setFeedback(
        state.showYearsHint
          ? `Dica de ${yearsLabel.toLowerCase()} ativada.`
          : `Dica de ${yearsLabel.toLowerCase()} ocultada.`,
        ''
      );
    });
  }

  const btnHint = document.getElementById('btn-hint');
  if (btnHint) {
    btnHint.addEventListener('click', () => {
      const remaining = list.items.filter((item) => !state.foundIds.has(item.id));
      if (remaining.length === 0) return;

      const target = remaining[Math.floor(Math.random() * remaining.length)];
      if (!state.extraHintIndices.has(target.id)) {
        state.extraHintIndices.set(target.id, new Set());
      }
      const revealedSet = state.extraHintIndices.get(target.id);
      const chars = Array.from(target.name.trim());
      const unrevealedPositions = [];
      let letterIdx = 0;
      for (let i = 0; i < chars.length; i += 1) {
        if (/\p{L}|\p{N}/u.test(chars[i])) {
          const isWordInitial = i === 0 || /[\s\-/]/.test(chars[i - 1]);
          if (!isWordInitial && !revealedSet.has(letterIdx)) {
            unrevealedPositions.push(letterIdx);
          }
          letterIdx += 1;
        }
      }

      if (unrevealedPositions.length > 0) {
        const chosenPos =
          unrevealedPositions[Math.floor(Math.random() * unrevealedPositions.length)];
        revealedSet.add(chosenPos);
        const grid = document.getElementById('game-items-grid');
        if (grid) {
          grid.innerHTML = renderGameItemsGrid();
        }
        setFeedback(`Dica aplicada no item #${target.id}!`, 'success');
      } else {
        setFeedback(`Todas as letras do item #${target.id} já estão visíveis!`, 'warn');
      }
    });
  }

  const btnGiveUp = document.getElementById('btn-give-up');
  if (btnGiveUp) {
    btnGiveUp.addEventListener('click', () => {
      const remainingCount = list.itemCount - state.foundIds.size;
      openConfirmModal({
        title: 'Revelar todas as respostas?',
        message: `Tem certeza de que deseja revelar os ${remainingCount} itens restantes desta lista? O cronômetro será parado e não será possível continuar preenchendo sem reiniciar.`,
        confirmLabel: 'Sim, revelar tudo',
        onConfirm: () => {
          state.revealedAll = true;
          stopTimer();
          saveListProgress(
            list.slug,
            state.foundIds,
            state.elapsedSeconds,
            state.revealedAll
          );
          renderGameView(list);
          setFeedback('Todos os itens restantes foram revelados em laranja.', 'warn');
        }
      });
    });
  }

  const resetHandler = () => {
    state.foundIds = new Set();
    state.revealedAll = false;
    state.extraHintIndices = new Map();
    state.elapsedSeconds = 0;
    state.lastMatchedId = null;
    saveListProgress(list.slug, state.foundIds, 0, false);
    renderSidebar();
    renderGameView(list);
    startTimer();
  };

  const btnReset = document.getElementById('btn-reset');
  if (btnReset) btnReset.addEventListener('click', resetHandler);

  const btnPlayAgain = document.getElementById('btn-play-again');
  if (btnPlayAgain) btnPlayAgain.addEventListener('click', resetHandler);
}

async function openGameBySlug(slug) {
  mainContent.innerHTML = '<div class="loading-state">Carregando jogo...</div>';
  try {
    const res = await fetch(apiUrlListDetail(slug));
    if (!res.ok) {
      stopTimer();
      state.currentList = null;
      mainContent.innerHTML = `
        <div class="empty-state">
          <h2>Lista não encontrada</h2>
          <p>Não encontramos o jogo solicitado.</p>
          <a href="${toHref('/listas')}" class="btn-primary" data-link>Ver todas as listas</a>
        </div>
      `;
      return;
    }

    const list = await res.json();
    const saved = getListProgress(list.slug);
    state.foundIds = new Set(saved.foundIds);
    state.elapsedSeconds = saved.elapsedSeconds;
    state.revealedAll = saved.revealedAll;
    state.showTranslationHint = false;
    state.showYearsHint = false;
    state.extraHintIndices = new Map();
    state.lastMatchedId = null;

    renderSidebar();
    renderGameView(list);

    if (!state.revealedAll && state.foundIds.size < list.itemCount) {
      startTimer();
    } else {
      stopTimer();
    }
  } catch {
    mainContent.innerHTML =
      '<div class="empty-state">Erro ao carregar a lista. Tente novamente.</div>';
  }
}

async function navigate(rawPath, push = true) {
  const pathname = normalizeRoutePath(rawPath);
  if (push && getCurrentRoutePath() !== pathname) {
    if (IS_STATIC) {
      window.location.hash = `#${pathname}`;
    } else {
      window.history.pushState({}, '', pathname);
    }
  }
  updateNavActiveState(pathname);

  if (window.innerWidth <= 900) {
    setSidebarCollapsed(true);
  }

  if (pathname === '/' || pathname === '') {
    renderHomeView();
    renderSidebar();
    return;
  }

  if (pathname === '/listas') {
    renderCatalogView();
    renderSidebar();
    return;
  }

  if (pathname === '/idiomas') {
    renderLanguagesView();
    renderSidebar();
    return;
  }

  if (pathname.startsWith('/jogo/')) {
    const slug = decodeURIComponent(pathname.slice('/jogo/'.length).replace(/\/+$/, ''));
    await openGameBySlug(slug);
    return;
  }

  renderHomeView();
  renderSidebar();
}

async function bootstrap() {
  initTheme();
  initSidebar();

  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[data-link]');
    if (!link) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const href = link.getAttribute('href');
    if (href) {
      navigate(href, true);
    }
  });

  window.addEventListener(IS_STATIC ? 'hashchange' : 'popstate', () => {
    navigate(getCurrentRoutePath(), false);
  });

  try {
    const [listsRes, catsRes] = await Promise.all([
      fetch(apiUrlLists()),
      fetch(apiUrlCategories())
    ]);
    const listsData = await listsRes.json();
    const catsData = await catsRes.json();
    state.lists = listsData.lists || [];
    state.categories = catsData.categories || [];
    state.languages = catsData.languages || [];
    renderSidebar();
    await navigate(getCurrentRoutePath(), false);
  } catch {
    mainContent.innerHTML =
      '<div class="empty-state">Não foi possível conectar ao servidor.</div>';
  }
}

bootstrap();
