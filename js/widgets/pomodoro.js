import * as storage from '../storage.js';

const STORAGE_KEY = 'pomodoro';
const WORK_SECONDS = 25 * 60;
const BREAK_SECONDS = 5 * 60;
const TICK_MS = 250;

let state = null;
let timerId = null;
let timeEl = null;
let phaseEl = null;
let countEl = null;
let startButton = null;
let pauseButton = null;

function freshState() {
  return {
    mode: 'work',
    remaining: WORK_SECONDS,
    running: false,
    completed: 0,
    endAt: null,
  };
}

function durationFor(mode) {
  return mode === 'break' ? BREAK_SECONDS : WORK_SECONDS;
}

function loadState() {
  const saved = storage.get(STORAGE_KEY, null);
  if (!saved || typeof saved !== 'object') return freshState();

  const mode = saved.mode === 'break' ? 'break' : 'work';
  const max = durationFor(mode);
  const remaining = Number.isFinite(saved.remaining)
    ? Math.min(max, Math.max(0, Math.floor(saved.remaining)))
    : max;

  return {
    mode,
    remaining: remaining === 0 && !saved.running ? max : remaining,
    running: Boolean(saved.running),
    completed: Number.isFinite(saved.completed) ? Math.max(0, Math.floor(saved.completed)) : 0,
    endAt: Number.isFinite(saved.endAt) ? saved.endAt : null,
  };
}

function persist() {
  storage.set(STORAGE_KEY, state);
}

function stopTimer() {
  if (timerId !== null) {
    clearInterval(timerId);
    timerId = null;
  }
}

function startInterval() {
  // Гарантируем только один активный интервал
  stopTimer();
  timerId = setInterval(tick, TICK_MS);
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

function renderTime() {
  if (timeEl) timeEl.textContent = formatTime(state.remaining);
}

function renderInfo() {
  if (phaseEl) {
    phaseEl.textContent = state.mode === 'work' ? 'Работа' : 'Отдых';
    phaseEl.classList.toggle('is-break', state.mode === 'break');
  }
  if (countEl) {
    countEl.textContent = `Завершено рабочих циклов: ${state.completed}`;
  }
}

function updateControls() {
  if (startButton) startButton.disabled = state.running;
  if (pauseButton) pauseButton.disabled = !state.running;
}

function renderAll() {
  renderTime();
  renderInfo();
  updateControls();
}

function secondsLeft() {
  if (!Number.isFinite(state.endAt)) return state.remaining;
  return Math.max(0, Math.ceil((state.endAt - Date.now()) / 1000));
}

function tick() {
  const left = secondsLeft();

  if (left > 0) {
    if (left !== state.remaining) {
      state.remaining = left;
      persist();
      renderTime();
    }
    return;
  }

  // Фаза завершилась: работа -> отдых -> работа
  if (state.mode === 'work') {
    state.completed += 1;
    state.mode = 'break';
  } else {
    state.mode = 'work';
  }

  state.remaining = durationFor(state.mode);
  state.endAt = Date.now() + state.remaining * 1000;
  persist();
  renderAll();
}

function start() {
  state.running = true;
  state.endAt = Date.now() + state.remaining * 1000;
  persist();
  startInterval();
  renderAll();
}

function pause() {
  if (state.running) state.remaining = secondsLeft();
  state.running = false;
  state.endAt = null;
  stopTimer();
  persist();
  renderAll();
}

function reset() {
  stopTimer();
  state.mode = 'work';
  state.remaining = WORK_SECONDS;
  state.running = false;
  state.endAt = null;
  persist();
  renderAll();
}

export default {
  id: 'pomodoro',
  title: 'Таймер Pomodoro',

  init() {
    state = loadState();
  },

  render(container) {
    timeEl = document.createElement('div');
    timeEl.className = 'pomodoro-time';

    phaseEl = document.createElement('div');
    phaseEl.className = 'pomodoro-phase';

    countEl = document.createElement('div');
    countEl.className = 'pomodoro-count';

    const controls = document.createElement('div');
    controls.className = 'pomodoro-controls';

    startButton = document.createElement('button');
    startButton.type = 'button';
    startButton.className = 'pomodoro-start';
    startButton.textContent = 'Старт';
    startButton.addEventListener('click', start);

    pauseButton = document.createElement('button');
    pauseButton.type = 'button';
    pauseButton.className = 'pomodoro-pause';
    pauseButton.textContent = 'Пауза';
    pauseButton.addEventListener('click', pause);

    const resetButton = document.createElement('button');
    resetButton.type = 'button';
    resetButton.className = 'pomodoro-reset';
    resetButton.textContent = 'Сброс';
    resetButton.addEventListener('click', reset);

    controls.appendChild(startButton);
    controls.appendChild(pauseButton);
    controls.appendChild(resetButton);

    container.appendChild(timeEl);
    container.appendChild(phaseEl);
    container.appendChild(countEl);
    container.appendChild(controls);

    renderAll();

    if (state.running) {
      if (!Number.isFinite(state.endAt)) {
        state.endAt = Date.now() + state.remaining * 1000;
        persist();
      }
      startInterval();
      tick();
    }
  },
};
