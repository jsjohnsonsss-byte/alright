# ARCHITECTURE

Карта проекта для AI-ассистента. Обновляется при изменении состава файлов.

## Файлы

- `index.html` — точка входа: разметка экрана игры (canvas `#game`, HUD со счётом `#score`, оверлей `#overlay` с заголовком, текстом, итоговым счётом и кнопкой `#restart`), подключение `style.css`, `entities.js` и `game.js` обычными тегами `<script>` без `type="module"` (порядок: `entities.js` строго перед `game.js`; если тег отсутствует, `game.js` подгружает `entities.js` динамически).
- `style.css` — оформление: полноэкранный layout без прокрутки (`100dvh`), тёмная «космическая» тема, HUD, оверлей, кнопка перезапуска, `touch-action: none` для canvas, класс `.hidden`.
- `entities.js` — модуль сущностей на Vanilla JS (IIFE, ES6+), экспортирует глобальный объект `window.SpaceEntities`: хранилище `createStore()` (`bullets`, `particles`, `bonuses`, таймеры), `reset`, автострельба `updateFire` (плазменный заряд раз в 0.4 с, циклично), `updateBullets`, `spawnParticles`/`updateParticles` (частицы разрушения), `spawnBonus`/`spawnBonusChance` (шанс 5% — бонус «Энергетический щит» спавнится вместо метеорита, не более 2 одновременно), `updateBonuses` (только движение/удаление бонусов), `collideBullets` (снаряд × метеорит → разрушение метеорита, частицы + 5 очков, возвращает начисленные очки), `collectBonuses` (подбор щита), отрисовка `drawBullets`, `drawParticles`, `drawBonuses`, `drawShield`. Внешних зависимостей нет.
- `game.js` — вся игровая логика на Vanilla JS (IIFE, ES6+): игровой цикл (requestAnimationFrame), машина состояний (STATE: MENU/PLAYING/GAME_OVER), обработка ввода (клавиатура A/D, стрелки, пробел/Enter; pointerdown/move/up), адаптация canvas под размер окна и devicePixelRatio, обновление счёта в HUD, показ оверлея и перезапуск по кнопке `#restart`. Интеграция с `entities.js` через `window.SpaceEntities` (функция `updateEntities`, вызовы отрисовки в `draw`, флаг `player.shield` в `checkCollisions`/`resetGame`, вызов `spawnBonusChance` в `spawnMeteor` — бонус вместо метеорита); при отсутствии модуля на момент старта он подгружается динамически (`attachEntities`/`ensureEntities`), при полной недоступности механики отключаются без падения. Внешних зависимостей нет.
- `.github/workflows/ci.yml` — CI/CD на GitHub Actions: job `validate` (наличие `index.html`/`style.css`/`game.js`, `node --check game.js`, ссылки на `style.css` и `game.js` в `index.html`, запрет внешних CDN), job `deploy` (сборка `dist/` из трёх файлов + `.nojekyll` и публикация в ветку `gh-pages` через `git push` при пуше в `main`; GitHub Pages API не используется, права — `contents: write`) и job `apk` (JDK 17 + Android SDK + Gradle 8.7, копирование `index.html`/`style.css`/`game.js` в `android/app/src/main/assets/`, сборка `assembleDebug` и публикация APK артефактом `space-dodger-debug-apk`). Требует обновления: в списки копирования/валидации нужно добавить `entities.js`.
- `android/settings.gradle` — настройки Gradle-проекта: `pluginManagement`/`dependencyResolutionManagement` (google, mavenCentral), подключение модуля `:app`.
- `android/build.gradle` — корневой build-скрипт: объявление плагина Android Gradle Plugin 8.5.2 (`apply false`).
- `android/gradle.properties` — параметры Gradle/JVM и флаги Android (`useAndroidX=false`, `nonTransitiveRClass=true`).
- `android/app/build.gradle` — модуль приложения: `namespace`/`applicationId` `com.spacedodger`, `compileSdk 34`, `minSdk 24`, `targetSdk 34`, Java 17, debug/release без минификации.
- `android/app/src/main/AndroidManifest.xml` — манифест: одно активити `.MainActivity` (portrait, launcher-intent), тема `@style/AppTheme`, иконка `@drawable/ic_launcher`.
- `android/app/src/main/java/com/spacedodger/MainActivity.java` — нативная обёртка: `WebView` с включённым JS/DOM storage, загрузка `file:///android_asset/index.html`, `FLAG_KEEP_SCREEN_ON`, обработка back/pause/resume/destroy.
- `android/app/src/main/res/values/strings.xml` — строковые ресурсы (`app_name`).
- `android/app/src/main/res/values/styles.xml` — тема `AppTheme` на базе `Theme.NoTitleBar.Fullscreen`.
- `android/app/src/main/res/drawable/ic_launcher.xml` — векторная иконка приложения (без бинарных ресурсов).
- `android/app/src/main/assets/` — не хранится в репозитории: заполняется в CI копированием `index.html`, `style.css`, `game.js` (нужно добавить `entities.js`).

## Связи

- `index.html` → `style.css` (link), `entities.js` (script, до `game.js`), `game.js` (script).
- `game.js` → `window.SpaceEntities` (`entities.js`): `createStore`, `reset`, `updateFire`, `updateBullets`, `updateParticles`, `updateBonuses`, `spawnBonusChance`, `collideBullets`, `collectBonuses`, `spawnParticles`, `drawBullets`, `drawParticles`, `drawBonuses`, `drawShield`; при отсутствии глобала `game.js` сам вставляет `<script src="entities.js">` и создаёт хранилище после загрузки.
- `game.js` → DOM-элементы `#game`, `#score`, `#overlay`, `#overlay-title`, `#overlay-text`, `#overlay-score`, `#final-score`, `#restart`.
- `.github/workflows/ci.yml` → проверяет `index.html`, `style.css`, `game.js`; публикует их в ветку `gh-pages`; копирует их в `android/app/src/main/assets/` и собирает APK (требуется добавить `entities.js`).
- `android/app/src/main/java/com/spacedodger/MainActivity.java` → `file:///android_asset/index.html` → `style.css`, `entities.js`, `game.js` (ассеты, копируемые CI).
- `android/app/build.gradle` → `android/settings.gradle`, `android/build.gradle` (AGP 8.5.2), `AndroidManifest.xml`, `MainActivity.java`, `res/*`.
