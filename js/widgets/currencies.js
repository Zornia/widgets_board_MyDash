import * as storage from '../storage.js';

const STORAGE_KEY = 'currencies';
const API_URL = 'https://api.frankfurter.dev/v1/latest?base=USD&symbols=EUR,GBP,JPY';
const CURRENCIES = ['EUR', 'GBP', 'JPY'];

let currentRates = null;

function loadSavedRates() {
  const saved = storage.get(STORAGE_KEY, null);
  if (!saved || typeof saved.date !== 'string' || !saved.rates || typeof saved.rates !== 'object') {
    return null;
  }

  const rates = {};
  for (const code of CURRENCIES) {
    if (!Number.isFinite(saved.rates[code])) return null;
    rates[code] = saved.rates[code];
  }
  return { date: saved.date, rates };
}

function saveRates(data) {
  storage.set(STORAGE_KEY, data);
}

function formatRate(value) {
  const digits = value >= 10 ? 2 : 4;
  return new Intl.NumberFormat('ru-RU', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

function formatDate(isoDate) {
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString('ru-RU', { timeZone: 'UTC' });
}

export default {
  id: 'currencies',
  title: 'Курсы валют',

  init() {
    currentRates = loadSavedRates();
  },

  render(container) {
    const list = document.createElement('div');
    list.className = 'currencies-list';

    const dateEl = document.createElement('div');
    dateEl.className = 'currencies-date';

    const messageEl = document.createElement('p');
    messageEl.className = 'currencies-message';
    messageEl.setAttribute('role', 'status');
    messageEl.hidden = true;

    function showRates(data) {
      list.replaceChildren();

      for (const code of CURRENCIES) {
        const row = document.createElement('div');
        row.className = 'currencies-row';

        const pair = document.createElement('span');
        pair.className = 'currencies-pair';
        pair.textContent = `1 USD → ${code}`;

        const value = document.createElement('span');
        value.className = 'currencies-value';
        value.textContent = formatRate(data.rates[code]);

        row.appendChild(pair);
        row.appendChild(value);
        list.appendChild(row);
      }

      dateEl.textContent = `Данные на ${formatDate(data.date)}`;
    }

    async function loadRates() {
      try {
        const response = await fetch(API_URL);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const data = await response.json();
        if (!data.rates || typeof data.rates !== 'object' || typeof data.date !== 'string') {
          throw new Error('Некорректный ответ API');
        }
        for (const code of CURRENCIES) {
          if (!Number.isFinite(data.rates[code])) throw new Error('Некорректный ответ API');
        }

        currentRates = { date: data.date, rates: data.rates };
        saveRates(currentRates);
        messageEl.hidden = true;
        showRates(currentRates);
      } catch {
        list.replaceChildren();
        dateEl.textContent = '';
        messageEl.textContent = 'Не удалось загрузить курсы валют. Проверьте соединение.';
        messageEl.hidden = false;
      }
    }

    container.appendChild(list);
    container.appendChild(dateEl);
    container.appendChild(messageEl);

    if (currentRates) {
      showRates(currentRates);
    } else {
      const loading = document.createElement('div');
      loading.className = 'currencies-loading';
      loading.textContent = 'Загрузка…';
      list.appendChild(loading);
      dateEl.textContent = '';
      loadRates();
    }
  },
};
