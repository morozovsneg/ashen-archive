(() => {
  'use strict';
  const cards = [
    ['Дракон','IV','Пожиратель клятв','Чешуя гасит удар. Меняй школу вслед за слабостью стража.'],
    ['Феникс','III','Последнее светило','Добьёшь его Пламенем или Ветром — он восстанет из пепла.'],
    ['Левиафан','III','Хозяин отлива','Сыграй две карты одной школы подряд, и страж усилит ответ.'],
    ['Голем','II','Камень','Защитит лампу от трёх единиц урона при ответе стража.'],
    ['Дриада','III','Влага','Перед ответным ударом стража карта вернёт лампе два огонька.'],
    ['Сильф','IV','Ветер','Удар следующей карты станет на три единицы сильнее.'],
    ['Лава','I','Огонь и Земля','Добавь Воду, и раскалённая порода застынет камнем.'],
    ['Огонь','I','Стихия','Земля превратит Огонь в Лаву. Вода укротит его и обратится в Пар.'],
    ['Земля','I','Стихия','Соедини с Водой, чтобы слепить Глину. А с Воздухом поднимется Пыль.']
  ];
  const premise = document.querySelector('#premise');
  const chapters = [
    [premise.textContent, [1,0,2]],
    ['Огонь и Земля рождают Лаву. Сыграй её в бою или остуди Водой, чтобы получить Камень.', [7,6,8]],
    ['Собери 55 образов дома. За две победы в походе сделай карту багровой. На первом ходу она сильнее и не сгорает.', [3,4,5]]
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
      const [name,rank,title,description] = cards[id];
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'card';
      card.dataset.slot = slots[slot];
      card.style.setProperty('--x', (id % 5 * 25)+'%');
      card.style.setProperty('--y', id < 5 ? '0%' : '100%');
      card.dataset.rank = rank;
      card.innerHTML = '<span class="inner"><span class="face" aria-hidden="true"><span class="art"></span><span class="frame"></span>'+
        '<svg class="plate" viewBox="0 0 1000 1820"><defs><path id="name'+id+'" d="M105 1535 Q500 1392 895 1535"/></defs>'+
        '<text><textPath href="#name'+id+'" startOffset="50%" text-anchor="middle">'+name.toUpperCase()+'</textPath></text></svg>'+
        '<span class="rank">'+rank+'</span><span class="change-face"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9Q5 4 12 4T21 9M3 9V4M3 9H8M21 15Q19 20 12 20T3 15M21 15V20M21 15H16"/></svg></span></span>'+
        '<span class="reverse"><svg><use href="#star"/></svg><strong>'+name+'</strong><b>'+title+'</b><span>'+description+'</span><svg><use href="#star"/></svg></span></span>';
      const label = () => {
        const flipped = card.classList.contains('flipped');
        card.setAttribute('aria-label', name + '. '+(flipped ? title+'. '+description+' Показать лицевую сторону' : 'Ранг '+rank+'. Перевернуть карту'));
        card.title = flipped ? 'Вернуть карту' : 'Перевернуть карту «'+name+'»';
      };
      card.addEventListener('click', () => {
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
  buttons.forEach((b,i) => b.addEventListener('click',()=>{ if (i!==chapter) show(i); }));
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
    let stats;
    try {
      const raw = localStorage.getItem(key);
      if (raw && raw.length < 2000000) {
        const profile = JSON.parse(raw);
        const state = profile?.core?.data;
        const cleared = state?.veil?.cleared ?? 0;
        if (profile?.format === 'ashen-local/1' && profile.core?.format === 'ashen-next/1' &&
          Array.isArray(state?.seen) && state.seen.length >= 4 && state.seen.length <= 55 &&
          Number.isSafeInteger(cleared) && cleared >= 0) {
          stats = {known:state.seen.length,fallen:Math.min(9,cleared)};
        }
      }
    } catch { /* A blocked browser store must not prevent starting a game. */ }
    play.classList.toggle('continue',!!stats);
    play.querySelector('span').textContent = stats ? 'Продолжить' : 'Играть';
    journey.hidden = !stats;
    save.hidden = !!stats;
    if (!stats) return;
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
  const audio = new Audio();
  audio.preload = 'none';
  audio.volume = .35;
  audio.loop = true;
  function soundUI() {
    music.setAttribute('aria-pressed',String(!audio.paused));
    music.title = audio.paused ? 'Включить музыку' : 'Выключить музыку';
  }
  audio.addEventListener('play',soundUI);
  audio.addEventListener('pause',soundUI);
  music.addEventListener('click',async () => {
    if(!audio.paused){audio.pause();return;}
    if(!audio.src) audio.src = 'assets/audio/forest.mp3';
    try{await audio.play();}
    catch{soundUI();document.querySelector('#music-label').textContent='Повторить';}
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)audio.pause()});
  music.hidden=false;
})();
