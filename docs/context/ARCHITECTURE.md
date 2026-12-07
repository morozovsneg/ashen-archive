# Повышение ранга 5.4.6 — 07.12.2026

E.promotion(state,id,sourceRank,count,apply) принимает 1–10000 результатов;
quote.max учитывает запас, валюту, ворота Мира и safeInteger. Пакет атомарный.
Единичные цены/XP прежние; формат сейва не меняется.
table.js: promotionContext хранит id/обратный ранг/количества трёх форм.
openPromotions показывает I→II/II→III/III→IV; updatePromotionRow обновляет цену без
пересоздания ввода. После применения остаются окно/прокрутка/фокус, обновляются остатки.
atlasReturn проходит через promotion-panel и восстанавливает страницу/лист Атласа.
Ранговая колонка руки имеет 4 равные строки, высоту стопки и min-height:0;
пустой ранг виден, но лишь объясняет получение карт. Подсказка к рецепту не тратит ресурсы.
Загрузочный контракт 5.4.5 ниже обязателен и не изменён.

---

# Загрузчик 5.4.5 — 02.12.2026

Глобальная блокировка ui/assets.js ограничена первоначальным запуском документа.
bootFinished устанавливается один раз; после него check/IO/resize/переходы/ошибки
никогда не показывают #asset-loader и не добавляют assets-pending.
Удалён scroll→проверка всей сцены. IO активирует близкие изображения без новой шторки.
archive-assets-ready выдаётся только один раз, чтобы фоновые картинки не пересоздавали обучение.
Поздний сбой — #asset-warning с неблокирующим Retry; стартовый сбой сохраняет общий Retry.
Готовность/decode отдельных узлов и web-ресурсы 5.4.4 сохранены, но больше не являются
условием скрытия всего UI после первого показа. Размеры карточек не зависят от загрузки арта.
Прежняя политика глобальной шторки при каждом decode отвергнута пользователем.
Приёмка: audit/2026-12-02-loading-fix/check.cjs — медленные картинки/быстрые жесты,
0 повторных показов шторки в течение непрерывной прокрутки, обе ветки Retry.
package.json и preview-ready используют текущий аудит; баланс/save-формат не менялись.

---
## Предыдущая оптимизация ресурсов (политика шторки заменена выше)

# Оптимизация доставки/UI5.4.4 —02.12.2026

assets/runtime/ —web-деривативы;источники assets/ сохранены дляE4/каталога.
Генератор audit/2026-12-02-performance/optimize-assets.py(Pillow/fontTools/Brotli);
ASSETS.json —размеры/ошибкиRGB/frameRGBA/cmap/hmtx. Новые зависимости только офлайн-инструменту.
ArchiveUI.create принимает необязательные frame/artPrefix;умолчанияE4 прежние.
art-manifest.js сохраняет размеры/камеры,новыеPNGлисты заменены web-копиями.
table.js даёт artURL через data-archive-src;ui/assets.js наблюдает карточки на расстоянии300px.
Шторка ждёт каждый img.decode,дляSVG—nativeload+декодированныйресурс.
WeakMap/WeakSet —готовностьузлов;наблюдения сняты с удалённых элементов. Retryявный.
3Dпанель грузится целиком,первичные границы ротора ещё не подогнаны.
updateProduction отдельно от update;скрытыйстол не пишется каждые100мс,состояниеядраидёт.
close обновляет UI;завершениеworldJob перерисовывает разблокировки. Ротор рисуется при движении/resize.
Сохранения/конфликты/автосейв/миграция/баланс не менялись.
UI-gates package.json и scripts/preview-ready.cjs используют текущий аудит02.12,
исторические отчёты/снимки не перезаписываются.

---
## Предыдущая архитектура сайта/игры

# Основной сайт и игра5.3 — 01.12.2026

Публичный index.html: website.css/website.js, ui/kit.js; три демонстрационных сочетания,
диалог осмотра с3Dповоротом и родной dialog с описанием. Главная короткая, без ленты разделов.
game.html грузит общий UI design/table-lab и next-ядро; data-play=true включает сохранения.
Все внутренние изображения/ссылки UI вычисляются относительно script.src, не document URL.
legacy-game.html — копия предыдущего входа E4 с прежними content/engine/client/storage.
next/legacy.js использует старый валидатор, пишет только в новый namespace/сырой резерв.
Семантика виртуального компаньона сохранена через virtualCatalyst; новая физическая карта при снятии
не выдаётся. История старых маршрутов доступна через сохранённый E4-клиент и сырой JSON резерв.
Постоянные поля нового перехода валидируются NextEngine.load; автоматический импорт только при
отсутствии новой записи. UI-импорт поддерживает оба формата. Детали тестов в STATE/аудите01.12.
Задержанные storage events сравнивают фактическую текущую запись с session.raw.
Сборка scripts/build-preview.cjs включает public/legacy/общие ресурсы; preview-ready проверяет
публичный маршрут во вложенном /patch-preview/. Оба локальных сервера знают новые разрешённые пути.

---
## Историческая архитектура предыдущих этапов

# Актуальный локальный кандидат 5.2 — 30.11.2026

Новая модель: next/content.js → next/engine.js → design/table-lab/table.js.
UI: table.css + release.css + polish.css (общие размеры/дуги/мастерство последних правок).
Без ?play=1 модель в памяти; с ?play=1 next/storage.js сохраняет в отдельном namespace
ashen-archive.next.v1. E4 storage/client/engine не изменены. Прежняя архитектура ниже относится к E4.
Публичный релиз пока закрыт из-за отсутствия проверенной миграции старого формата.
next/storage.js валидирует core через NextEngine.load, whitelist UI, сохраняет время/RNG/cargo/jobs,
до6ч catch-up; primary+backup, конфликт старой вкладки, экспорт/импорт с подтверждением.
Состояние при блокировке не продолжает тратить карты. Открытая модальная панель делает стол inert.
Сборка scripts/build-preview.cjs включает новое ядро/хранилище/30PNGкропов; корневой entry открывает
игровой режим. scripts/preview-ready.cjs проверяет артефакт во вложенном пути и reload сохранения.
Проверки audit/2026-11-30-release/, tests/next/. Детали текущего этапа docs/context/STATE.md.

---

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

## Изолированный макет стола30.11.2026

design/table-lab/index.html + table.css/table.js используют ui/kit.js и существующие assets.
Без content/engine/storage, localStorage/cookies/API. Модель только в памяти, после reload сброс.
serve.py отдаёт только макет/kit/assets, loopback18820; --lan только для явного локального теста.
check.cjs — Edge viewport/touch-регрессии, CHECKS.json — компактный отчёт; evidence/ игнорируется.
Пять вкладок E4 в этом макете не воспроизводятся. README.md перечисляет условные правила/значения.

## Макет table-lab v4 (изолирован)

index.html → catalog.js (25статических типов/рецепты/черновой лор) → table.js (состояние
только в памяти, рендер/жесты/сценарии), table.css + release.css (геометрияv4/адаптивность).
Общая отрисовка ui/kit.js, существующие assets; engine/storage не импортируются.
serve.py ограничивает выдачу макетом/kit/assets. check.cjs — базовые сценарии,
release-check.cjs —18группv4; review-release.cjs — снимки, сам по себе не визуальная приёмка.

## Следующее ядро5.0

next/content.js — единые55типов/рецепты/ранги/помощники/мир. next/engine.js — UMDоперации
с quote/атомарным списанием, seedпроизводством, гарантиейранга, boundedcatch-up, новымформатомсостояния.
Макет загружает next/content→next/engine→catalogadapter→artmanifest→table. Нет новыхPNG/SVGиллюстраций.
Опубликованный engine.js не импортирует next/. Тесты next отдельно от E4; мост к storage ещё не подключён.
