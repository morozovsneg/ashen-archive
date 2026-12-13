(() => {
  'use strict';
  const cards = [
    ['Дракон','IV','Пожиратель клятв','«Я сжёг все твои клятвы, кроме одной. Отчего ты забыл её?»'],
    ['Феникс','III','Последнее светило','«Сколько раз мне ещё сгорать, алхимик, пока ты вспомнишь цвет её глаз?»'],
    ['Левиафан','III','Хозяин отлива','«Когда я отступлю, сосчитай дома».'],
    ['Голем','II','Камень','Привратник ждал у ворот и тогда, когда от стен остались только ступени.'],
    ['Дриада','III','Багровый оттиск','«Я держала её за руку, пока та не пустила корни».',true],
    ['Сильф','IV','Ветер','Ветер хранит ноту, на которой оборвалась последняя песня.'],
    ['Лава','I','Огонь и Земля','Остуди Лаву Водой. На дне чаши ты найдёшь Камень.'],
    ['Огонь','I','Стихия','Расплавь Землю, чтобы получить Лаву. Нагрей Воду, чтобы получить Пар.'],
    ['Земля','I','Стихия','Смешай с Водой, чтобы слепить Глину. С Воздухом поднимется Пыль.']
  ];
  const premise = document.querySelector('#premise');
  const introduction = premise.textContent;
  const chapters = [
    [introduction, [1,0,2]],
    ['Огонь и Земля дадут Лаву. За Завесой она ранит стража. В Мире поможет восстановить мост.', [7,6,8]],
    ['Собери 55 карт в Атласе. В багровом оттиске каждой спрятано чужое воспоминание.', [3,4,5]]
  ];
  const fan = document.querySelector('#fan');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const menu = document.querySelector('nav');
  const buttons = Array.from(menu.querySelectorAll('button'));
  const slots = ['left','center','right'];
  let chapter = 0;
  let active;
  function show(index) {
    chapter = index;
    const [text, order] = chapters[index];
    premise.textContent = text;
    buttons.forEach((b,i) => b.setAttribute('aria-pressed',String(i===index)));
    fan.replaceChildren();
    for (const [slot,id] of order.entries()) {
      const [name,rank,title,description,blood] = cards[id];
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'card';
      card.dataset.slot = slots[slot];
      card.style.setProperty('--x', (id % 5 * 25)+'%');
      card.style.setProperty('--y', id < 5 ? '0%' : '100%');
      card.dataset.rank = rank;
      if(blood) card.dataset.blood = '';
      card.innerHTML = '<span class="inner"><span class="face" aria-hidden="true"><span class="art"></span><span class="frame"></span>'+
        '<svg class="plate" viewBox="0 0 1000 1820"><defs><path id="name'+id+'" d="M105 1535 Q500 1392 895 1535"/></defs>'+
        '<text><textPath href="#name'+id+'" startOffset="50%" text-anchor="middle">'+name.toUpperCase()+'</textPath></text></svg>'+
        '<span class="rank">'+rank+'</span><span class="change-face"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9Q5 4 12 4T21 9M3 9V4M3 9H8M21 15Q19 20 12 20T3 15M21 15V20M21 15H16"/></svg></span></span>'+
        '<span class="reverse" aria-hidden="true"><svg aria-hidden="true"><use href="#filigree"/></svg><strong>'+name+'</strong><b>'+title+'</b><span>'+description+'</span><svg aria-hidden="true"><use href="#filigree"/></svg></span></span>';
      const label = () => {
        const flipped = card.classList.contains('flipped');
        card.setAttribute('aria-pressed',String(flipped));
        const faceLabel = 'Ранг '+rank+'. '+(blood ? title+'. ' : '')+'Перевернуть карту';
        card.setAttribute('aria-label', name + '. '+(flipped ? title+'. '+description+' Показать лицевую сторону' : faceLabel));
        card.title = flipped ? 'Вернуть карту' : 'Перевернуть карту «'+name+'»';
      };
      card.addEventListener('click', () => {
        rustle('flip');
        if (card !== active) {
          const previous = active;
          previous.classList.remove('flipped');
          previous.dispatchEvent(new Event('restore'));
          previous.dataset.slot = card.dataset.slot;
          active = card;
          card.dataset.slot = 'center';
        }
        card.classList.toggle('flipped');
        label();
      });
      card.addEventListener('restore',label);
      label();
      if(slot===1) active=card;
      fan.append(card);
    }
    if (!menu.hidden && !reduced.matches && fan.animate) {
      fan.animate([{opacity:0,transform:'translateY(12px) scale(.96)'},{opacity:1,transform:'none'}],{duration:420,easing:'ease-out'});
    }
  }
  show(0);
  buttons.forEach((b,i) => b.addEventListener('click',()=>{
    if (i === chapter) return;
    rustle('page');
    show(i);
  }));
  menu.addEventListener('keydown',event=>{
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const current = buttons.indexOf(event.target);
    if(current < 0) return;
    const next = {
      ArrowLeft:(current + buttons.length - 1) % buttons.length,
      ArrowRight:(current + 1) % buttons.length,
      Home:0, End:buttons.length - 1
    }[event.key];
    if (!Number.isInteger(next)) return;
    event.preventDefault();
    buttons[next].focus();
    buttons[next].click();
  });
  fan.addEventListener('keydown',event=>{
    if(event.key === 'Escape' && active.classList.contains('flipped')){
      active.click();
      active.focus();
    }
  });
  menu.hidden = false;

  if (!reduced.matches) {
    const sparks = document.querySelector('#embers');
    for(let i=0;i<18;i++){
      const spark = document.createElement('i');
      spark.style.cssText='left:'+(7+Math.random()*86)+'%;animation-delay:-'+Math.random()*9+'s;animation-duration:'+(5+Math.random()*5)+'s';
      sparks.append(spark);
    }
  }
  // A read-only summary. Validation and restoration belong to the game.
  const key = 'ashen-archive.next.v1';
  function showJourney(){
    const play = document.querySelector('.play');
    const journey = document.querySelector('.journey');
    const save = document.querySelector('.save');
    let stats, phase, unavailable = false;
    try {
      const raw = localStorage.getItem(key);
      unavailable = raw !== null;
      if (raw && raw.length <= 2000000) {
        const profile = JSON.parse(raw);
        const state = profile?.core?.data;
        const cleared = state?.veil?.cleared ?? 0;
        if (profile?.format === 'ashen-local/1' && profile.core?.format === 'ashen-next/1' &&
          Array.isArray(state?.seen) && state.seen.length >= 4 && state.seen.length <= 55 &&
          Number.isSafeInteger(cleared) && cleared >= 0) {
          const places = Array.isArray(state.worldDone) ? state.worldDone.length : 0;
          phase = state.veil?.run?.phase;
          stats = {known:state.seen.length,fallen:Math.min(9,cleared),restored:Math.min(12,places)};
        }
      }
    } catch { unavailable = true; }
    // Returning players see where they left off, even when the game was closed mid-turn.
    let line = introduction;
    if (phase === 'battle') line = 'Лампа ещё горит. По ту сторону Завесы страж ждёт твоего хода.';
    else if (phase === 'camp') line = 'У костра осталась твоя добыча. Вернись за ней, чтобы сохранить победу.';
    else if (phase === 'lost') line = 'Лампа погасла. Выбери другие карты и начни новый поход за Завесу.';
    else if (stats?.fallen === 9 && stats.restored === 12 && stats.known === 55) {
      line = 'Девять стражей молчат. На столе лежит последняя карта. У неё нет имени.';
    }
    chapters[0][0] = line;
    if (chapter === 0 && premise.textContent !== line) premise.textContent = line;
    play.classList.toggle('continue',!!stats);
    play.querySelector('strong').textContent = stats ? 'Продолжить' : 'Играть';
    play.querySelector('small').textContent = stats ? 'Сохранено здесь' : 'С подсказками';
    journey.hidden = !stats;
    save.hidden = !!stats;
    if (!stats) {
      save.querySelector('span').textContent = unavailable ?
        'Не удалось прочитать сохранение' : 'Прогресс хранится в этом браузере';
      return;
    }
    for (const [id,value] of Object.entries(stats)){
      const bar = document.getElementById(id);
      bar.value = value;
      bar.nextElementSibling.textContent = value+' / '+bar.max;
      bar.parentNode.title = bar.getAttribute('aria-label')+' · '+value+' из '+bar.max;
    }
  }
  window.addEventListener('pageshow',showJourney);
  window.addEventListener('storage',e=>{if(!e.key||e.key===key)showJourney()});

  const music = document.querySelector('#music');
  const musicLabel = document.querySelector('#music-label');
  const audio = new Audio();
  audio.preload = 'none';
  audio.volume = .14;
  audio.loop = true;
  // The card sound engine, like the soundtrack, is loaded only on request.
  let effects;
  function rustle(kind) {
    if (!audio.paused && !audio.error) window.ArchiveAudio?.play(0, .35, kind);
  }
  function soundUI(failed = false) {
    const playing = !audio.paused && !failed;
    music.toggleAttribute('data-error',failed);
    music.setAttribute('aria-pressed',String(playing));
    music.setAttribute('aria-label',failed ? 'Музыка недоступна. Повторить' : 'Музыка и звуки карт');
    musicLabel.textContent = failed ? 'Повторить' : 'Музыка';
    music.title = failed ? 'Не удалось включить музыку. Попробовать снова' :
      (playing ? 'Выключить' : 'Включить') + ' музыку и звуки карт';
    if (!playing) window.ArchiveAudio?.stop();
  }
  audio.addEventListener('playing',()=>{
    soundUI();
    if(effects || window.ArchiveAudio) return;
    effects = document.createElement('script');
    effects.src = 'ui/audio.js?build=5.9.0';
    effects.onerror = () => {effects = null;};
    document.head.append(effects);
  });
  audio.addEventListener('pause',()=>soundUI(!!audio.error));
  audio.addEventListener('error',()=>soundUI(true));
  music.addEventListener('click',async () => {
    if(!audio.paused && !audio.error){audio.pause();return;}
    if(!audio.src) audio.src = 'assets/audio/forest.mp3';
    else if(audio.error) audio.load();
    try{await audio.play();}
    catch(error){if(error.name !== 'AbortError') soundUI(true);}
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)audio.pause()});
  soundUI();
  music.hidden=false;
})();
