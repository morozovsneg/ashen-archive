# Метрики — определения до прогона

## Технические показатели (измерим сейчас)
- test_pass_rate=passed/(passed+failed); skipped/blocked отдельно, не считаются pass.
- save_roundtrip_integrity: совпадение инвентаря/истории/рангов/таймеров после save→load.
- save_conflict: сценарии потери последнего изменения при двух вкладках.
- economy_conservation: отрицательный баланс/дублирование/прибыльные NPC round-trip.
- progression: достижимые типы/места, игровое время, действия craft/collect/sell/swap/promote.
- loading: resource_count, transfer_bytes, duration_ms, app_ready_ms; cache/сеть/машина фиксируются.
- runtime: frame_interval p50/p95/max, long_tasks>50 ms, JS heap (Chromium only), DOM nodes.
- accessibility: подтверждённые нарушения фокуса/имён/клавиатуры/движения, а не выдуманный score.
- assets: missing/incorrect paths, общий объём картинок/звука/шрифтов.

## Продуктовые события (СПЕЦИФИКАЦИЯ, не скрытая отправка данных)
Схема: event, schema_version, game_build, session_id(random), elapsed_ms, payload.
Не сохранять IP/имя/полный inventory/содержимое импортируемого файла в аналитику.
- session_start {returning, offline_seconds}
- discovery {card_id,rank,source}, craft_attempt {recipe_known,success,batch,error_code}
- source_set {card_id,rank}, source_collect {counts_by_rank,stored_seconds}
- card_promoted {card_id,from_rank,to_rank,copies_spent,gold_spent}
- level_up {from,to,unlock_ids}
- atlas_open {section}, story_start/ready/claim {site,route,first}
- companion_use {card_id,rank}, trade {kind,from,to,rank,amount}
- save_result {kind,success,error_code}, onboarding_step {step_id,completed}

## KPI для будущих живых сессий (сейчас НЕ измерены)
- onboarding completion: first_craft→first_collect→atlas→first_restoration_claim.
- time_to_first_discovery / first_rankII / first_world_reward (медиана,p90).
- доля новой карты, использованной в производстве/рецепте/истории/навыке за 2 сессии.
- доля времени на осмысленный выбор vs ожидание; учитывать offline separately.
- return-to-ready-job, D1/D7 (когорта, минимальный размер и окно наблюдения обязательны).
- stuck: отсутствие нового meaningful action10min активной игры, с известной причиной.
- goal_comprehension: ручной тест — игрок объясняет текущую цель/цену/награду без автора.
Нельзя вывести удержание/интерес из симуляции или одного автора. Телеметрию не публикуем в этом аудите.


## Измеренный baseline 29.11.2026

Сырые числа: evidence/performance.json, progression.json, numeric-boundaries.json.
Первый локальный вход:15 ресурсов,около 7.01 MB до жеста;полныйassets27.76 MB.
10s кадры idle/atlas/drag:показатели в REPORT;не переносить их на физический телефон.
30 раз открыть/закрыть атлас:нет ростаDOM/listeners,не является гарантией отсутствия утечек.
Ошибки воспроизводимых сценариев:stale-tab loss,background-time loss,bad-import reset,
wrong-order charge,softlock,layout clipping. Это не измеренный процент ошибок реальных пользователей.
Прогрессия по известным рецептам:глава 1683s,все 25 типов 2136s;безdebug,безпробуждений/примененийнавыков.
307 крафтов+первый,610API/wait-событий — не минимальное и не обязательное число нажатий.
ДанныеD1/D7,конверсии и интереса отсутствуют:поле baseline=null,а не 0.

Предлагаемые бюджеты следующей версии (ещё не критерии этого прогона):
- Ноль потерь данных и неправильных списаний в обязательных regression cases.
- Все основные действия кликабельны в заявленной матрице width×height×scale.
- Первый интерактивный экран≤2 MB transfer при согласованном профиле сети/кэша.
- Области основных касаний целевым дизайном≥44 px по высоте.
Согласовать профиль сети/устройства до следующего измерения;не подгонять пороги под результат.
