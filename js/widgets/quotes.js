import * as storage from '../storage.js';

const STORAGE_KEY = 'quotes';
const API_URL = 'https://dummyjson.com/quotes/random';
const REQUEST_TIMEOUT_MS = 8000;

let currentQuote = null;
let abortController = null;

function loadSavedQuote() {
  const saved = storage.get(STORAGE_KEY, null);
  if (saved && typeof saved.quote === 'string' && typeof saved.author === 'string') {
    return { quote: saved.quote, author: saved.author };
  }
  return null;
}

function saveQuote(quote) {
  storage.set(STORAGE_KEY, quote);
}

export default {
  id: 'quotes',
  title: 'Цитаты',

  init() {
    currentQuote = loadSavedQuote();
  },

  render(container) {
    const quoteEl = document.createElement('blockquote');
    quoteEl.className = 'quotes-text';

    const authorEl = document.createElement('div');
    authorEl.className = 'quotes-author';

    const messageEl = document.createElement('p');
    messageEl.className = 'quotes-message';
    messageEl.setAttribute('role', 'status');
    messageEl.hidden = true;

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'quotes-button';
    button.textContent = 'Новая цитата';

    function showQuote(quote) {
      quoteEl.textContent = `«${quote.quote}»`;
      authorEl.textContent = `— ${quote.author}`;
    }

    function showSavedOrLoading() {
      if (currentQuote) {
        showQuote(currentQuote);
      } else {
        quoteEl.textContent = 'Загрузка…';
        authorEl.textContent = '';
      }
    }

    async function loadQuote() {
      if (abortController) abortController.abort();
      const controller = new AbortController();
      abortController = controller;

      const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

      button.disabled = true;
      messageEl.hidden = true;

      try {
        const response = await fetch(API_URL, { signal: controller.signal, cache: 'no-store' });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const data = await response.json();
        if (controller !== abortController) return;
        if (typeof data.quote !== 'string' || typeof data.author !== 'string') {
          throw new Error('Некорректный ответ API');
        }

        currentQuote = { quote: data.quote, author: data.author };
        saveQuote(currentQuote);
        showQuote(currentQuote);
      } catch {
        if (controller !== abortController) return;
        messageEl.textContent = 'Не удалось загрузить цитату. Проверьте соединение.';
        messageEl.hidden = false;
      } finally {
        clearTimeout(timeoutId);
        if (controller === abortController) {
          abortController = null;
          button.disabled = false;
        }
      }
    }

    button.addEventListener('click', loadQuote);

    container.appendChild(quoteEl);
    container.appendChild(authorEl);
    container.appendChild(messageEl);
    container.appendChild(button);

    showSavedOrLoading();
    if (!currentQuote) loadQuote();
  },
};
