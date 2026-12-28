/* Nova Streak compact interface — presentation only. */
(function(){
  'use strict';
  function levelMapPosition(offset) {
    if(!Number.isInteger(offset)||offset<0||offset>=15)return null;
    const row=Math.floor(offset/3), col=offset%3;
    return {row:row+1,col:(row%2?2-col:col)+1,link:offset===14?'none':col===2?'down':row%2?'left':'right'};
  }
  if(typeof module!=='undefined'&&module.exports){module.exports={levelMapPosition};return;}
  function addText(parent, tag, value) {
    const el = document.createElement(tag); el.textContent = value; parent.append(el); return el;
  }
  function addButton(parent, value) {
    const el = addText(parent, 'button', value); el.type = 'button'; el.className = 'wide'; return el;
  }
  const style=document.createElement('style');
  style.textContent=`
    .nova-store-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
    .nova-product{display:flex;flex-direction:column;gap:6px;min-width:0;padding:9px;border:1px solid #29465b;border-radius:15px;background:linear-gradient(155deg,#122a3c,#0a1524 72%);overflow:hidden}
    .nova-product h3{font-size:16px;margin:0;text-align:left;color:#e7f7ff;line-height:1.23;letter-spacing:0}
    .nova-product p{font-size:12px;color:#b4d6e5;margin:0 0 4px;line-height:1.35;flex:1}
    .nova-product canvas{display:block;width:100%;height:auto;aspect-ratio:16/10;border-radius:9px;background:radial-gradient(ellipse at center,#193750 0%,#0a1421 75%)}
    .nova-product.coins canvas{background:radial-gradient(ellipse at center,#45361b 0%,#101b29 72%)}
    .nova-product.premium canvas{background:radial-gradient(ellipse at center,#392b4e 0%,#101b29 72%)}
    .nova-product .nova-price{width:100%;margin-top:auto;min-height:43px;padding:9px 4px;font-size:14px;letter-spacing:0;border-radius:10px}
    .nova-product .nova-price:active:not(:disabled){transform:scale(.97)}
    .nova-product .nova-price:disabled{opacity:.6}
    .nova-store-note{color:#aac7d7;font-size:12px;line-height:1.45;margin:9px 0}
    .nova-home #homeAvatar{width:100px;height:84px}
    .nova-home .homeBrand{font-size:clamp(27px,8vw,35px);margin:5px 0;letter-spacing:2px}
    .nova-home .homeTag{display:none}
    .nova-home .modeButtons{margin:10px 0}
    .nova-home .modeButtons button{min-height:58px}
    .nova-home .rankCard{padding:8px;margin:8px 0}
    .nova-home .rankCard small{display:none}
    .nova-home .rankCard progress{margin-top:4px}
    .nova-home .nova-home-nav{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:8px 0}
    .nova-home .nova-home-nav button{font-size:12px;letter-spacing:0;min-height:48px;padding:7px 3px;background:#0f2132;border-color:#294b60;color:#c9e7f2;box-shadow:none}
    .nova-map{position:relative;text-align:center}
    .nova-chapters{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:5px;margin:8px 0 12px}
    .nova-chapters button{padding:8px 3px;min-height:40px;font-size:13px;background:#0e2031;color:#b9d6e2;border-color:#2a475c;box-shadow:none;letter-spacing:0}
    .nova-chapters button.current{color:var(--chapter,#70eaff);border-color:var(--chapter,#70eaff)}
    .nova-map-header{margin:5px 0 10px;display:flex;justify-content:space-between;align-items:center;color:#c9dfea;font-size:12px;gap:5px}
    .nova-map-header strong{color:var(--chapter,#70eaff);font-size:14px;text-align:left}
    .nova-map-path{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:repeat(5,68px);gap:6px 0;isolation:isolate;margin:0 4px}
    .nova-map-cell{display:flex;align-items:center;justify-content:center;position:relative}
    .nova-map-cell::after{content:'';position:absolute;z-index:-1;background:#263b50;border-radius:4px}
    .nova-map-cell.link-right::after{height:3px;width:100%;left:50%;top:50%}
    .nova-map-cell.link-left::after{height:3px;width:100%;right:50%;top:50%}
    .nova-map-cell.link-down::after{width:3px;height:calc(100% + 6px);left:50%;top:50%}
    .nova-map-cell.cleared::after{background:var(--chapter,#70eaff)}
    .nova-map-cell button{width:58px;height:58px;border:2px solid #34495c;border-radius:22px;background:#0d1c2b;color:#a4c3d4;box-shadow:none;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:3px;letter-spacing:0;gap:0;position:relative}
    .nova-map-cell button strong{font-size:19px;line-height:1.1}
    .nova-map-cell button small{font-size:10px;letter-spacing:0;color:#a7becc;line-height:1}
    .nova-map-cell button.cleared{border-color:var(--chapter,#70eaff);color:#e5faff}
    .nova-map-cell button.current{border-color:#6deaff;background:#16455b;color:#fff;box-shadow:0 0 15px #70eaff44}
    .nova-map-cell button.boss{border-radius:15px;border-color:#c997ef}
    .nova-map-cell button:disabled{opacity:1;color:#728b9c;background:#101925;border-color:#253646}
    .nova-map-cell button .node-stars{font-size:11px;color:#f9d06b;letter-spacing:0;line-height:1.1}
    .nova-map-detail{border:1px solid #2d495b;border-radius:12px;background:#102131;text-align:left;padding:10px;margin:8px 0}
    .nova-map-detail h3{margin:0 0 3px;font-size:15px;color:#e9faff}
    .nova-map-detail p{margin:3px 0;font-size:12px;color:#b1cbd9}
    .nova-map-detail button{margin-top:8px;padding:9px 4px;font-size:14px;letter-spacing:0;width:100%}
    .nova-map-detail details{font-size:12px;color:#b6d2e0;margin-top:7px}
    .nova-power-switch{display:flex;gap:6px;margin:8px 0}
    .nova-power-switch button{flex:1;background:#0d2031;color:#b6d4e4;box-shadow:none;letter-spacing:0;padding:10px 4px;font-size:14px}
    .nova-power-switch button.current{border-color:#70eaff;color:#70eaff}
    .nova-power-card .nova-power-icon{display:grid;place-items:center;height:70px;font-size:40px;font-weight:bold;line-height:1;color:var(--ink);background:radial-gradient(ellipse,#274760 0%,#0c1a2b 74%);border-radius:9px;text-shadow:0 0 14px var(--ink)}
    .nova-power-card h3{font-size:14px}
    .nova-power-card .nova-price{font-size:13px}
    .nova-power-card .nova-stock{font-size:12px;color:#ffda70;font-weight:bold;margin:2px 0}
    .nova-power-grid{margin-top:10px}
    .nova-result{padding:4px 0;margin:0 auto}
    .nova-result h1{font-size:clamp(25px,7vw,34px);letter-spacing:1.5px;margin:8px 0}
    .nova-result .nova-result-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}
    .nova-result .nova-result-head button{width:auto;min-width:84px;padding:10px 12px;font-size:13px;letter-spacing:0;box-shadow:none;background:#102638;color:#bfefff}
    .nova-result .nova-result-head .wallet{font-size:14px;margin:0;color:#ffd56e}
    .nova-result .resultHero{padding:12px 9px;margin:6px 0 12px}
    .nova-result .nova-result-stats{display:flex;justify-content:space-around;gap:6px;margin-top:9px;color:#c2deeb;font-size:13px}
    .nova-result .nova-result-stats strong{display:block;font-size:18px;color:#e6faff}
    .nova-result .resultActions{gap:7px;margin:7px 0}
    .nova-result .resultActions button{padding:11px 4px;letter-spacing:.04em;font-size:14px}
    .nova-result details{text-align:left;border:1px solid #29495a;border-radius:10px;background:#0b1b29;padding:10px;margin:7px 0;font-size:13px;color:#b5d4e0}
    .nova-result details summary{cursor:pointer;font-weight:700}
    .nova-result details .resultActions button{font-size:12px}
    .nova-result .runProgress,.nova-result .nextRunGoal{margin:8px 0;font-size:12px}
    .nova-result .mini{font-size:12px}
    @media(max-height:700px){.nova-map-path{grid-template-rows:repeat(5,57px)}.nova-map-cell button{height:51px;width:51px}.nova-map-cell.link-down::after{height:calc(100% + 6px)}}

  `;
  document.head.append(style);
  let mapChapter=0, mapSelected=0, powerMode='items';
  function renderLevelMap(panel, initial=false) {
    if(!panel || page!=='levels')return;
    if(initial) {
      mapSelected=Math.min(profile.clearedLevels,levels.length-1);
      mapChapter=Math.floor(mapSelected/15);
      panel.querySelector('.levelList')?.remove();
      for(const el of [...panel.children])if(el.classList.contains('mini'))el.remove();
    }
    panel.querySelector('#nova-level-map')?.remove();
    const map=document.createElement('section');map.id='nova-level-map';map.className='nova-map';
    panel.querySelector('h2')?.after(map);
    const chapter=chapters[mapChapter];map.style.setProperty('--chapter',chapter.color);
    const tabs=document.createElement('div');tabs.className='nova-chapters';map.append(tabs);
    for(let i=0;i<chapters.length;i++){
      const tab=addButton(tabs,'World '+(i+1));tab.className=i===mapChapter?'current':'';
      tab.setAttribute('aria-label','World '+(i+1)+': '+chapters[i].name);
      if(i===mapChapter)tab.setAttribute('aria-current','page');
      tab.addEventListener('click',()=>{
        mapChapter=i;mapSelected=Math.min(i*15+14,Math.max(i*15,profile.clearedLevels));renderLevelMap(panel);
      });
    }
    const header=document.createElement('div');header.className='nova-map-header';map.append(header);
    addText(header,'strong',chapter.name);addText(header,'span',profile.clearedLevels+'/'+levels.length+' · ★ '+campaignStarTotal());
    const path=document.createElement('div');path.className='nova-map-path';map.append(path);
    for(let offset=0;offset<15;offset++){
      const i=mapChapter*15+offset,l=levels[i],pos=levelMapPosition(offset);
      if(!l)continue;
      const cell=document.createElement('div');cell.className='nova-map-cell link-'+pos.link+(i<profile.clearedLevels?' cleared':'');
      cell.style.gridRow=String(pos.row);cell.style.gridColumn=String(pos.col);path.append(cell);
      const node=addButton(cell,'');node.className=(i<profile.clearedLevels?'cleared ':'')+(i===mapSelected?'current ':'')+(l.boss?'boss':'');
      const open=levelUnlocked(i),stars=profile.levelStars[i]||0;
      node.disabled=!open;node.setAttribute('aria-label','Level '+(i+1)+', '+l.name+', '+(open?stars+' of 3 stars':'locked'));
      addText(node,'strong',String(i+1));
      if(l.boss)addText(node,'small','BOSS');
      const mini=addText(node,'span',open?'★'.repeat(stars)+'☆'.repeat(3-stars):'🔒');mini.className='node-stars';
      node.addEventListener('click',()=>{if(open){mapSelected=i;renderLevelMap(panel);}});
    }
    const l=levels[mapSelected],open=levelUnlocked(mapSelected);
    if(!l)return;
    const detail=document.createElement('div');detail.className='nova-map-detail';map.append(detail);
    addText(detail,'h3',(mapSelected+1)+' · '+(l.boss?chapter.boss:l.name));
    addText(detail,'p',open?(mapSelected<profile.clearedLevels?'Best '+numberLabel(profile.levelBest[mapSelected]):'◉ '+l.reward+' first clear'):'Locked · Clear the previous levels');
    const play=addButton(detail,open?(mapSelected<profile.clearedLevels?'REPLAY':'PLAY'):'LOCKED');play.dataset.go='level-'+mapSelected;play.disabled=!open;
    const goals=document.createElement('details');detail.append(goals);
    addText(goals,'summary','Star goals');
    addText(goals,'p','★ Clear the level');addText(goals,'p','★★ '+l.coinGoal+' regular coins');addText(goals,'p','★★★ Coin goal + 400 skill points (score '+(l.baseline+400)+')');
  }
  const powerShort={boost:'Hyperdrive',magnet:'Magnet',shield:'Shield',doubleCoins:'2× Coins',doubleScore:'2× Score'};
  const powerIcons={boost:'➤',magnet:'∩',shield:'⬡',doubleCoins:'2× ◉',doubleScore:'2× ★'};
  function renderPowerGrid(panel,initial=false){
    if(!panel||page!=='powers')return;
    if(initial){for(const el of [...panel.children])if(el.classList.contains('powerCard')||el.classList.contains('mini'))el.remove();}
    panel.querySelector('#nova-power-grid')?.remove();
    const section=document.createElement('section');section.id='nova-power-grid';
    panel.querySelector('.shopTabs')?.after(section);
    const tabs=document.createElement('div');tabs.className='nova-power-switch';section.append(tabs);
    for(const [key,label] of [['items','Buy items'],['upgrades','Upgrade']]){
      const tab=addButton(tabs,label);tab.className=powerMode===key?'current':'';
      tab.setAttribute('aria-pressed',String(powerMode===key));tab.addEventListener('click',()=>{powerMode=key;renderPowerGrid(panel);});
    }
    const grid=document.createElement('div');grid.className='nova-store-grid nova-power-grid';section.append(grid);
    for(const [kind,item] of Object.entries(powerCatalog)){
      if(!Number.isSafeInteger(item.price)||item.price<=0)continue;
      const upgrade=powerMode==='upgrades',spec=upgradeCatalog[kind],tier=profile.upgrades[kind],max=tier===spec.values.length-1,stock=profile.stock[kind];
      const card=document.createElement('article');card.className='nova-product nova-power-card';card.style.setProperty('--ink',item.color);grid.append(card);
      const art=addText(card,'div',powerIcons[kind]);art.className='nova-power-icon';art.setAttribute('aria-hidden','true');
      addText(card,'h3',powerShort[kind]);
      const value=powerValue(kind),unit=spec.unit;
      addText(card,'p',upgrade?(value+' '+unit+(max?'':' → '+spec.values[tier+1]+' '+unit)):(kind==='boost'?value+' points · Endless':kind==='magnet'?'Attract coins · '+value+'s':kind==='shield'?'Invincible · '+value+'s':'Double for '+value+'s'));
      const stockText=addText(card,'span',upgrade?'Level '+tier+'/'+(spec.values.length-1):stock+'/'+MAX_STOCK+' stored');stockText.className='nova-stock';
      const cost=upgrade?spec.costs[tier]:item.price,unavailable=upgrade?max:stock>=MAX_STOCK;
      const button=addButton(card,unavailable?(upgrade?'MAXED':'FULL'):(upgrade?'UPGRADE':'BUY')+' · ◉ '+numberLabel(cost));button.className='nova-price';
      button.dataset.go=upgrade?'upgrade-'+kind+'-'+tier:'power-'+kind;button.disabled=unavailable||profile.coins<cost;
      if(!unavailable&&profile.coins<cost)addText(card,'small','Need ◉ '+numberLabel(cost-profile.coins));
      button.setAttribute('aria-label',unavailable?powerShort[kind]+' '+button.textContent:(upgrade?'Upgrade ':'Buy ')+powerShort[kind]+' for '+cost+' coins');
    }
    const hint=addText(section,'small',powerMode==='upgrades'?'Permanent upgrades · items sold separately':'Stored items are used during a run.');hint.className='nova-store-note';
  }
  function mountCompactResult(){
    if(!['over','complete'].includes(state)||page==='levels')return;
    const panel=overlay.querySelector('.panel'),hero=panel?.querySelector('.resultHero'),retry=panel?.querySelector('#restartButton');
    if(!panel||!hero||!retry||panel.classList.contains('nova-result'))return;
    const complete=state==='complete',l=levelRun?levels[levelRun.index]:null;
    const title=panel.querySelector('h1'),home=panel.querySelector('button[data-go="home"]'),wallet=panel.querySelector('.wallet');
    if(!title||!home||!wallet)return;
    const detailNodes=[...panel.querySelectorAll('.runProgress,.friendGoal,.nextRunGoal')];
    const shareNodes=[...panel.querySelectorAll('[data-go="share-score"],[data-go="share-card"],#shareFeedback,#shareLink')];
    const next=panel.querySelector('[data-go="next-level"]'),map=panel.querySelector('[data-go="levels"]');
    const originalHero=hero.cloneNode(true);originalHero.querySelectorAll('canvas').forEach(el=>el.remove());originalHero.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
    const newBest=!!hero.querySelector('.recordTag');
    const coinIcon=hero.querySelector('#resultCoinIcon');
    panel.replaceChildren();panel.classList.add('nova-result');
    const header=document.createElement('div');header.className='nova-result-head';panel.append(header);
    home.textContent='⌂ Home';header.append(home,wallet);
    title.removeAttribute('style');title.textContent=complete?'LEVEL CLEAR':l?'LEVEL FAILED':'RUN OVER';panel.append(title);
    if(l)addText(panel,'small',(levelRun.index+1)+' · '+l.name);
    hero.replaceChildren();panel.append(hero);
    if(complete){const stars=addText(hero,'div','★'.repeat(levelRun.stars)+'☆'.repeat(3-levelRun.stars));stars.style.color='#ffd66f';stars.style.fontSize='32px';stars.setAttribute('aria-label',levelRun.stars+' of 3 stars');}
    const label=addText(hero,'div','SCORE');label.className='scoreLabel';
    const points=addText(hero,'div',numberLabel(Math.floor(score)));points.className='bigScore';
    if(newBest){const badge=addText(hero,'small','NEW BEST');badge.className='recordTag';}
    const stats=document.createElement('div');stats.className='nova-result-stats';hero.append(stats);
    const first=document.createElement('div');stats.append(first);addText(first,'strong',l?levelRun.cleared+'/'+l.route.length:numberLabel(best));addText(first,'span',l?'Waves':'Best');
    const second=document.createElement('div');stats.append(second);addText(second,'strong','◉ '+numberLabel(runCoins));addText(second,'span','Coins');
    const third=document.createElement('div');stats.append(third);addText(third,'strong','+'+numberLabel(Math.max(0,profile.xp-runStartXP)));addText(third,'span','XP');
    if(coinIcon)coinIcon.remove();
    const actions=document.createElement('div');actions.className='resultActions retryAction';panel.append(actions);
    if(next){next.textContent='NEXT LEVEL';actions.append(next);}
    retry.textContent=complete?'REPLAY':'TRY AGAIN';actions.append(retry);
    if(map){map.textContent='LEVEL MAP';actions.append(map);}
    const details=document.createElement('details');panel.append(details);addText(details,'summary','Run details');
    if(l){originalHero.className='mini';details.append(originalHero);}else addText(details,'p','Best weave ×'+bestWeave);
    for(const el of detailNodes)details.append(el);
    if(shareNodes.length){const share=document.createElement('div');share.className='resultActions';details.append(share);for(const el of shareNodes)share.append(el);}
    overlay.scrollTop=0;
  }
  function mountCompactHome(panel){
    if(state!=='menu'||page||!panel.querySelector('#homeNav')||panel.classList.contains('nova-home'))return;
    panel.classList.add('nova-home');
    const nav=panel.querySelector('#homeNav'),buttons=[...nav.querySelectorAll('button[data-go]')];
    const grid=document.createElement('div');grid.className='nova-home-nav';
    for(const btn of buttons){
      const action=btn.dataset.go;
      if(action==='guide')btn.textContent='How to play';
      if(action==='rewards')btn.textContent=btn.textContent.includes('Ready')?'Daily rewards •':'Daily rewards';
      grid.append(btn);
    }
    nav.querySelectorAll('.nav').forEach(el=>el.remove());
    nav.append(grid);
  }
  function mountGameUI(){
    const panel=overlay.querySelector('.panel');
    if(!panel)return;
    mountCompactHome(panel);
    if(page==='levels'&&panel.querySelector('.levelList'))renderLevelMap(panel,true);
    if(page==='powers'&&panel.querySelector('.powerCard'))renderPowerGrid(panel,true);
    mountCompactResult();
  }
  new MutationObserver(mountGameUI).observe(overlay,{childList:true,subtree:true});
  mountGameUI();
})();
