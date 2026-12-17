import * as storage from './storage.js';

const STORAGE_KEY = 'dailyImage';
const API_BASE = 'https://commons.wikimedia.org/api/rest_v1/feed/featured';
const REQUEST_TIMEOUT_MS = 8000;

let container = null;
let abortController = null;
let requestId = 0;

function todayKey() {
  return new Date().toISOString().slice(0, 10).split('-').join('/');
}

function formatDate(dateKey) {
  const [year, month, day] = dateKey.split('/').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

function loadCached() {
  const saved = storage.get(STORAGE_KEY, null);
  if (!saved || typeof saved !== 'object') return null;
  if (typeof saved.date !== 'string' || typeof saved.src !== 'string') return null;

  return saved;
}

function saveCached(data) {
  storage.set(STORAGE_KEY, data);
}

function imageSrc(image) {
  const original = image?.thumbnail?.source || image?.image?.source || '';
  if (typeof original !== 'string' || !original) return '';

  return original.replace(/\/\d+px-/, '/1280px-');
}

function imageTitle(image) {
  const raw = typeof image?.title === 'string' ? image.title : '';
  return raw.replace(/^File:/, '').replace(/\.[^.]+$/, '').replace(/_/g, ' ').trim();
}

function titleFromData(data) {
  if (typeof data?.title === 'string' && data.title.trim()) return data.title.trim();

  const page = typeof data?.filePage === 'string' ? data.filePage : '';
  const match = page.match(/\/File:(.+)$/);
  if (!match) return '';

  const name = match[1];
  try {
    return decodeURIComponent(name).replace(/\.[^.]+$/, '').replace(/_/g, ' ').trim();
  } catch {
    return name.replace(/\.[^.]+$/, '').replace(/_/g, ' ').trim();
  }
}

function licenseLabel(license) {
  if (!license || typeof license.code !== 'string') return 'Лицензия';

  const code = license.code;
  const version = code.match(/[0-9.]+$/)?.[0];
  let name = code.toUpperCase();

  if (code.includes('by-sa')) name = 'CC BY-SA';
  else if (code.includes('by')) name = 'CC BY';

  return version ? `${name} ${version}` : name;
}

function createLink(text, href, className) {
  const link = document.createElement('a');
  link.className = className;
  link.textContent = text;
  link.href = href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

function renderImage(data, options = {}) {
  const { stale = false } = options;
  const figure = document.createElement('figure');
  figure.className = 'daily-image-figure';

  const image = document.createElement('img');
  image.className = 'daily-image-picture';
  image.src = data.src;
  image.alt = (titleFromData(data) || data.description || 'Изображение дня').slice(0, 200);
  image.decoding = 'async';
  figure.appendChild(image);

  const caption = document.createElement('figcaption');
  caption.className = 'daily-image-caption daily-image-overlay';

  const title = titleFromData(data);
  if (title) {
    const titleEl = document.createElement('p');
    titleEl.className = 'daily-image-name';
    titleEl.textContent = title;
    caption.appendChild(titleEl);
  }

  const meta = document.createElement('div');
  meta.className = 'daily-image-meta';

  if (data.author) {
    const author = document.createElement('span');
    author.className = 'daily-image-author';
    author.textContent = `Автор: ${data.author}`;
    meta.appendChild(author);
  }

  if (data.license?.url) {
    meta.appendChild(createLink(licenseLabel(data.license), data.license.url, 'daily-image-license'));
  }

  if (data.filePage) {
    meta.appendChild(createLink('Открыть на Викискладе ↗', data.filePage, 'daily-image-source'));
  }

  if (title || data.author) {
    caption.appendChild(meta);
    figure.appendChild(caption);
  }

  container.replaceChildren(figure);

  if (stale) {
    const note = document.createElement('p');
    note.className = 'daily-image-note';
    const formattedDate = formatDate(data.date).replace(/\.$/, '');
    note.textContent = `Показано изображение от ${formattedDate}.`;
    container.appendChild(note);
  }
}

function renderLoading() {
  const message = document.createElement('p');
  message.className = 'daily-image-message';
  message.textContent = 'Загружаем изображение дня…';
  container.replaceChildren(message);
}

function renderError(stale) {
  if (stale) {
    renderImage(stale, { stale: true });
  } else {
    container.replaceChildren();
  }

  const message = document.createElement('p');
  message.className = 'daily-image-message';
  message.textContent = 'Не удалось загрузить изображение дня. Проверьте соединение.';

  const retry = document.createElement('button');
  retry.type = 'button';
  retry.className = 'daily-image-retry';
  retry.textContent = 'Повторить';
  retry.addEventListener('click', loadToday);

  container.append(message, retry);
}

async function loadToday() {
  const date = todayKey();

  if (abortController) abortController.abort();
  const controller = new AbortController();
  abortController = controller;

  const currentRequest = ++requestId;
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  renderLoading();

  try {
    const response = await fetch(`${API_BASE}/${date}`, {
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const payload = await response.json();
    const image = payload?.image;
    const src = imageSrc(image);
    if (!src) throw new Error('No image in response');

    const data = {
      date,
      src,
      title: imageTitle(image),
      description: image.description?.text || image.title?.replace(/^File:/, '') || '',
      author: image.artist?.text || '',
      license: {
        code: image.license?.code || '',
        url: image.license?.url || '',
      },
      filePage: image.file_page || '',
    };

    saveCached(data);
    if (currentRequest === requestId) renderImage(data);
  } catch {
    if (currentRequest === requestId) renderError(loadCached());
  } finally {
    clearTimeout(timeoutId);
    if (controller === abortController) abortController = null;
  }
}

export function initDailyImage() {
  container = document.getElementById('daily-image-content');
  if (!container) return;

  const cached = loadCached();
  if (cached?.date === todayKey()) {
    const upgradedSrc = typeof cached.src === 'string' ? cached.src.replace(/\/\d+px-/, '/1280px-') : cached.src;
    const data = upgradedSrc && upgradedSrc !== cached.src ? { ...cached, src: upgradedSrc } : cached;
    if (data !== cached) saveCached(data);
    renderImage(data);
    return;
  }

  loadToday();
}
