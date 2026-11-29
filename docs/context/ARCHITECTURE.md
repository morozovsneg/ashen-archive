# Архитектура Atlas E3

index.html + website.css/js — лендинг, не пишет игровой прогресс.
game.html подключает content.js → engine.js → storage.js → app.js, styles.css → layout.css.
engine.js UMD — правила/валидатор/миграция/часы производства/мир; state в game.data, без DOM.
content.js — лор и маршруты. app.js — DOM/drag/modal/audio, wall-clock catch-up Date.now,
отдельное animation dt performance.now; save до pagehide/visibilityhidden и после операций.
Generation fence отменяет старую анимацию после импорта/удалённого обновления.
storage.js — revision/epoch/writer, очередь с Web Locks где доступны; синхронный pagehide,
защита queued snapshot от перезаписи более позднего, storage-event adoption, backup/damaged UI.
В браузерах без Web Locks остаются синхронная проверка ревизии и storage events; это не backend.
layout.css — отдельный адаптивный слой E3. styles.css содержит старые overrides, техдолг остаётся.
server.py — GET allowlist и статические файлы, _health/_connection; --loopback не рекламирует LAN.
assets/ — прежние27.76MB, npm зависимости только dev. Картинки/рамки/названия — разные слои.

Сохранение localStorage ash-archive.main.e1 формат7; prefs ash-archive.preferences.v4.
Backup key +.backup, повреждённые +.damaged.<timestamp>. Импорт≤2MB, validate перед заменой.
Ни GH, ни Pages не хранят игроков. Cross-device через JSON. Настоящий live trade потребует backend.

Gate E3: npm test; npm run test:browser; Firefox layout через FIREFOX=1 и cache browser path.
Исторический audit/2026-11-29/scripts работает против frozen snapshot с ожидаемыми failures.
Новые регрессии в tests/regression/; результаты releases/atlas-e3/. Не путать baseline с текущим.
