# Текущий контекст — читать первым

29.11.2026. Atlas E4 «Кабинет хранителя» реализован по утверждённому макету.
Пользователь: «реализуй этот интерфейс и пуль на gh». Публикация — releases/atlas-e4/VALIDATION.md.
Рабочий корень E:\-ashen-archive. Прежний HEAD перед релизом a2379c2; frozen-аудит не изменять.

Рабочий клиент client.js/client.css, компоненты ui/kit.js, тема ui/theme.css.
Макет design/atlas-next/ отдельный, без Game и сохранений; в игру его фикстуры не загружаются.
Пять разделов: Стол/Источники/Атлас/Мир/Дела. Настройки отдельно.
Сохранены крафт2/3,пакеты/ранги,источники/выход/склады,пробуждение,спутник,коллекция/мастерство,
4места/9историй,заказы/продажа/опыты,настройки/аудио/данные/тестировщик,drag и объёмный просмотр.

engine.js E3 не менялся. ash-archive.main.e1 формат7, чтение4/5/6/7, legacy2 через fromLegacy.
Старые запасы/открытия/банк не удаляются. Prefs ash-archive.preferences.v4 сохранены.
storage.js дополнен безопасной передачей ошибок за пределами Web Locks callback для Firefox.
Сохраняются revision/epoch/очередь/pagehide и подхват времени перед save; UI backup/restore работает.
Нет аккаунтов/backend/облака. Между устройствами экспорт/импорт. Публикуется та же game.html.

QA: npm test (66 сценариев включая симуляцию); npm run test:browser (28 игровых+17 матрица Edge),
Firefox28. Результаты releases/atlas-e4/evidence/, итог VALIDATION.md/json. Макет115 отдельно.
Локальный запуск: python server.py --loopback --no-browser --port 18810.
FIREFOX=1 и PLAYWRIGHT_BROWSERS_PATH=<project>/.cache/browsers для browser-e4.cjs.
Старые app.js/styles.css/layout.css не загружаются; E2/E3 DOM-тесты исторические, не gate E4.
Не трогать чужие незакоммиченные tests/results. Физический телефон/Safari/удержание не измерены.

Архитектура docs/context/ARCHITECTURE.md. Дизайн docs/UX_DECISIONS.md и design/atlas-next/BRIEF.md.
Правила docs/MECHANICS.md. Исторические результаты audit/2026-11-29/ и releases/atlas-e3/.
Не загружать логи/скриншоты в контекст целиком. Не объявлять автотесты доказательством интереса.

Публикация: игровой99d4dc1, Pages built;8файлов совпали, публичный live smoke зелёный.
Проверены5разделов/мобильныйкрафт/перезаход/legacy6543+1557безпотерь. Следующее — пользовательский фидбэк.
