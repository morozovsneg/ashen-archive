# Запуск аудита

План до тестов:PLAN.md. Итог:REPORT.md / REPORT.html. Машинные данные:results.json/findings.json/coverage.json.

## Установка

Из E:\-ashen-archive:

```powershell
npm.cmd ci --ignore-scripts --no-audit --no-fund
$env:PLAYWRIGHT_BROWSERS_PATH="$PWD/.cache/browsers"
npx.cmd playwright install firefox
```

Нужен установленный Edge,Node≥20 (прогон был на 24) и Python3.13. ФизическийSafari/iPhone не требуется
и не считается проверенным. Firefox установлен локально в.cache,не в папку пользователя.

## Одной командой

```powershell
npm.cmd run audit:run
```

Runner поднимает свой loopback-сервер на свободном порту,исполняет новые проверки и останавливает его.
По умолчанию тестируется frozen snapshot c85d17c. Если snapshot отсутствует,prepare.py восстановит
его через git archive:commit должен быть доступен в истории. Это аудит конкретного среза,не незаметный
перенос expectations на новый код. Snapshot исключён изgit как дубль assets.

**Ожидается exit1,пока известные дефекты не исправлены.** Fail не превращается вpass ради зелёного отчёта.
Сырые результаты обновятся вevidence/,логи — logs/. Для сохранения первоначального прогона скопируй
его артефакты перед rerun. REPORT.md не переписывается самим тестом.

Публичный smoke по желанию:

```powershell
python audit/2026-11-29/scripts/run.py --live
```

Он работает только в отдельном тестовом браузерном профиле. Не запускай его с личным профилем.
На опубликованном сайте ничего не администрирует и не меняет в GitHub.

## Отдельные проверки

npm run audit:engine / audit:progression — без сервера.
Для browser-проверок запусти `python audit/2026-11-29/snapshot/server.py --loopback --no-browser --port 18801`
и используй audit:browser / audit:boundaries /
audit:a11y / audit:performance. Или задай AUDIT_BASE_URL,если порт другой.
Сценарии numeric-boundaries,contract-transaction,compatibility,integration лежат рядом вscripts/.

Актуальные per-script результаты machine JSON не равны числу всех assertions. Старые 222 группы
повторяют сценарии и не являются вероятностью качества. Новые failures сведены вfindings по причинам.

## Артефакты

- evidence/baseline*.json — исходный код/старые регрессии.
- evidence/snapshot.json — hash каждого файла и commit текущего frozen-среза.
- evidence/engine-extended.json — инварианты/импорт/экономика,2400pair-rank quotes.
- evidence/browser-extended.json и browser-boundaries.json — вкладки,фон,импорт,UI.
- evidence/contract-transaction.json — показанаЗемля,списанаВода.
- evidence/performance.json — cold-load,10sframes,DOM/heap,layout,25 иллюстраций.
- evidence/progression.json — честная game-time симуляция,не время живого игрока.
- evidence/accessibility.json — axe5 экранов;compatibility.json — Firefox/шрифты/import.
- evidence/live.json — публичныйHTTPS,перезапуск,hashes;integration.json — route/server.
- *.png — скриншоты воспроизведения (локальные,исключены изgit).

Первые таймауты из-за смены index→game помечены superseded-entry и не считаются дефектами игры.
Таймаут первогоlive-прогона был гонкой готовностиdefer-скриптов;исправлен в самом тесте.
Новые игровые механики и исправления в рамках аудита не внедрялись.

Исторический baseline сохранён отдельно; baseline.py при повторе пишет baseline-rerun-suites.json и не затирает исходный лог доказательства.
