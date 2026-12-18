# ARCHITECTURE

Карта проекта для AI-ассистента. Обновляется при изменении состава файлов.

## Файлы

- `index.html` — точка входа: разметка экрана игры (canvas `#game`, HUD со счётом `#score`, оверлей `#overlay` с заголовком, текстом, итоговым счётом и кнопкой `#restart`), подключение `style.css` и `game.js`.
- `style.css` — оформление: полноэкранный layout без прокрутки (`100dvh`), тёмная «космическая» тема, HUD, оверлей, кнопка перезапуска, `touch-action: none` для canvas, класс `.hidden`.
- `game.js` — вся игровая логика на Vanilla JS (IIFE, ES6+): игровой цикл (requestAnimationFrame), машина состояний (STATE: MENU/PLAYING/GAME_OVER), обработка ввода (клавиатура A/D, стрелки, пробел/Enter; pointerdown/move/up), адаптация canvas под размер окна и devicePixelRatio, обновление счёта в HUD, показ оверлея и перезапуск по кнопке `#restart`. Внешних зависимостей нет.
- `.github/workflows/ci.yml` — CI/CD на GitHub Actions: job `validate` (наличие `index.html`/`style.css`/`game.js`, `node --check game.js`, ссылки на `style.css` и `game.js` в `index.html`, запрет внешних CDN) и job `deploy` (сборка `dist/` из трёх файлов + `.nojekyll` и публикация в ветку `gh-pages` через `git push` при пуше в `main`; GitHub Pages API не используется, права — `contents: write`). Runtime-зависимостей у игры по-прежнему нет.

## Связи

- `index.html` → `style.css` (link), `game.js` (script).
- `game.js` → DOM-элементы `#game`, `#score`, `#overlay`, `#overlay-title`, `#overlay-text`, `#overlay-score`, `#final-score`, `#restart`.
- `.github/workflows/ci.yml` → проверяет `index.html`, `style.css`, `game.js` и публикует их в ветку `gh-pages`.
