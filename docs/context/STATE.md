# Текущий контекст — читать первым

29.11.2026. Рабочий корень E:\-ashen-archive. Реализован Atlas E3 после аудита c85d17c.
План/решения: releases/atlas-e3/PLAN.md. Результаты: releases/atlas-e3/VALIDATION.md.
Исторический audit/2026-11-29/ не менять: он воспроизводит прежние ошибки на frozen-срезе.

Изменено: revisioned storage.js, wall-clock catch-up перед save, строгий импорт, UI резервных копий,
защита заказа period+offerId, восстановимость фермы, пакетное повышение без смены исходного ранга.
Новый layout.css: отдельный компактный стол по ширине≤1100 или высоте≤759, нижние вкладки,
постоянный сбор, спутник в Атласе, компактная кнопка навыка. Старые стили ещё требуют чистки.

Экономика E3: NPC barter отключён; продажи/заказы остаются. Конечный склад, более медленный I,
источник выдаёт одну копию выбранного ранга ≤ своему. Поздние рецепты требуют II/III/IV.
Старые запасы/открытия/банк НЕ удаляются. Пробуждение любыми рангами с сохранением одной копии.
Полные правила: docs/MECHANICS.md. Не добавлять новые системы до ручного теста этого баланса.

Сохранение прежнее ash-archive.main.e1, формат7, импорт4/5/6/7, legacy2 через fromLegacy.
Никаких аккаунтов/облака/сервера игроков. Между устройствами JSON экспорт/импорт.

Запуск: python server.py --loopback --no-browser --port18810; npm test;
npm run test:browser (GAME_URL полный адрес game.html для layout; AUDIT_BASE_URL для stability/boundaries).
Firefox: PLAYWRIGHT_BROWSERS_PATH=<project>/.cache/browsers FIREFOX=1 node tests/regression/browser-layout.cjs.
Старые E2 сценарии оставлены как история, npm run test:legacy-e2 не является gate E3.
Физический телефон/Safari и удержание не измерены. Симуляция проверяет достижимость, не удовольствие.

Публикация: игровой код2cb2ff7, GitHub Pages built; game/engine/storage/app/layout/content совпали с локальными файлами.
Live smoke:390×844 первый крафт/перезаход,1353×729 миграция6→7 с сохранением6543 FireI; JS errors0.
Доказательства releases/atlas-e3/evidence/live.json и published.json; tests/regression/live.cjs.
