# MyDash

Персональная стартовая страница из виджетов: часы, погода, заметки и другие блоки, которые вы добавите сами.

Проект создан и разрабатывается в OpenCode.

## Запуск

Приложение использует ES-модули и fetch для конфига — нужен локальный сервер:

```bash
cd mydash
npx --yes serve -p 3000
```

Или через Python:

```bash
cd mydash
python -m http.server 3000
```

Откройте в браузере: http://localhost:3000

## Структура проекта

```
mydash/
├── index.html              # Разметка
├── styles/main.css         # Стили и темы
├── js/
│   ├── app.js              # Точка входа
│   ├── storage.js          # Обёртка localStorage
│   ├── registry.js         # Реестр виджетов
│   └── widgets/            # Виджеты
├── data/default-config.json
├── AGENTS.md               # Правила проекта (OpenCode)
└── .opencode/skills/       # Скиллы OpenCode
```

## Контракт виджета

Каждый виджет — ES-модуль с полями `id`, `title`, `init()`, `render(container)`.

Подробности — в `AGENTS.md` и скилле `add-widget`.

## Задание

Расширьте приложение: добавьте новые виджеты, кастомизацию раскладки и исправьте ошибки. Подробное задание — в документе `MyDash_ТЗ_практическое_задание.md`.

## OpenCode

- **Правила:** `AGENTS.md` — контракт виджетов, стек, формат конфигов
- **Скиллы:** `.opencode/skills/` — `add-widget`, `add-theme`, `verify-dashboard`
