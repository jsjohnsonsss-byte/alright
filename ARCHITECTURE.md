# ARCHITECTURE

Карта проекта для AI-ассистента. Обновляется при изменении состава файлов.

## Файлы

- `index.html` — точка входа: разметка экрана игры (canvas `#game`, HUD со счётом `#score`, оверлей `#overlay` с заголовком, текстом, итоговым счётом и кнопкой `#restart`), подключение `style.css` и `game.js`.
- `style.css` — оформление: полноэкранный layout без прокрутки (`100dvh`), тёмная «космическая» тема, HUD, оверлей, кнопка перезапуска, `touch-action: none` для canvas, класс `.hidden`.
- `game.js` — вся игровая логика на Vanilla JS (IIFE, ES6+): игровой цикл (requestAnimationFrame), машина состояний (STATE: MENU/PLAYING/GAME_OVER), обработка ввода (клавиатура A/D, стрелки, пробел/Enter; pointerdown/move/up), адаптация canvas под размер окна и devicePixelRatio, обновление счёта в HUD, показ оверлея и перезапуск по кнопке `#restart`. Внешних зависимостей нет.
