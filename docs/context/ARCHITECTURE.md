# Архитектура Atlas E4

index.html + website.css/js — прежний лендинг, не пишет прогресс. game.html — рабочая игра.
Defer-порядок: content.js → engine.js → storage.js → ui/kit.js → client.js.
Стили: ui/theme.css (общая утверждённая тема) → client.css (живые состояния/3D/drag/настройки).

engine.js UMD — прежние правила E3, Game.data формат7, все операции проверяются движком.
storage.js — ревизия/писатель/epoch, защита queued snapshot от pagehide, Web Locks, события вкладок,
backup. Ошибки внутри Web Locks передаются результатом и отклоняются за пределами callback:
это предотвращает необработанные error events Firefox при запрете хранилища.
ui/kit.js — чистые иконки/слоёная карточка/кнопки/цены/ранги; не содержит фикстур или игровых данных.
client.js — единственный живой UI state, renderer, делегированные события, реальный Game,
wall-clock catch-up перед save, отдельный animation dt, bounded rotation, source/contract timers.
Сохранения после операций, каждые10секунд, на visibilityhidden/pagehide. Generation fence для крафта.
client.css — материал сторон/9слоёв толщины/фон рубашки, pointer ghost, реальные notification states.
Настройки прежние ash-archive.preferences.v4; звуки/музыка прежние assets/audio, без нового backend.

Макет design/atlas-next/index.html+screen.html+ui.js независим от Game/сохранений и использует ту же тему.
В рабочую игру не загружаются макетные цифры, обработчики и фикстуры. BRIEF.md — правила дизайна.

server.py — статический allowlist, assets и два публичных UI-файла; .git/encoded traversal запрещены.
Клиент поддерживает heartbeat локального launcher. --loopback не рекламирует неработающие LAN URL.
Публичный Pages не хранит игроков. Между устройствами экспорт/импорт JSON≤2МБ.

Основные тесты: npm test; python server.py --loopback --no-browser --port 18810, npm run test:browser.
Firefox: PLAYWRIGHT_BROWSERS_PATH=<project>/.cache/browsers FIREFOX=1 node tests/regression/browser-e4.cjs.
E4 сценарии: browser-e4.cjs и browser-e4-layout.cjs. Результаты releases/atlas-e4/.
Исторические app.js/styles.css/layout.css не загружаются; E2/E3 DOM-тесты не gate этой версии.
