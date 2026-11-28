# QA

Engine: node test-engine.cjs; node tests/test-main.cjs — адаптированы к E2; 71+27 проверок.
Новые E2 инварианты: авто-коллекция, idempotent migration/refund, rank quote, atomic fail,
one-time story intro, no repeat rewards, level celebration.
Browser: Playwright установлен work/current/browser-tools/node_modules, Edge channel msedge.
NODE_PATH указывает этот каталог; GAME_URL — локальный тестовый server.py.
Проверить320/390/768/1024/1366/1920/3840, отсутствие горизонтального overflow,
сенсорное листание, повышение из атласа, обмен/продажа/опыты, выбор двух дорожек,
лор -> запуск -> готово -> награда, reload/import. Просмотреть реальные screenshot.
Тесты с реальными сетевыми/browsers процессами требуют escalated shell в этой среде.
Windows сборка PyInstaller через work/build-deps. Проверить /_health, новый контент, ZIP CRC.
Не заявлять физический iPhone/Safari тест. Browser emulator — не реальное устройство.

Актуальные UI: browser-atlas.cjs (17), browser-atlas-flow.cjs (32), browser-responsive.cjs (15), browser-new-features.cjs (21), browser-workspace.cjs (11). Итог194, детали в VALIDATION.json.
