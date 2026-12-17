import { getWidget } from './registry.js';
import * as storage from './storage.js';
import { initDailyImage } from './daily-image.js';

const CONFIG_KEY = 'mydash-config';
const ACTIVE_TAB_KEY = 'activeTab';
const TAB_WIDGET_IDS = ['notes', 'todo', 'pomodoro'];
const TABS = [
  { id: 'home', label: 'Главная', panelId: 'tab-panel-home' },
  { id: 'notes', label: 'Заметки', panelId: 'tab-panel-notes', viewId: 'view-notes' },
  { id: 'todo', label: 'Список дел', panelId: 'tab-panel-todo', viewId: 'view-todo' },
  { id: 'pomodoro', label: 'Pomodoro', panelId: 'tab-panel-pomodoro', viewId: 'view-pomodoro' },
];

let currentConfig = null;
let draggedCard = null;

async function loadConfig() {
  const saved = localStorage.getItem(CONFIG_KEY);
  if (saved) {
    return JSON.parse(saved);
  }

  const response = await fetch('data/default-config.json');
  const text = await response.text();
  return JSON.parse(text);
}

function saveConfig(config) {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
}

const THEMES = ['light', 'dark', 'silver', 'gradient', 'cute', 'sepia'];

function normalizeTheme(theme) {
  return THEMES.includes(theme) ? theme : 'light';
}

function applyTheme(theme) {
  const value = normalizeTheme(theme);

  for (const name of THEMES) {
    document.body.classList.remove(`theme-${name}`);
  }
  document.body.classList.add(`theme-${value}`);
}

function saveWidgetOrder() {
  if (!currentConfig) return;

  const grid = document.getElementById('widget-grid');
  const homeOrder = [...grid.querySelectorAll('.widget-card')]
    .map((card) => card.dataset.widgetId)
    .filter(Boolean);

  const previous = Array.isArray(currentConfig.widgets) ? currentConfig.widgets : [];
  const remaining = previous.filter((id) => !homeOrder.includes(id));
  const missingTabs = TAB_WIDGET_IDS.filter((id) => !homeOrder.includes(id) && !remaining.includes(id));

  currentConfig.widgets = [...homeOrder, ...remaining, ...missingTabs];
  saveConfig(currentConfig);
}

function setupGridDropZone(grid) {
  grid.ondragover = (event) => {
    if (!draggedCard) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  };

  grid.ondrop = (event) => {
    if (!draggedCard) return;
    event.preventDefault();
    saveWidgetOrder();
  };
}

function setupCardDragging(card, handle) {
  let armed = false;

  function disarm() {
    armed = false;
    card.draggable = false;
    window.removeEventListener('mouseup', disarm);
    window.removeEventListener('dragend', disarm);
  }

  handle.addEventListener('mousedown', (event) => {
    if (event.button !== 0) return;
    armed = true;
    card.draggable = true;
    window.addEventListener('mouseup', disarm);
    window.addEventListener('dragend', disarm);
  });

  card.addEventListener('dragstart', (event) => {
    if (!armed) {
      event.preventDefault();
      return;
    }

    draggedCard = card;
    card.classList.add('is-dragging');
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', card.dataset.widgetId);
  });

  card.addEventListener('dragover', (event) => {
    if (!draggedCard || draggedCard === card) return;

    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';

    const rect = card.getBoundingClientRect();
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    const insertAfter = Math.abs(dy) > Math.abs(dx) ? dy > 0 : dx > 0;

    if (insertAfter) {
      card.after(draggedCard);
    } else {
      card.before(draggedCard);
    }
  });

  card.addEventListener('dragend', () => {
    card.classList.remove('is-dragging');
    draggedCard = null;
    saveWidgetOrder();
  });
}

function createWidgetCard(widget, config, options = {}) {
  const { draggable = false } = options;
  const card = document.createElement('article');
  card.className = 'widget-card';
  card.dataset.widgetId = widget.id;

  const title = document.createElement('h2');
  title.className = 'widget-title';
  title.textContent = widget.title;
  card.appendChild(title);

  if (draggable) {
    const handle = document.createElement('button');
    handle.type = 'button';
    handle.className = 'widget-drag-handle';
    handle.textContent = '⠿';
    handle.title = 'Перетащите, чтобы изменить порядок';
    handle.setAttribute('aria-label', `Перетащить карточку «${widget.title}»`);
    card.appendChild(handle);
    setupCardDragging(card, handle);
  }

  const body = document.createElement('div');
  body.className = 'widget-body';
  card.appendChild(body);

  widget.init(config);
  widget.render(body);

  return card;
}

function renderHomeGrid(widgetIds, config) {
  const grid = document.getElementById('widget-grid');
  if (!grid) return;

  grid.innerHTML = '';
  draggedCard = null;
  setupGridDropZone(grid);

  for (const id of widgetIds) {
    if (TAB_WIDGET_IDS.includes(id)) continue;

    const widget = getWidget(id);
    if (!widget) continue;

    grid.appendChild(createWidgetCard(widget, config, { draggable: true }));
  }
}

function renderTabWidget(widgetId, config) {
  const tab = TABS.find((item) => item.id === widgetId);
  if (!tab?.viewId) return;

  const container = document.getElementById(tab.viewId);
  if (!container) return;

  container.innerHTML = '';
  const widget = getWidget(widgetId);
  if (!widget) return;

  container.appendChild(createWidgetCard(widget, config, { draggable: false }));
}

function getActiveTabId() {
  const saved = storage.get(ACTIVE_TAB_KEY, 'home');
  return TABS.some((tab) => tab.id === saved) ? saved : 'home';
}

function switchTab(tabId, options = {}) {
  const { focusButton = false, persist = true } = options;
  const activeId = TABS.some((tab) => tab.id === tabId) ? tabId : 'home';

  for (const tab of TABS) {
    const panel = document.getElementById(tab.panelId);
    const button = document.getElementById(`tab-${tab.id}`);
    const isActive = tab.id === activeId;

    if (panel) panel.hidden = !isActive;
    if (button) {
      button.setAttribute('aria-selected', String(isActive));
      button.tabIndex = isActive ? 0 : -1;
      if (isActive && focusButton) button.focus();
    }
  }

  if (persist) storage.set(ACTIVE_TAB_KEY, activeId);
}

function isEditableTarget(target) {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;

  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

function initTabHotkeys() {
  document.addEventListener('keydown', (event) => {
    if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.repeat) return;
    if (isEditableTarget(event.target)) return;

    const match = /^Digit([1-4])$/.exec(event.code);
    if (!match) return;

    const index = Number(match[1]) - 1;
    const tab = TABS[index];
    if (!tab) return;

    event.preventDefault();
    switchTab(tab.id);
  });
}

function initTabs() {
  const buttons = TABS.map((tab) => document.getElementById(`tab-${tab.id}`)).filter(Boolean);

  buttons.forEach((button, index) => {
    button.addEventListener('click', () => {
      switchTab(button.dataset.tab);
    });

    button.addEventListener('keydown', (event) => {
      let nextIndex = null;

      if (event.key === 'ArrowRight') nextIndex = (index + 1) % buttons.length;
      if (event.key === 'ArrowLeft') nextIndex = (index - 1 + buttons.length) % buttons.length;
      if (event.key === 'Home') nextIndex = 0;
      if (event.key === 'End') nextIndex = buttons.length - 1;

      if (nextIndex === null) return;

      event.preventDefault();
      const nextTabId = buttons[nextIndex].dataset.tab;
      switchTab(nextTabId, { focusButton: true });
    });
  });

  switchTab(getActiveTabId(), { persist: false });
  initTabHotkeys();
}

function initThemePicker(config) {
  const select = document.getElementById('theme-select');
  if (!select) return;

  select.value = normalizeTheme(config.settings?.theme ?? 'light');

  select.addEventListener('change', () => {
    const next = normalizeTheme(select.value);
    config.settings = config.settings ?? {};
    config.settings.theme = next;
    saveConfig(config);
    applyTheme(next);
  });
}

function showError(message) {
  const views = document.getElementById('widget-views');
  if (!views) return;
  views.innerHTML = '';

  const el = document.createElement('p');
  el.className = 'error-message';
  el.textContent = message;
  views.appendChild(el);
}

async function main() {
  try {
    currentConfig = await loadConfig();
    applyTheme(currentConfig.settings?.theme ?? 'light');
    initDailyImage();
    renderHomeGrid(currentConfig.widgets, currentConfig);
    for (const id of TAB_WIDGET_IDS) {
      renderTabWidget(id, currentConfig);
    }
    initTabs();
    initThemePicker(currentConfig);
  } catch {
    showError('Не удалось загрузить конфиг. Проверьте data/default-config.json');
  }
}

main();
