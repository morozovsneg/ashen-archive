(function(){
 'use strict';
 const paths={
 star:'m12 2 2.8 7.2L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8Z',
 table:'M4 18h16M6 18l1-7 5-8 5 8 1 7M7 11h10M9 22v-4m6 4v-4',
 sources:'M5 4h14v16H5zM8 8h8m-8 4h5m-5 4h8',
 book:'M12 5v15M3 4c4-1 7 0 9 2 2-2 5-3 9-2v14c-4-1-7 0-9 2-2-2-5-3-9-2Z',
 world:'m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2Zm6-2v16m6-14v16',
 orders:'M6 4h12v17H6zM9 4V2h6v2m-6 5h6m-6 4h6m-6 4h3',
 settings:'m9 3 1-1h4l1 3 3 1 3-1 1 4-2 2v3l2 2-2 4-3-1-3 1-1 2h-4l-1-3-3-1-3 1-1-4 2-2v-3L2 8l2-3 3 1Zm0 9a3 3 0 1 0 6 0 3 3 0 0 0-6 0',
 gold:'m12 3 9 9-9 9-9-9Zm0 5 4 4-4 4-4-4Z',
 check:'m5 12 4 4L19 6',close:'m6 6 12 12M18 6 6 18',search:'M17 17l4 4M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
 clock:'M12 6v6l4 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
 moon:'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11',
 fire:'M13 2c2 6-4 7-2 11 3-1 4-3 4-5 5 5 6 13-3 14C3 22 1 14 6 9c0 3 1 4 2 4C6 7 12 6 13 2Z',
 leaf:'M20 3C9 2 3 6 4 13c1 7 12 7 14 0 1-4 0-7 2-10ZM3 22 15 9',
 wind:'M3 8h12c6 0 6-6 2-6-2 0-3 1-3 2M3 12h17m-17 4h9c6 0 6 6 2 6-2 0-3-1-3-2',
 drop:'M12 2S4 11 4 16a8 8 0 0 0 16 0c0-5-8-14-8-14Z',
 lock:'M5 10h14v11H5Zm3 0V6a4 4 0 0 1 8 0v4m-4 5v3',
 shield:'m12 2 8 3v7c0 5-8 10-8 10S4 17 4 12V5Zm-4 9 3 3 5-5',
 info:'M12 11v6m0-10h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
 rotate:'M4 9A9 9 0 1 1 3 15M4 3v6h6',
 companion:'M12 3 9 9l-7 1 3 8 7-3 7 3 3-8-7-1Zm0 7v4',
 upgrade:'m5 10 7-7 7 7M12 3v18M5 21h14',
 sound:'m3 9 5 0 5-5v16l-5-5H3Zm14-1c3 2 3 6 0 8m3-11c5 4 5 10 0 14',
 eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm7 0a3 3 0 1 0 6 0 3 3 0 0 0-6 0',
 bridge:'M2 18h20M4 18V6m16 12V6M4 9c6 7 10 7 16 0M8 13v5m4-3v3m4-5v5',
 tower:'M7 22V7h10v15M5 7V2h4v3h6V2h4v5M10 22v-5h4v5m-4-12h4',
 upload:'M12 17V3m-5 5 5-5 5 5M3 16v5h18v-5',download:'M12 3v14m-5-5 5 5 5-5M3 16v5h18v-5',
 flask:'M9 2h6m-5 0v7L4 19c-1 2 0 3 2 3h12c2 0 3-1 2-3L14 9V2M7 16h10',
 arrow:'m9 5 7 7-7 7',plus:'M12 4v16M4 12h16',minus:'M4 12h16'
 };
 const icon=(id,cls='')=>`<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[id]||paths.star}"/></svg>`;

 window.ArchiveUI={create({assets='assets/',cards,frame='frames/neutral.png',artPrefix='art/'}){const AS=assets,N=Object.fromEntries(Object.entries(cards).map(([id,c])=>[id,typeof c==='string'?c:c.name])),R=['I','II','III','IV'];let serial=0;
 const btn=(label,action,kind='',extra='')=>`<button class="btn ${kind}" data-action="${action}" ${extra}>${label}</button>`;
 const card=(id,q=0,attrs='')=>{const uid='arc-'+(++serial);return `<button class="card rank-${q}" ${attrs} aria-label="${N[id]}, ранг ${R[q]}"><span class="art"><img src="${AS}${artPrefix}${id}.webp" alt="" draggable="false"></span><img class="frame" src="${AS}${frame}" alt="" draggable="false"><svg class="engraving" viewBox="0 0 1000 1820" aria-hidden="true"><defs><path id="${uid}" d="M105 1535 Q500 1392 895 1535"/></defs><text style="font-size:${N[id].length>12?68:N[id].length>8?82:96}px"><textPath href="#${uid}" startOffset="50%" text-anchor="middle">${N[id].toUpperCase()}</textPath></text></svg><span class="rank-mark">${R[q]}</span><span class="shine"></span></button>`};

 const resource=(id,n,owned,q=0)=>`<span class="resource"><img src="${AS}${artPrefix}${id}.webp" alt=""><span><strong>${N[id]} ${R[q]}</strong><b class="${owned>=n?'good':'bad'}">${owned} / ${n}</b></span></span>`;
 const rankFilter=(value,action='filter-rank')=>`<div class="rank-filter" aria-label="Ранг карты">${R.map((r,q)=>`<button class="${value===q?'active':''}" data-action="${action}" data-q="${q}" aria-pressed="${value===q}">${r}</button>`).join('')}</div>`;
 return {icon,card,btn,resource,rankFilter,AS};
 }};
})();
