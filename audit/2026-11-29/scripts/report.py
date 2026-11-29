from pathlib import Path
import json,html,collections
p=Path('audit/2026-11-29');read=lambda n:json.loads((p/n).read_text(encoding='utf-8-sig'));r=read('results.json');f=read('findings.json');perf=read('evidence/performance.json');progress=read('evidence/progression.json');numeric=read('evidence/numeric-boundaries.json')
report='''# Аудит реализации «Пепельного архива»

Дата:29.11.2026. Рабочая папка:E:\\-ashen-archive.

## Вердикт

Игровое ядро и основной путь работоспособны, но перед следующими механиками нужен релиз стабильности.
Найдено **12 воспроизводимых ошибок, 3 позиции технического долга и 1 риск загрузки**.
Приоритеты: **6 P1, 6 P2, 4 P3**. P0 по проверенному срезу не подтверждён.
Это не утверждение, что найдены все возможные ошибки.

Ключевые риски — потеря прогресса между вкладками/при фоне/при некорректном импорте,
возможность полностью остановить ферму, перекрытие основной кнопки и списание другой карты по устаревшему заказу.

## Что именно проверялось

Первоначально:d050ada93cbe907283e0c38d2ce7b8be8eaeb345. Во время аудита в рабочую папку
попала новая главная из параллельной работы:игра переехала в game.html. Изменения сохранены,
затем зафиксирован отдельный immutable-срез **c85d17c3925e927d2f1270061ad66f172cc9a883**.
Точные SHA256 — [snapshot.json](evidence/snapshot.json). Игровые JS/CSS совпадают между срезами;
точка входа/сервер/лендинг различаются. Hashes игрового кода на публичном сайте совпали со snapshot.

Предварительный [PLAN.md](PLAN.md) записан ДО тестов. Уточнение для лендинга добавлено до его проверок.
Игровые исходники и сайт этим аудитом **не изменены**, деплой не выполнялся. Проверено по hashes.
Изменены только тестовые зависимости/команды, контекст, восстановлены промпты и генератор звуков.

Среда:Windows,Node24.22.1,Python3.13.2,Playwright1.65.1,Edge148.0.3967.70,Firefox159.0.
Автоматический accessibility scan:axe-core через @axe-core/playwright; это не сертификация WCAG.
Профили и сохранения синтетические; реальные данные пользователя не использовались.

## Результаты, а не только зелёные старые тесты

| Набор | Успешно | Неуспешно | Примечание |
|---|---:|---:|---|
| Прежний engine regression |98|0|Логика одинакова в обоих срезах|
| Прежние browser regression |124|0|До переноса игры в game.html; это не гарантия корректности нового входа|
| Новый лендинг и переход в игру |8|0|Адаптив320–3840,демо,лор,первый крафт,reload|
| Расширенные инварианты движка |11|7|Ошибки импортируемой схемы,softlock,описание редких копий|
| Новые UI/save-сценарии |5|6|Вкладки,заказы,keyboard,импорт|
| Ранний ранг и фон |0|2|Оба дефекта воспроизведены|
| Подтверждение заказа на смене периода |0|1|ПоказанаЗемля, списанаВода|
| Числовые границы/HTML-ID |26|0|NaN/Infinity/ноль/отрицательные/дробные значения,атомарный отказ|
| Firefox и настройки |11|0|7Firefox checks,шрифты/motion/ошибки импорта|
| Публичный Pages |6|0|Крафт,перезапуск браузера,assets,нетлокальныхAPI,нетJSexception|

Дополнительно:стресс-layout **6из12 некликабельных конфигураций**; axe находит один тип
проблемы в2из5экранов; все25иллюстраций декодировались. 2400 NPC pair/rank quotes не показали
прибыльного round-trip. Отдельные группы пересекаются:их нельзя складывать в «вероятность качества».

Матрица предварительного плана: **35 pass / 19 fail / 12 partial**, всего66пунктов.
Одна причина может нарушать несколько пунктов. Partial честно включает недоступные устройства,
длинный suspend,полныйmixer-аудит и другие ограничения;см.[coverage.json](coverage.json).

## Список недостатков

| ID | Приоритет | Категория | Недостаток |
|---|---|---|---|
'''
for x in f:report+=f"|[{x['id']}](#{x['id'].lower()})|{x['priority']}|{x['kind']}|{x['title']}|\n"
report+='\n## Воспроизведение и рекомендации\n'
for x in f:
 report+=f"\n### {x['id']}\n\n**{x['priority']} · {x['title']}** ({x['kind']}).\n\n{x['impact']}\n\n"
 report+='\n'.join(f"{i+1}. {step}" for i,step in enumerate(x['steps']))+'\n\n'
 report+=f"Ожидание:{x['expected']}\n\nФакт:{x['actual']}\n\n"
 report+='Доказательства:'+ ', '.join(f'[{n}](evidence/{n})' for n in x['evidence'])+'.\n\n'
 if x['sources']:report+='Код:'+ ', '.join(f"`{z['file']}:{z['line']}`" for z in x['sources'])+' в frozen snapshot.\n\n'
 report+='Рекомендация:'+x['recommendation']+'\n'
report+='''
## Измеренные метрики

### Загрузка и выполнение

'''
loadbytes=sum(x['bytes'] for x in perf['load']['resources']);loadms=perf['load']['navigation'][0]['duration']
report+=f"- Холодный **локальный** game.html:15resource-запросов,{loadbytes/1e6:.2f}MB transfer,load={loadms:.1f}ms. Это не mobile TTI/LCP.\n"
report+='- Assets в поставке:27.76MB;из них рисунки15.13MB,аудио4.03MB,шрифты3.64MB.\n'
report+='- Главные стартовые файлы:table.png2.38MB,neutral.png1.77MB,CormorantGaramond1.20MB,CormorantSC0.76MB.\n'
report+='\n|10секундная сцена|Кадровые интервалы p50/p95|Максимум|Long tasks>50ms|\n|---|---:|---:|---:|\n'
for x in perf['sessions']:report+=f"|{x['name']}|{x['p50']:.1f}/{x['p95']:.1f}ms|{x['max']:.1f}ms|{len(x['longTasks'])}|\n"
before=perf['openClose30']['before'];after=perf['openClose30']['after']
report+=f"\nПосле30открытий/закрытийатласа с GC:DOM nodes {before['Nodes']}→{after['Nodes']},listeners {before['JSEventListeners']}→{after['JSEventListeners']},JS heap {before['JSHeapUsedSize']/1e6:.2f}→{after['JSHeapUsedSize']/1e6:.2f}MB.\n"
report+='Линейного ростаDOM/слушателей не обнаружено;30циклов не доказывают отсутствие всех утечек.\n'
report+='Headless на этом ПК не измеряет реальный бюджет GPU/батареи телефона. Оснований переписывать движок ради FPS по этому прогону нет.\n'
report+='\nНеканоническиеaliases изF03 — отдельный риск входа:файлоколо72KB с5000aliases принимается;100вычисленийlevel занимают '
report+=f"{numeric['acceptedAliasBenchmark'][-1]['level100CallsMs']:.1f}ms против{numeric['acceptedAliasBenchmark'][0]['level100CallsMs']:.1f}ms у fixture с100каноническимирангами. Ограничение2MB само по себе не защищает.\n"
report+='''
### Прогрессия и игровые выводы

Симуляция использовала только публичные методы Game:без debug/выдачи денег/изменения state.
Стратегия знает рецепты заранее, использует одиночный крафт, не оптимизирована под минимальные клики.
Это **не время живого игрока**, не оптимальный путь и не прогноз удержания. Ожидания моделируются
advance;анимации,чтение,поиск рецептов и выбор ингредиентов не включены.

'''
for e in progress['milestones']:
 if e['action']=='story-claim':report+=f"- {e['site']}:получение в{e['time']:.0f}сек игрового времени.\n"
report+=f"- Все25типов:в{progress['gameSeconds']/60:.1f}мин игрового времени,уровень{progress['level']},{progress['gold']}золота.\n"
report+=f"- В логе{progress['totalActions']} API/wait-событий,в том числе{progress['counts']['craft']+progress['counts']['first-craft']}операцийкрафта,{progress['counts']['collect']}сборов,{progress['counts']['source_set']}сменисточника. Это не число обязательных UI-кликов.\n"
report+='''
- Ноль пробуждений новых источников и ноль применений навыка;один спутник выбран лишь для сада.

**R01 — слабая необходимость новых производственных механик.** Пассивные свойства открытий
работают,но завершить главу/получитьвсех существ можно почти на базовых производителях.
Это объясняет ощущение «новаякарта мало что даёт»,но не доказывает скуку или неэффективность
альтернативной стратегии. Нужен живой сравнительный тест.

**R02 — конечная глава.** Альтернативные оттиски не дают повторного золота/XP по принятому дизайну.
Желание собрать их не проверено на игроках. Не превращать отсутствие бесконечного endgame
в ложную техническую ошибку;нужно отдельное продуктовое решение.

**R03 — будущий обмен игроками.** Клиентский JSON легко менять,его нельзя считать доверенной
экономикой. Нынешний NPC-режим это допускает;перед реальным рынком потребуются серверные
транзакции,идентичность,идемпотентность и восстановление. Сейчас такого сервера нет.

Словарь событий,формулы и ограничения — [METRICS.md](METRICS.md).
D1/D7,воронка,времяпониманияцели и интерес **не измерены**. Телеметрия пользователям не добавлялась.

## Что уже хорошо

- Основные рецепты/ранги/скидки,прямое повышение,8спутников и мир имеют рабочие инварианты.
- Нормальное сохранение переживает перезапуск браузера на реальном HTTPS-сайте.
- НеправильныйJSON,oversize и заблокированное хранилище дают сообщения,не скрытый успех.
- Нет найденного прибыльногоNPC round-trip на2400пар/рангов.
- Нет найденного FPS/DOM bottleneck в коротких контролируемых desktop-сценах.
- Лендинг адаптируется,его демо не трогает игру;Firefox smoke прошёл.
- Публичная версия не обращается к локальным launcher API.

## Ограничения и непроверенное

Реальные Android/iPhone/Safari,другие ОС/минимальныйNode,слабыеGPU,долгиесессии,
многочасовойреальныйOSsuspend,психоакустическое качество звуков,юридическаяэкспертиза
ресурсов и реальные пользовательские KPI в этот отчёт не входят.
Автовыход лаунчера поidle и конфликт порта прочитаны в коде,но не прогнаны отдельными процессами.
Нативный EXE отсутствует в текущем Git-репозитории и заново не собирался.
Axe не заменяет полный ручной аудит доступности. Сравнение72KBalias — синтетический вход.

## Следующая версия

[Рекомендуемая последовательность](NEXT_VERSION.md):сначала сохранения/время/восстановимость,
затем layout/единые unlock-условия/заказы/keyboard,затем оптимизация веса и один игровой эксперимент.
Новые механики не должны маскировать потери прогресса. Исправления этим аудитом не внедрялись.

## Как повторить

См.[README.md](README.md). Новые tests сохраняют **ненулевой код завершения при известных дефектах**.
Зелёный npm test не заменяет audit:run. Результаты машинно:[results.json](results.json),
[findings.json](findings.json),[coverage.json](coverage.json). Сырые логи и screenshots — logs/ и evidence/.
'''
(p/'REPORT.md').write_text(report,encoding='utf-8')
# Compact local visual report, no network or external dependencies.
css='''body{font:16px/1.6 system-ui;color:#e7e6df;background:#151b18;max-width:1200px;margin:auto;padding:30px}h1,h2{color:#d3c18c}a{color:#bdd7b5}button{padding:8px 15px;background:#29362d;border:1px solid #768d75;color:#fff;border-radius:6px;cursor:pointer}.stats{display:flex;gap:15px;flex-wrap:wrap}.stats div{padding:15px 25px;background:#233128;border-radius:10px}.stats b{display:block;font-size:30px}details{background:#202a23;border:1px solid #465749;border-radius:8px;padding:15px;margin:12px 0}summary{cursor:pointer}small{color:#acb8aa}.tag{font:bold 13px monospace;padding:4px 7px;border-radius:4px;background:#773d36}.P2{background:#735f31}.P3{background:#385c59}code{color:#d8d0ac}nav{display:flex;gap:8px;flex-wrap:wrap;margin:25px 0}section{margin:30px 0}img{max-width:100%}table{border-collapse:collapse;width:100%}td,th{padding:8px;border-bottom:1px solid #52644e;text-align:left}@media(max-width:600px){body{padding:15px}}'''
page=f'<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Аудит Пепельного архива</title><style>{css}</style><h1>Аудит реализации</h1><p>29ноября2026 · E:\\-ashen-archive · Edge+Firefox · immutable c85d17c</p><div class="stats"><div><b>12</b>ошибок</div><div><b>6</b>P1</div><div><b>7.01MB</b>старт local</div><div><b>25/25</b>рисунков загружаются</div></div><p>Сначала надёжность прогресса,затем новые механики. Три позиции техдолга и риск загрузки учтены отдельно от12ошибок.</p><p><a href="REPORT.md">Полный отчёт</a> · <a href="PLAN.md">Предварительный план</a> · <a href="METRICS.md">Метрики</a> · <a href="NEXT_VERSION.md">Следующая версия</a></p><nav aria-label="Фильтр приоритетов">'+''.join(f'<button onclick="filterRows(\'{k}\')">{k}</button>' for k in ['Все','P1','P2','P3'])+'</nav>'
for x in f:
 page+=f'<details data-priority="{x["priority"]}" '+('open' if x['priority']=='P1' else '')+'><summary><span class="tag '+x['priority']+'">'+x['priority']+'</span> '+x['id']+' · '+html.escape(x['title'])+'</summary><p>'+html.escape(x['impact'])+'</p><ol>'+''.join('<li>'+html.escape(z)+'</li>' for z in x['steps'])+'</ol><p><b>Факт:</b> '+html.escape(x['actual'])+'</p><p><b>Решение:</b> '+html.escape(x['recommendation'])+'</p><p>'+ ' · '.join('<a href="evidence/'+html.escape(n)+'">'+html.escape(n)+'</a>' for n in x['evidence'])+'</p></details>'
page+='''<section><h2>Что не следует из тестов</h2><p>Нет измеренныхD1/D7 и доказательства интереса. Не тестировались физические телефоны/Safari. 30циклов не доказывают отсутствия всех утечек. Game-time симуляция не время живого игрока.</p></section><script>function filterRows(k){document.querySelectorAll('[data-priority]').forEach(e=>e.hidden=k!=='Все'&&e.dataset.priority!==k)}</script></html>'''
(p/'REPORT.html').write_text(page,encoding='utf-8')
print('REPORT.md and REPORT.html generated')
