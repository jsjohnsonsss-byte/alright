# DEVLOG

Технический журнал. Формат записи:
- YYYY-MM-DD | что изменено | deps: зависимости | status: ok/fail | bugs: список
- 2026-12-19 | инициализация памяти проекта | deps: — | status: ok | bugs: —
- 2026-12-19 | добавлен CI/CD workflow .github/workflows/ci.yml (валидация статики + деплой на GitHub Pages) | deps: actions/checkout@v4, actions/setup-node@v4, actions/configure-pages@v5, actions/upload-pages-artifact@v3, actions/deploy-pages@v4 | status: ok | bugs: —
- 2026-12-19 | fix CI: configure-pages с enablement: true (Pages не был включён → 404), checkout@v5 и setup-node@v5 для Node 24 | deps: actions/checkout@v5, actions/setup-node@v5, actions/configure-pages@v5, actions/upload-pages-artifact@v3, actions/deploy-pages@v4 | status: ok | bugs: —
- 2026-12-19 | fix CI: убран GitHub Pages API (configure-pages/upload-pages-artifact/deploy-pages) — Pages не включён и у GITHUB_TOKEN нет прав на его создание; deploy публикует dist/ в ветку gh-pages через git push, permissions → contents: write | deps: actions/checkout@v5, actions/setup-node@v5 | status: ok | bugs: —
- 2026-12-19 | добавлена сборка Android APK: проект android/ (WebView-обёртка MainActivity, манифест, ресурсы, Gradle-скрипты) и job apk в ci.yml (JDK 17, Android SDK, Gradle 8.7, assembleDebug, артефакт space-dodger-debug-apk) | deps: actions/setup-java@v4, android-actions/setup-android@v3, gradle/actions/setup-gradle@v4, actions/upload-artifact@v4, AGP 8.5.2, Gradle 8.7 | status: ok | bugs: —
- 2026-12-19 | fix CI: job apk — шаг Setup Android SDK переведён с android-actions/setup-android@v3 (Node 20 → падение на Node 24) на ручную настройку предустановленного SDK (/usr/local/lib/android/sdk, sdkmanager в GITHUB_PATH, лицензии, ANDROID_HOME/ANDROID_SDK_ROOT); actions/setup-java@v4 → @v5 | deps: actions/checkout@v5, actions/setup-java@v5, gradle/actions/setup-gradle@v4, actions/upload-artifact@v4, AGP 8.5.2, Gradle 8.7 | status: ok | bugs: —
