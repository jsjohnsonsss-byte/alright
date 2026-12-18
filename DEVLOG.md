# DEVLOG

Технический журнал. Формат записи:
- YYYY-MM-DD | что изменено | deps: зависимости | status: ok/fail | bugs: список
- 2026-12-19 | инициализация памяти проекта | deps: — | status: ok | bugs: —
- 2026-12-19 | добавлен CI/CD workflow .github/workflows/ci.yml (валидация статики + деплой на GitHub Pages) | deps: actions/checkout@v4, actions/setup-node@v4, actions/configure-pages@v5, actions/upload-pages-artifact@v3, actions/deploy-pages@v4 | status: ok | bugs: —
- 2026-12-19 | fix CI: configure-pages с enablement: true (Pages не был включён → 404), checkout@v5 и setup-node@v5 для Node 24 | deps: actions/checkout@v5, actions/setup-node@v5, actions/configure-pages@v5, actions/upload-pages-artifact@v3, actions/deploy-pages@v4 | status: ok | bugs: —
