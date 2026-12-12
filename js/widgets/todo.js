import * as storage from '../storage.js';

const STORAGE_KEY = 'todo';

let tasks = [];

function createId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function loadTasks() {
  const saved = storage.get(STORAGE_KEY, []);
  if (!Array.isArray(saved)) return [];

  return saved
    .filter((task) => task && typeof task.text === 'string')
    .map((task) => ({
      id: task.id ?? createId(),
      text: task.text,
      done: Boolean(task.done),
    }));
}

function saveTasks() {
  storage.set(STORAGE_KEY, tasks);
}

export default {
  id: 'todo',
  title: 'Список дел',

  init() {
    tasks = loadTasks();
  },

  render(container) {
    const form = document.createElement('form');
    form.className = 'todo-form';

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'todo-input';
    input.placeholder = 'Новая задача…';
    input.setAttribute('aria-label', 'Новая задача');
    input.maxLength = 200;

    const addButton = document.createElement('button');
    addButton.type = 'submit';
    addButton.className = 'todo-add-button';
    addButton.textContent = 'Добавить';

    const list = document.createElement('ul');
    list.className = 'todo-list';

    const emptyMessage = document.createElement('p');
    emptyMessage.className = 'todo-empty';
    emptyMessage.textContent = 'Список пуст';

    function renderList() {
      list.replaceChildren();

      for (const task of tasks) {
        const item = document.createElement('li');
        item.className = 'todo-item';
        if (task.done) item.classList.add('is-done');

        const label = document.createElement('label');
        label.className = 'todo-label';

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.className = 'todo-checkbox';
        checkbox.checked = task.done;
        checkbox.setAttribute('aria-label', `Выполнено: ${task.text}`);
        checkbox.addEventListener('change', () => {
          task.done = checkbox.checked;
          saveTasks();
          renderList();
        });

        const text = document.createElement('span');
        text.className = 'todo-text';
        text.textContent = task.text;

        const deleteButton = document.createElement('button');
        deleteButton.type = 'button';
        deleteButton.className = 'todo-delete';
        deleteButton.textContent = '×';
        deleteButton.setAttribute('aria-label', `Удалить задачу: ${task.text}`);
        deleteButton.addEventListener('click', () => {
          tasks = tasks.filter((current) => current.id !== task.id);
          saveTasks();
          renderList();
        });

        label.appendChild(checkbox);
        label.appendChild(text);
        item.appendChild(label);
        item.appendChild(deleteButton);
        list.appendChild(item);
      }

      emptyMessage.hidden = tasks.length > 0;
    }

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const value = input.value.trim();
      if (!value) return;

      tasks.push({ id: createId(), text: value, done: false });
      saveTasks();
      input.value = '';
      renderList();
      input.focus();
    });

    form.appendChild(input);
    form.appendChild(addButton);
    container.appendChild(form);
    container.appendChild(list);
    container.appendChild(emptyMessage);

    renderList();
  },
};
