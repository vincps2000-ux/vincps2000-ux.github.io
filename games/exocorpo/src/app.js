import {
  CORPS, BRANCHES, TECH, TECH_BY_ID, SLOT_BRANCH, REQUIREMENTS, DEFAULT_LOADOUT, ENEMIES,
  TOGGLE_NOTES, EXTRA_SLOTS, MAX_THREAT, CAPSTONE_KEYS, slotBranch, generateContracts, readiness, composeGear,
} from './data.js';
import {
  freshState, validateState, researchTech, settleContract, recordEnemyDefeat, SAVE_KEY,
} from './state.js';
import { Engine, renderBattle, generateMap, drawMapOverview, drawEnemyMarker, screenToWorld, podAllowed } from './engine.js';
import { icon, gearIcon, enemyIcon } from './icons.js';
import { researchLayout, prerequisiteClosure } from './research.js';
import { AudioDirector } from './audio.js';

const app=document.querySelector('#app');
const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const money=value=>value.toLocaleString('en-US');
const modeText={passive:'Permanent passive',toggle:'Wearable module',option:'Equipment option'};
let state,saveError='',tab='contracts',selected=null,branch='weapons',focusedTech='pistol',search='';
let game=null,frame=0,lastFrame=0,hudTime=0,modalPaused=null;
let stage='loadout',prepTool=null,prepHover=null,prepTransform=null,prepEngine=null;
const prepPlans=new Map(),mapCache=new Map();
const keys=new Set(),pressed=new Set();
const pointer={sx:0,sy:0,fire:false};
const treeScroll=new Map();
try{
  const saved=localStorage.getItem(SAVE_KEY);
  state=saved?validateState(JSON.parse(saved)):freshState();
}catch(error){
  console.error('ExoCorpo save could not load:',error);
  state=freshState();
  saveError='Your save could not be loaded and has not been overwritten. Export a backup in Settings before resetting.';
}
const audio=new AudioDirector(error=>{
  state.settings.sound=false;state.settings.music=false;
  toast('Audio unavailable: '+error.message);
});
function toast(text) {
  const el=document.querySelector('#toast');el.textContent=text;el.classList.add('show');
  clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),4500);
}
function save() {
  if(saveError){toast(saveError);return false;}
  try{localStorage.setItem(SAVE_KEY,JSON.stringify(state));return true;}
  catch(error){
    console.error('ExoCorpo save failed:',error);
    saveError='Progress could not be saved. Export a backup in Settings; browser storage is unavailable or full.';
    toast(saveError);return false;
  }
}
function fx(kind){try{audio.fx(kind);}catch(error){audio.fail(error);}}
function currentContract(){return state.contracts[selected];}
function buildOptions(){return {unlocked:state.unlocked};}
function header() {
  return `<header class="topbar"><div class="brand">ExoCorpo</div><div class="topstats"><div class="stat"><small>Credits</small><strong class="acid">₡ ${money(state.credits)}</strong></div><div class="stat"><small>Research</small><strong>${state.research} RP</strong></div><button class="small outline danger" data-action="reset" ${game?'disabled':''}>Reset progress</button><button class="settings-button" data-action="settings" aria-label="Settings">${gearIcon()}<span>Settings</span></button></div></header>`;
}
function nav() {
  return `<nav class="nav" aria-label="Main navigation">${[['contracts','Contracts'],['research','Research'],['enemies','Enemies'],['history','Service record'],['manual','Field manual']].map(([id,label])=>`<button data-action="tab" data-tab="${id}" class="${tab===id?'active':''}" ${tab===id?'aria-current="page"':''}>${label}</button>`).join('')}</nav>`;
}
function footer(){return game?'<footer class="footer"><span>WASD + mouse · E interact · R melee</span><span>T underbarrel · G grenade · Esc pause</span></footer>':'';}
function render(top=false) {
  if(game){renderGame();return;}
  const viewport=document.querySelector('.tree-viewport');
  if(viewport)treeScroll.set(viewport.dataset.branch,{x:viewport.scrollLeft,y:viewport.scrollTop});
  app.innerHTML=`<div class="shell">${header()}${nav()}<main class="main">${saveError?`<div class="warning">${escape(saveError)}</div>`:''}${tab==='contracts'?selected!==null?stage==='prep'?prepView():loadoutView():boardView():tab==='research'?researchView():tab==='enemies'?enemiesView():tab==='history'?historyView():manualView()}</main>${footer()}</div>`;
  const next=document.querySelector('.tree-viewport'),scroll=treeScroll.get(branch);
  if(next&&scroll){next.scrollLeft=scroll.x;next.scrollTop=scroll.y;}
  if(document.querySelector('#prep-map'))setupPrepCanvas();
  if(top)window.scrollTo(0,0);
}
function sectorMap(contract) {
  const key=`${contract.seed}:${contract.difficulty||1}`;
  if(!mapCache.has(key)){if(mapCache.size>12)mapCache.clear();mapCache.set(key,generateMap(contract.seed,contract.difficulty||1));}
  return mapCache.get(key);
}
function preview(contract) {
  const map=sectorMap(contract),rounds=new Set();
  const walls=map.walls.map(w=>{
    if(w.round){if(rounds.has(w.round))return '';rounds.add(w.round);return `<circle cx="${w.round.x}" cy="${w.round.y}" r="${w.round.r}" fill="#354346" stroke="#63726c" stroke-width="5"/>`;}
    return `<rect x="${w.x}" y="${w.y}" width="${w.w}" height="${w.h}" fill="#354346" stroke="#63726c" stroke-width="5"/>`;
  }).join('');
  return `<svg viewBox="0 0 ${map.w} ${map.h}" preserveAspectRatio="xMidYMid slice" aria-label="Sector layout"><rect width="${map.w}" height="${map.h}" fill="#182023"/>${walls}<circle cx="${map.exit.x}" cy="${map.exit.y}" r="48" fill="none" stroke="#d4bb80" stroke-width="11"/>${map.objectives.map(p=>`<rect x="${p.x-16}" y="${p.y-16}" width="32" height="32" fill="#91bbb5"/>`).join('')}</svg>`;
}
function boardView() {
  return `<div class="page-heading"><div><h1>Contracts</h1><p>Choose a job, review its requirements, then prepare your equipment.</p></div><button class="outline" data-action="refresh">Refresh jobs</button></div><div class="dashboard"><section><div class="contracts">${state.contracts.map((c,i)=>`<article class="contract" tabindex="0" role="button" aria-label="Prepare ${escape(c.name)}" data-action="contract" data-index="${i}"><div class="map-preview">${preview(c)}</div><div class="contract-body"><div class="corp-line">${CORPS[c.corp].name}</div><h3>${c.name}</h3><p class="description">${c.desc}</p>${c.requires.length?`<div class="contract-requirement">Requires ${c.requires.map(id=>REQUIREMENTS[id][0].toLowerCase()).join(', ')}</div>`:''}<div class="contract-meta"><strong>₡ ${money(c.reward)}</strong><span>${c.research} RP</span><span>Prepare</span></div></div><div class="contract-conditions"><span>${c.district} · ${c.time.toLowerCase()}</span><span class="${c.difficulty>5?'danger':''}">Threat ${c.difficulty}/${MAX_THREAT}</span></div></article>`).join('')}<p class="field-note">A capture target must survive. A data vault needs an intrusion deck. Above threat 5, elite units join the roster and every hostile hits harder.</p></section><aside class="standing"><h3>Corporate standing</h3><p>${state.history.length?`${state.history.filter(h=>h.success).length} completed contracts.`:'No completed contracts yet.'}</p>${CORPS.map((c,i)=>`<div class="rep-row"><span>${c.name}</span><span>${state.rep[i]}</span></div><div class="meter"><span style="width:${Math.min(100,state.rep[i])}%"></span></div>`).join('')}<p class="field-note">Research skills and implants stay active. Equipment is configured separately for each job.</p><button class="outline" data-action="tab" data-tab="research">Open research</button></aside></div>`;
}
function equipmentSection(slot,label,description) {
  const extra=EXTRA_SLOTS[slot],branchId=slotBranch(slot),base=extra?extra[0]:slot;
  const choices=TECH.filter(t=>t.branch===branchId&&t.mode==='option'&&state.unlocked.includes(t.id)&&(!extra||t.id!==state.loadout[base]));
  const empty=slot==='chassis'?'vest':null;
  const blank=extra?['emptySlot','Leave empty','Nothing mounted in the second slot.']:{underbarrel:['emptySlot','Empty mount','Keep the weapon unmodified.'],chassis:['emptySlot','No powered frame','Normal mobility. Wearable armor is configured below.'],melee:['emptySlot','Bare hands','Non-lethal grapples from CQC training. Strong against unarmored humans only.']}[slot];
  let html='';
  if(blank)html=`<button class="equipment-choice ${state.loadout[slot]===empty?'selected':''}" data-action="equip" data-slot="${slot}" data-id="${empty||''}" aria-pressed="${state.loadout[slot]===empty}">${icon(blank[0])}<span><strong>${blank[1]}</strong><small>${blank[2]}</small>${state.loadout[slot]===empty?'<span class="choice-state">Equipped</span>':''}</span></button>`;
  html+=choices.map(t=>{
    const equipped=state.loadout[slot]===t.id;
    return `<button class="equipment-choice ${equipped?'selected':''}" data-action="equip" data-slot="${slot}" data-id="${t.id}" aria-pressed="${equipped}">${icon(t.id)}<span><strong>${t.name}</strong><small>${escape(t.effect)}</small><span class="choice-state">${equipped?'Equipped':'Equip'}</span></span></button>`;
  }).join('');
  if(!html)html='<p class="field-note">Nothing researched for this slot yet.</p>';
  return `<section class="kit-section ${extra?'capstone-slot':''}"><h3>${label}</h3>${description?`<p>${description}</p>`:''}<div class="equipment-options">${html}</div></section>`;
}
function extraSection(slot,label,description){return state.unlocked.includes(EXTRA_SLOTS[slot][1])?equipmentSection(slot,label,description):'';}
function grenadeBelt(gear) {
  const mule=gear.training.packmule?2:0;
  return {[state.loadout.grenade]:4+mule};
}
function loadoutView() {
  const c=currentContract(),options=buildOptions(),gear=composeGear(state.loadout,options),r=readiness(c,state.loadout,options);
  const speed=Math.round(180*(gear.chassis.speed||1));
  const timeChoice=gear.support.alwaysTime||gear.support.surveillance&&c.chooseTime;
  const modules=TECH.filter(t=>t.mode==='toggle'&&state.unlocked.includes(t.id));
  const passives=TECH.filter(t=>t.mode==='passive'&&state.unlocked.includes(t.id));
  const belt=grenadeBelt(gear);
  return `<div class="page-heading"><div><h1>Prepare: ${c.name}</h1><p>${CORPS[c.corp].name} · ${c.district}</p></div><button class="outline" data-action="back">Back to contracts</button></div><div class="loadout-layout"><div class="loadout-workbench">
    ${equipmentSection('weapon','Primary weapon','')}
    ${equipmentSection('ammo','Ammunition','Your primary weapon can use any licensed projectile pattern.')}
    ${equipmentSection('underbarrel','Underbarrel attachment','A second function on T, independent of your primary ammunition.')}
    ${equipmentSection('melee','Melee weapon','Swing on R. Blades and hammers kill; batons and bare hands take prisoners.')}
    ${equipmentSection('chassis','Powered frame','Frames can be combined with wearable modules.')}
    ${extraSection('chassis2','Outer frame','Worn over the powered frame and takes every hit. When its armor breaks it detonates and falls away, leaving the inner frame with fresh armor.')}
    ${modules.length?`<section class="kit-section"><h3>Wearable modules</h3><p>Enable only what the job needs. Armor has a movement cost; sensors and suppressors do not use your device slot.</p><div class="modules">${modules.map(t=>`<div class="module-row">${icon(t.id)}<div class="module-description"><strong>${t.name}</strong><small>${TOGGLE_NOTES[t.id]}</small></div><input type="checkbox" data-toggle="${t.id}" aria-label="Enable ${t.name}" ${state.loadout.toggles[t.id]?'checked':''}></div>`).join('')}</div></section>`:''}
    ${equipmentSection('gadget','Active device','Q activates it. Passive modules work alongside this device.')}
    ${equipmentSection('grenade','Issued grenade pack','One pack of four is issued with every contract.')}
    ${equipmentSection('support','Support asset','Learned surveillance services remain active alongside this asset.')}
    <section class="kit-section"><h3>Learned skills & implants</h3><p>Permanent and always active. Gold-rimmed capstones are signature abilities; the key they use is shown on each.</p><div class="passives">${passives.map(t=>`<div class="passive-item ${t.capstone?'capstone':''}" title="${escape(t.effect)}">${icon(t.id)}<span>${t.name}${CAPSTONE_KEYS[t.id]?` <kbd>${CAPSTONE_KEYS[t.id]}</kbd>`:''}<small>${escape(t.effect)}</small></span></div>`).join('')}</div></section>
  </div><aside class="brief"><h2>Mission brief</h2><p>${c.desc}</p><dl><dt>Conditions</dt><dd>${c.time.toLowerCase()}</dd><dt>Threat</dt><dd class="${c.difficulty>5?'danger':''}">${c.difficulty}/${MAX_THREAT}</dd><dt>Payout</dt><dd>₡ ${money(c.reward)}</dd><dt>Research reward</dt><dd>${c.research} RP</dd></dl><h4>Required capabilities</h4>${c.requires.length?c.requires.map(id=>`<div class="requirement ${r.caps[id]?'':'fail'}"><b>${r.caps[id]?'✓':'×'}</b><span>${REQUIREMENTS[id][0].toLowerCase()}</span></div>`).join(''):'<p>Any approach is permitted.</p>'}${r.missing.includes('heavy')?'<div class="requirement fail"><b>×</b><span>Heavy weapon needs a powered exoframe.</span></div>':''}${r.warnings.map(w=>`<div class="warning">${escape(w)}</div>`).join('')}<h4>Expected opposition</h4><p>${c.enemies.map(e=>ENEMIES[e]?.elite?`<b class="danger">${ENEMIES[e].name}</b>`:ENEMIES[e]?.name||e).join(', ')}${c.armored?', heavy plating':''}</p><div class="build-stats"><div><small>Armor</small><strong>${(gear.chassis.armor||0)+(gear.shell?`+${gear.shell.armor||0}`:'')}</strong></div>${(gear.shell||gear.chassis).frontShield?`<div><small>Frontal shield</small><strong>${(gear.shell||gear.chassis).frontShield}</strong></div>`:''}<div><small>Movement</small><strong>${speed}</strong></div><div><small>Grenades</small><strong>${Object.values(belt).reduce((a,b)=>a+b,0)}</strong></div></div><div class="belt-summary">${Object.entries(belt).map(([id,count])=>`<span class="belt-item" title="${TECH_BY_ID[id].name}">${icon(id)}${count}</span>`).join('')}</div>${timeChoice?'<p class="field-note">Surveillance access: choose the operation time during preparation.</p>':''}<button class="primary deploy" data-action="prepare">Plan insertion</button><p>${r.missing.length?'Missing capabilities remain unavailable in the field.':'Next: review the sector map and place support assets.'}</p><p><kbd>T</kbd> underbarrel · <kbd>X</kbd> switch grenade${Object.entries(CAPSTONE_KEYS).filter(([id,key])=>key&&state.unlocked.includes(id)).map(([id,key])=>` · <kbd>${key}</kbd> ${TECH_BY_ID[id].name.toLowerCase()}`).join('')}</p><p class="mobile-note">Combat requires a mouse and keyboard.</p></aside></div>`;
}
const PREP_TOOLS=[
  {id:'pod',flag:'dropPod',icon:'dropPod',name:'Drop pod',hint:'Click to choose your landing point. Must be 350 units from objectives; guards within 160 are staggered.',radius:()=>160,color:'#e4ad6b'},
  {id:'satellite',flag:'satellite',icon:'satellite',name:'Satellite',hint:'Click to aim the reveal circle. Everything inside stays visible all mission.',radius:g=>g.support.alwaysTime?420:340,color:'#5fb8ff'},
  {id:'salvo',flag:'salvo',icon:'salvo',name:'Opening salvo',hint:'Mark a target. The strike lands four seconds after insertion.',radius:()=>130,color:'#f08270'},
  {id:'grid',flag:'gridCut',icon:'gridCut',name:'Grid sabotage',hint:'Robots inside this area start offline for 25 seconds.',radius:()=>420,color:'#d6ef68'},
  {id:'sentry',flag:'cache',icon:'forwardCache',name:'Forward sentry',hint:'Click open ground to pre-place an automated sentry.',radius:()=>22,color:'#71d9d6'},
  {id:'sniper',flag:'sniperTeam',icon:'sniperTeam',name:'Overwatch sniper',hint:'Place the marksman. They shoot anything you see within 900 units.',radius:()=>900,color:'#c9d0cc'},
  {id:'exit',flag:'exfil',icon:'exfil',name:'Extraction zone',hint:'Click one of the three dashed zones to choose your exit.',radius:()=>43,color:'#d4bb80'},
];
function currentPlan() {
  const id=currentContract().contractId;
  if(!prepPlans.has(id))prepPlans.set(id,{});
  return prepPlans.get(id);
}
function intelEngine() {
  const c=currentContract(),options=buildOptions(),key=JSON.stringify([c.contractId,c.time,state.loadout,options.unlocked.length]);
  if(prepEngine?.key!==key)prepEngine={key,engine:new Engine(c,state.loadout,options)};
  return prepEngine.engine;
}
function prepTools(gear){return PREP_TOOLS.filter(t=>gear.support[t.flag]);}
function prepView() {
  const c=currentContract(),options=buildOptions(),gear=composeGear(state.loadout,options),map=sectorMap(c),plan=currentPlan(),r=readiness(c,state.loadout,options);
  const tools=prepTools(gear);
  if(prepTool&&!tools.some(t=>t.id===prepTool))prepTool=null;
  if(!prepTool&&tools.length)prepTool=(tools.find(t=>plan[t.id]==null)||tools[0]).id;
  const timeChoice=gear.support.alwaysTime||gear.support.surveillance&&c.chooseTime;
  const placed=tools.some(t=>plan[t.id]!=null);
  const toolList=tools.length?`<div class="prep-tools">${tools.map(t=>`<button class="prep-tool ${prepTool===t.id?'active':''}" data-action="prep-tool" data-id="${t.id}" aria-pressed="${prepTool===t.id}">${icon(t.icon)}<span><strong>${t.name}</strong><small>${plan[t.id]!=null?'Placed. Click the map again to move it.':t.hint}</small></span></button>`).join('')}</div>${placed?'<button class="small outline" data-action="prep-clear">Clear placements</button>':''}`
    :'<p>No preparation assets are equipped. Drop pods, satellite time, salvos, sentry caches, snipers, grid sabotage and exfil planning add choices to this map.</p>';
  return `<div class="page-heading"><div><h1>Preparation: ${c.name}</h1><p>${escape(c.district)} · ${map.w} × ${map.h} sector · ${c.time.toLowerCase()}</p></div><button class="outline" data-action="back-loadout">Back to equipment</button></div>
  <div class="prep-layout"><section class="prep-board"><div class="prep-canvas-wrap" style="aspect-ratio:${map.w} / ${map.h}"><canvas id="prep-map" aria-label="Sector map. Click to place the selected insertion asset."></canvas></div>
  <div class="legend"><span>Insertion</span><span class="objective">Objectives</span><span class="extract">Extraction</span>${gear.support.intel?`<span class="hostile">${gear.cap.panopticon?'All hostiles':'Known hostiles'}</span>`:''}</div></section>
  <aside class="brief prep-side"><h2>Insertion plan</h2>${toolList}
  ${timeChoice?`<h4>Operation time</h4><div class="time-options">${['DAY','NIGHT','RAIN'].map(time=>`<button class="small ${c.time===time?'active':''}" data-action="time" data-time="${time}" aria-pressed="${c.time===time}">${time.toLowerCase()}</button>`).join('')}</div>`:''}
  <h4>Opposition</h4><p>${c.enemies.map(e=>ENEMIES[e]?.name||e).join(', ')}${c.armored?', heavy plating':''}.${gear.support.intel?(gear.cap.panopticon?' Panopticon shows every hostile, including minions.':' Starting positions are marked from pre-operation intel.'):''}</p>
  ${r.missing.length?`<div class="warning">Missing: ${r.missing.map(id=>REQUIREMENTS[id]?.[0].toLowerCase()||'powered exoframe for the heavy weapon').join(', ')}.</div>`:''}${r.warnings.map(w=>`<div class="warning">${escape(w)}</div>`).join('')}
  ${gear.support.simulation?'<button class="outline deploy" data-action="simulate">Run mission simulation</button><p>Same sector, kit and placements. No rewards, discoveries or contract consumption.</p>':''}<button class="primary deploy" data-action="deploy">Deploy</button><p>The mission opens in a full-window view; use the fullscreen button for the whole screen.</p></aside></div>`;
}
function setupPrepCanvas() {
  const canvas=document.querySelector('#prep-map'),dpr=Math.min(2,window.devicePixelRatio||1);
  canvas.width=Math.round(canvas.clientWidth*dpr);canvas.height=Math.round(canvas.clientHeight*dpr);
  if(canvas.dataset.bound){drawPrep();return;}
  canvas.dataset.bound='1';
  const local=event=>{const rect=canvas.getBoundingClientRect();return prepTransform.toWorld((event.clientX-rect.left)*canvas.width/rect.width,(event.clientY-rect.top)*canvas.height/rect.height);};
  canvas.addEventListener('pointermove',event=>{prepHover=local(event);drawPrep();});
  canvas.addEventListener('pointerleave',()=>{prepHover=null;drawPrep();});
  canvas.addEventListener('click',event=>placePrep(local(event)));
  drawPrep();
}
function prepValid(tool,p) {
  const engine=intelEngine(),map=engine.map;
  if(tool==='pod')return podAllowed(map,p,engine.keyPoints());
  if(tool==='sentry')return !engine.solid(p.x,p.y,10);
  return p.x>=0&&p.y>=0&&p.x<=map.w&&p.y<=map.h;
}
function nearestExit(map,p){return map.exits.reduce((best,e,i)=>Math.hypot(e.x-p.x,e.y-p.y)<Math.hypot(map.exits[best].x-p.x,map.exits[best].y-p.y)?i:best,0);}
function placePrep(p) {
  if(!prepTool)return;
  const plan=currentPlan(),map=intelEngine().map;
  if(prepTool==='exit')plan.exit=nearestExit(map,p);
  else if(!prepValid(prepTool,p)){toast(prepTool==='pod'?'Landing zone rejected: too close to an objective or blocked by cover.':'Blocked by cover. Choose open ground.');return;}
  else plan[prepTool]={x:Math.round(p.x),y:Math.round(p.y)};
  fx('good');render();
}
function drawPrep() {
  const canvas=document.querySelector('#prep-map');if(!canvas)return;
  const ctx=canvas.getContext('2d'),engine=intelEngine(),map=engine.map,plan=currentPlan(),gear=engine.gear,k=canvas.width/Math.max(1,canvas.clientWidth);
  prepTransform=drawMapOverview(ctx,map,canvas.width,canvas.height);
  const {scale,toScreen}=prepTransform,font=size=>`600 ${size*k}px "Segoe UI", sans-serif`;
  const ring=(p,r,color,{dash=null,fill=null,width=2}={})=>{const s=toScreen(p.x,p.y);ctx.beginPath();ctx.arc(s.x,s.y,Math.max(3*k,r*scale),0,Math.PI*2);if(fill){ctx.fillStyle=fill;ctx.fill();}ctx.setLineDash(dash?dash.map(v=>v*k):[]);ctx.strokeStyle=color;ctx.lineWidth=width*k;ctx.stroke();ctx.setLineDash([]);};
  const label=(p,text,color,dy=-14)=>{const s=toScreen(p.x,p.y);ctx.font=font(12);ctx.textAlign='center';ctx.lineWidth=3*k;ctx.strokeStyle='#081012';ctx.strokeText(text,s.x,s.y+dy*k);ctx.fillStyle=color;ctx.fillText(text,s.x,s.y+dy*k);};
  const dot=(p,r,color)=>{const s=toScreen(p.x,p.y);ctx.beginPath();ctx.arc(s.x,s.y,r*k,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();ctx.strokeStyle='#081012';ctx.lineWidth=1.5*k;ctx.stroke();};
  if(prepTool==='pod')for(const o of engine.keyPoints())ring(o,350,'#f0827055',{fill:'#f0827012',dash:[6,6]});
  if(gear.support.exfil)map.exits.forEach((e,i)=>{const chosen=plan.exit===i;ring(e,60,chosen?'#d4bb80':'#d4bb8088',{dash:chosen?null:[7,6],width:chosen?3:2});if(prepTool==='exit'||chosen)label(e,chosen?'Extraction':`Exit ${i+1}`,'#d4bb80',-20);});
  else{ring(map.exit,60,'#d4bb80',{width:3});label(map.exit,'Extraction','#d4bb80',-20);}
  for(const o of engine.objectives)dot(o,6,'#71d9d6');
  if(engine.objectives[0])label(engine.objectives[0],'Objective','#71d9d6');
  if(engine.vip){dot(engine.vip,6,'#ffd84a');label(engine.vip,'Target','#ffd84a');}
  if(engine.hostage){dot(engine.hostage,6,'#71d9d6');label(engine.hostage,engine.hostage.name||'Asset','#71d9d6');}
  if(gear.support.intel)for(const e of engine.enemies)if(!e.dead&&(!e.minion||gear.cap.panopticon)){const at=toScreen(e.x,e.y);drawEnemyMarker(ctx,e,at.x,at.y,(e.minion?2.5:e.r>12?6:4)*k);if(e.elite&&gear.cap.panopticon)label(e,e.name,'#ffd36a',-12);}
  const drawPlaced=(tool,p,preview=false)=>{
    const valid=preview?prepValid(tool.id,p):true,color=valid?tool.color:'#f08270',r=tool.radius(gear);
    if(tool.id==='sniper'){ring(p,r,color+(preview?'66':'44'),{dash:[10,8]});dot(p,5,color);}
    else if(tool.id==='sentry'){dot(p,6,color);ring(p,r,color);}
    else ring(p,r,color,{fill:color+(preview?'22':'30'),width:preview?2:3,dash:preview?[8,6]:null});
    if(!preview)label(p,tool.name,color,-(Math.min(r*scale/k,60)+8));
  };
  for(const tool of prepTools(gear))if(tool.id!=='exit'&&plan[tool.id])drawPlaced(tool,plan[tool.id]);
  dot(plan.pod||map.start,7,'#d6ef68');label(plan.pod||map.start,plan.pod?'Pod landing':'Insertion','#d6ef68',22);
  const tool=PREP_TOOLS.find(t=>t.id===prepTool);
  if(tool&&prepHover){
    if(tool.id==='exit'){const e=map.exits[nearestExit(map,prepHover)];ring(e,70,'#ffffff',{width:2});}
    else drawPlaced(tool,prepHover,true);
  }
}
function researchView() {
  const layout=researchLayout(branch);
  if(TECH_BY_ID[focusedTech]?.branch!==branch)focusedTech=layout.nodes[0].id;
  const focus=TECH_BY_ID[focusedTech],path=prerequisiteClosure(focusedTech);
  const owned=state.unlocked.includes(focus.id),prereqs=focus.requires.every(id=>state.unlocked.includes(id)),afford=state.research>=focus.cost&&state.credits>=focus.cost*150;
  const matches=TECH.filter(t=>search&&(t.name.toLowerCase().includes(search)||t.effect.toLowerCase().includes(search)));
  const edges=layout.edges.map(edge=>{
    const from=layout.positions.get(edge.from),to=layout.positions.get(edge.to);
    const x1=from.x+from.w/2,y1=from.y+from.h,x2=to.x+to.w/2,y2=to.y;
    const highlighted=(edge.to===focusedTech||path.has(edge.to))&&path.has(edge.from),licensed=state.unlocked.includes(edge.from);
    return `<path data-from="${edge.from}" data-to="${edge.to}" d="M${x1} ${y1}V${y1+32}H${x2}V${y2-8}" fill="none" stroke="${highlighted?'#d4bb80':licensed?'#859b78':'#5b6668'}" stroke-width="${highlighted?2:1.4}" ${licensed?'':'stroke-dasharray="5 4"'} marker-end="url(#research-arrow)"/>`;
  }).join('');
  return `<div class="page-heading"><div><h1>Research</h1><p>Select a diagram to inspect its effects. Follow the arrows to unlock its prerequisites.</p></div>${selected!==null?'<button class="outline" data-action="return-loadout">Back to equipment</button>':''}</div><div class="research-workspace"><aside class="branches">${BRANCHES.map(([id,name])=>`<button class="branch-btn ${branch===id?'active':''}" data-action="branch" data-branch="${id}">${name}<small>${TECH.filter(t=>t.branch===id&&state.unlocked.includes(t.id)).length} / ${TECH.filter(t=>t.branch===id).length}</small></button>`).join('')}</aside><section class="tree-main"><div class="tech-toolbar"><input id="tech-search" type="search" placeholder="Find a technology" value="${escape(search)}" aria-label="Search technology"></div>${search?`<div class="section-head"><span class="muted">${matches.length} match${matches.length===1?'':'es'}</span>${matches.filter(t=>t.branch!==branch).slice(0,2).map(t=>`<button class="small outline" data-action="inspect" data-id="${t.id}">${t.name}</button>`).join('')}</div>`:''}<div class="tree-viewport" data-branch="${branch}" tabindex="0" aria-label="${BRANCHES.find(b=>b[0]===branch)[1]} research tree"><div class="tree-canvas" style="width:${layout.width}px;height:${layout.height}px"><svg class="tree-edges" viewBox="0 0 ${layout.width} ${layout.height}" aria-hidden="true"><defs><marker id="research-arrow" markerWidth="7" markerHeight="7" refX="5" refY="3.5" orient="auto"><path d="M0 0L6 3.5 0 7" fill="none" stroke="#a4aea2" stroke-width="1.2"/></marker></defs>${edges}</svg>${layout.nodes.map(t=>{
    const pos=layout.positions.get(t.id),licensed=state.unlocked.includes(t.id),available=t.requires.every(id=>state.unlocked.includes(id));
    const match=!search||t.name.toLowerCase().includes(search)||t.effect.toLowerCase().includes(search);
    return `<button class="tree-node ${licensed?'owned':available?'available':'locked'} ${t.id===focusedTech?'focused':''} ${match?'':'dimmed'}" data-action="focus-tech" data-id="${t.id}" style="left:${pos.x}px;top:${pos.y}px;width:${pos.w}px;height:${pos.h}px" aria-label="${t.name}, ${licensed?'researched':available?'available':'locked'}" aria-pressed="${t.id===focusedTech}">${icon(t.id)}<strong>${t.name}</strong><small>${licensed?'Researched':`${t.cost} RP`} · ${t.mode==='passive'?'Passive':t.mode==='toggle'?'Module':'Equipment'}</small></button>`;
  }).join('')}</div></div><div class="tree-legend"><span class="owned">Researched</span><span>Available</span><span class="locked">Prerequisite missing</span></div></section><aside class="tree-inspector">${icon(focus.id)}<h2>${focus.name}</h2><p>${escape(focus.description)}</p><div class="research-effect">${escape(focus.effect)}</div><div class="research-mode">${modeText[focus.mode]}<br>${focus.mode==='passive'?'Always active once researched.':focus.mode==='toggle'?TOGGLE_NOTES[focus.id]:'Configure in your mission equipment.'}</div>${focus.requires.length?`<div class="prerequisites"><h4>Requires</h4>${focus.requires.map(id=>`<button class="prerequisite-link" data-action="inspect" data-id="${id}">${icon(id)}<span>${TECH_BY_ID[id].name}${TECH_BY_ID[id].branch!==branch?`<br><small class="muted">${BRANCHES.find(b=>b[0]===TECH_BY_ID[id].branch)[1]}</small>`:''}</span><b class="${state.unlocked.includes(id)?'cyan':'muted'}">${state.unlocked.includes(id)?'✓':'—'}</b></button>`).join('')}</div>`:''}${owned?'<p class="cyan">Research complete.</p>':`<p>License: ${focus.cost} RP + ₡ ${focus.cost*150}</p><button class="primary" data-action="research" data-id="${focus.id}" ${!prereqs||!afford?'disabled':''}>Research</button>${!prereqs?'<p>Complete the prerequisites listed above.</p>':!afford?'<p>Not enough research or credits.</p>':''}`}</aside></div>`;
}
function enemiesView() {
  const records=Object.entries(state.enemyRecords),total=Object.keys(ENEMIES).length;
  return `<div class="page-heading"><div><h1>Enemies</h1><p>${records.length} / ${total} enemy dossiers recovered. Defeat or incapacitate a type to unlock its entry.</p></div></div>
  <div class="enemy-legend"><span>${enemyIcon(ENEMIES.gunner)} Salmon circle: humanoid</span><span>${enemyIcon(ENEMIES.drone)} Violet angular body: robot</span><span>${enemyIcon(ENEMIES.hound)} Ellipse: cyberhound</span><span>${enemyIcon(ENEMIES.mech)} Double gold border: armored</span><span>${enemyIcon(ENEMIES.titan)} Gold corner: elite</span></div>
  <p class="field-note">All humanoids can signal nearby security. Patrols move even outside your vision and may cut off your extraction route. Stats below are base values; threat above 5 increases health and damage.</p>
  <div class="enemy-grid">${records.sort(([a],[b])=>ENEMIES[a].name.localeCompare(ENEMIES[b].name)).map(([id,r])=>{
    const e=ENEMIES[id];
    return `<article class="enemy-card"><header>${enemyIcon(e)}<div><h2>${e.name}</h2><p>${e.robot?'Robotic':'Humanoid'}${e.armor?' / Armored':''}${e.shield?' / Frontal shield':''}${e.elite?' / Elite':''}</p></div></header><p class="enemy-lore">${escape(e.lore)}</p><h4>Gameplay behaviour</h4><p>${escape(e.behaviour)}</p><dl><dt>Health</dt><dd>${e.hp}</dd><dt>Damage / attack</dt><dd>${e.damage}${e.volley?` x ${e.volley}`:''}</dd><dt>Attack interval</dt><dd>${e.rate}s</dd><dt>Movement</dt><dd>${e.speed} units/s</dd><dt>Attack range</dt><dd>${e.range} units</dd><dt>Armor</dt><dd>${e.armor?'75% kinetic reduction':'None'}</dd><dt>Recorded defeats</dt><dd>${r.kills} kills / ${r.captures} takedowns</dd></dl></article>`;
  }).join('')||'<p class="empty">No enemies recorded yet. Defeats in real missions unlock dossiers immediately, even if extraction fails. Simulations do not unlock entries.</p>'}</div>`;
}
function historyView() {
  return `<div class="page-heading"><div><h1>Service record</h1><p>${state.history.length} recorded assignments.</p></div></div><div class="history-list">${state.history.map(h=>`<article class="history-row"><span class="${h.success?'cyan':'danger'}">${h.success?'✓':'×'}</span><div><div class="corp-line">${CORPS[h.corp].name} · ${h.id}</div><h3>${h.name}</h3><p>${escape(h.reason)} · ${h.time}s · ${h.kills} kills · ${h.captures} captures</p></div><div class="result"><strong class="${h.success?'cyan':'danger'}">${h.success?'Completed':'Failed'}</strong><p>₡ ${money(h.reward)} · ${h.intel} RP</p></div></article>`).join('')||'<p class="empty">Your first assignment will appear here after its debrief.</p>'}</div>`;
}
function manualView() {
  const intelligence='<section><h3>Enemy intelligence</h3><p>Defeat or incapacitate an enemy type in a real mission to unlock its lore, behaviour and base stats in Enemies. Discoveries persist immediately, even after failure. Salmon circles are humanoids; violet angular bodies are robots. Cyberhounds use ellipses, armor uses double gold contours, and elites have a gold corner.</p><p>Humanoids signal security within 360 units. Guards patrol beyond your vision, and there is an 80% chance surviving mobile guards try to cut off your return route after objective completion. They move normally instead of teleporting. Enemies retreat from fire, acid and satellite damage.</p></section><section><h3>New corporate services</h3><p>Revenue operations adds an eleventh branch alongside the ten combat branches. Combat livestream earns 25 credits per defeat but increases enemy sight by 80% and broadcasts your position within 700 units every six seconds. Other licenses reward captures, robots and elites, or improve settlement and insure failures. Revived units never pay twice.</p><p>Mission simulation adds a playable rehearsal button during preparation: same sector, kit and placements, with no persistent changes. Satellite micro-missiles launch every two seconds at visible enemies in coverage, warn for 0.65 seconds and hit for 10 damage (16 with Precision missile bus). Jammers and blindness block targeting; survivors flee coverage.</p><p>Squad-band scrambler halves humanoid radio reach. Exfil threat analysis marks interceptors. Acquisition triage heals eight health per takedown; Hot extraction drill reduces extraction to 0.8 seconds. Reset progress in the header or Settings requires confirmation; export a backup first.</p></section>';
  return `<div class="page-heading"><h1>Field manual</h1></div><div class="manual">${intelligence}<section><h3>Controls</h3><p><kbd>WASD</kbd> or arrows: movement · <kbd>Shift</kbd>: noisy sprint<br>Mouse: aim · Hold left click: fire<br>Charged weapons: hold fire, then release<br><kbd>E</kbd>: hold to interact, hack, collect, or extract<br><kbd>R</kbd>: melee swing (equipped blade, hammer or bare-hand takedown)<br><kbd>Q</kbd>: device · <kbd>T</kbd>: underbarrel<br><kbd>G</kbd>: throw grenade · <kbd>X</kbd>: cycle grenade belt<br><kbd>F</kbd>: support · <kbd>Space</kbd>: mobility or jump jets<br>Capstones: <kbd>C</kbd> cortical relay · <kbd>V</kbd> hangfire release · <kbd>B</kbd> hostile takeover · <kbd>Z</kbd> déjà vu · <kbd>Y</kbd> grav-sled · hold <kbd>R</kbd> severance<br><kbd>Esc</kbd>: pause</p><p>Grenades travel in an arc, land, then detonate. Underbarrel shells detonate on impact. Background music begins after your first interaction and can be disabled in Settings.</p><p>Missions fill the browser window. The Fullscreen button in the mission panel uses the whole screen. The camera follows you across the sector; the minimap shows explored ground.</p></section><section><h3>Preparation</h3><p>After choosing equipment, Plan insertion opens the sector map. Sectors are generated with different sizes, themes and cover shapes, from tight blocks to sprawling yards.</p><ul><li>Drop pod: click a landing point at least 350 units from objectives. Nearby guards are staggered.</li><li>Satellite: aim the reveal circle. That area stays visible for the whole mission.</li><li>Opening salvo, grid sabotage, forward sentry and overwatch sniper are placed the same way, with a range preview.</li><li>Exfil planning lets you pick one of three extraction zones.</li><li>Surveillance retainers can unlock the choice of day, night or rain.</li></ul></section><section><h3>Melee</h3><p>The melee slot holds researched blades, hammers and other close-quarters weapons. R swings in an arc in front of you. Bare hands use your CQC training for non-lethal takedowns. Ninjas only appear at close range; seismic sensors, echo pulses, tracker darts and thermal optics reveal them.</p></section><section><h3>Equipment and research</h3><p>Research is a connected dependency tree across eleven branches, including melee and revenue operations. An arrow points from a prerequisite to the technology it unlocks. Some paths merge and some require technologies from another branch; those links are listed in the inspection panel.</p><p>Skills, neural doctrines, implants, and surveillance retainers are permanent passives. Wearable armor, sealed suits, sensors, suppressors, and satellite coverage are independently togglable. Primary weapons, frames, active devices, underbarrels, issued grenade packs, and support assets are equipment choices.</p><p>A ballistic vest adds 60 armor but reduces movement by 10%. A sealed suit adds 20 armor, blocks toxins and fire, and reduces movement by 6%. Both can be worn over an exoframe.</p></section><section><h3>Mission requirements</h3><ul><li>Capture: incapacitate the executive, collect with E, then extract. Killing the executive immediately fails.</li><li>Data: hold E near each terminal for five seconds with an intrusion deck.</li><li>Sabotage: reactors reject ordinary ammunition. Use plasma, breaching equipment, wall-piercing rounds, or orbital support.</li><li>Hazardous reclamation: wear a sealed suit or bio-symbiote to collect the sample.</li><li>Heavy weapons cannot fire without an exoframe.</li><li>Armor strongly resists kinetic rounds. Shields also resist frontal hits. EMP, AP, corrosion, plasma, or flanking provide counters.</li></ul></section><section><h3>Objectives and extraction</h3><ul><li>Purge: neutralize every hostile.</li><li>Rescue: E releases the analyst; bring them to extraction alive.</li><li>Defend: stay within 120 units of the uplink for 60 seconds. Reinforcements attack it.</li><li>Convoy: stay within 180 units of the cargo rover to guide it along roads.</li><li>Courier: collect the case and leave before three minutes expire.</li><li>Signal restoration: destroy all jammer drones. Nearby jammers suppress electronics.</li></ul><p>After completing the objective, return to the orange exit and hold E for 1.2 seconds. Hostages and cargo must arrive with you.</p></section><section><h3>Grenade belt and rounds</h3><p>Your issued pack contains four grenades. Pack mule training adds two. X changes the active grenade.</p><p>Only researched equipment can be taken into the field. Successful contracts earn credits and intel; failures award one intel point. Permanent research is never lost.</p><p>Special rounds also trigger on walls: blast rounds explode, acid and incendiary rounds leave pools, cryo rounds put out fires, graviton rounds open small wells, and EMP rounds shock nearby machines.</p></section><section><h3>Capstones</h3><p>Every branch ends in one gold-rimmed capstone that needs two late technologies. Each one breaks a rule of the game rather than adding numbers.</p><ul><li>Afterimage echo: a hologram one second behind you repeats every shot from where you stood.</li><li>Hangfire rounds: misses freeze in mid-air; V sends all of them at the cursor.</li><li>Ablative hardpoints: wear a second frame over the first. It explodes off when broken.</li><li>Panopticon uplink: every hostile is visible through walls, with its detection radius drawn.</li><li>Cortical relay: C jumps your mind into a human near the cursor, and once automatically when you die.</li><li>Fractal payload: every grenade splits into three copies when it detonates.</li><li>Hostile takeover: B buys out hostiles near the cursor for ₡60 each, deducted from the payout.</li><li>Déjà vu protocol: Z returns you to where you were three seconds ago.</li><li>Grav-sled receiver: Y launches your primary as a hovering gun for 15 seconds; you fight with a sidearm.</li><li>Severance: hold R to slow time and mark up to eight hostiles, release to strike through all of them.</li></ul></section><section><h3>Threat and elites</h3><p>Threat runs from 1 to 15. Above threat 5, every hostile has more health and damage, and elite units join the roster: juggernauts, riot captains that ward their squad, titan mechs, revival wardens, hunter-killers that always know where you are, shieldbreakers whose rounds strip all armor, berserkers, hive queens, assassin drones and cyber samurai that deflect frontal fire.</p></section><section><h3>Sensors and saves</h3><p>Vision is directional. Unseen terrain is dark; explored terrain stays dimly mapped. Night vision restores your normal range at night. Cyber eyes and neural sensors are permanent; optional sensor modules can be worn together.</p><p>Gunshots alert nearby enemies. Suppressors prevent these alerts; sprinting still makes noise. Cloak breaks on attacking or taking damage. Drones share vision with network optics or machine doctrine.</p><p>Progress is stored in this browser. Export backups in Settings. Existing saves migrate without resetting your research, credits, or service record. Switching browsers or ports creates a separate save.</p></section></div>`;
}
function renderGame() {
  app.innerHTML=`<div class="battle-screen"><div class="battle-stage"><canvas id="battle" aria-label="Tactical battlefield. WASD moves, mouse aims and fires, E interacts." tabindex="0"></canvas></div><aside class="battle-hud"><div class="battle-title"><div class="corp-line">${CORPS[game.contract.corp].name} · ${game.contract.district} · ${game.contract.time.toLowerCase()}</div><h2>${game.contract.name}</h2><div class="battle-buttons"><button class="small outline" data-action="fullscreen">${document.fullscreenElement?'Exit fullscreen':'Fullscreen'}</button><button class="small outline" data-action="pause">Pause</button><button class="small outline" data-action="abort">Abort</button></div></div><div class="hud-stat"><span>Health</span><strong id="hp"></strong></div><div class="hud-meter"><i id="hp-meter"></i></div><div class="hud-stat"><span>Armor</span><strong id="armor"></strong></div><div class="hud-meter"><i id="armor-meter" style="background:var(--cyan)"></i></div><div id="shield-row" hidden><div class="hud-stat"><span>Frontal shield</span><strong id="shield"></strong></div><div class="hud-meter"><i id="shield-meter" style="background:#9ff0ec"></i></div></div><div class="hud-stat"><span>Time</span><strong id="time"></strong></div><h4>Objective</h4><p id="objective"></p><h4>Grenade belt <kbd>X</kbd></h4><div id="grenades" class="belt-summary"></div><h4>Equipment</h4><div id="abilities"></div><h4>Field messages</h4><div id="combat-log" class="combat-log"></div><p class="hud-keys">WASD move · Mouse aim and fire · E interact · R melee · Q device · T underbarrel · G grenade${Object.entries(CAPSTONE_KEYS).filter(([id,key])=>key&&game.gear.cap[id]).map(([id,key])=>` · ${key} ${TECH_BY_ID[id].name.toLowerCase()}`).join('')} · F support · Space mobility · Esc pause</p></aside></div>`;
  const canvas=document.querySelector('#battle');
  document.querySelector('.battle-title h2').textContent=(game.simulation?'SIMULATION: ':'')+game.contract.name;
  canvas.addEventListener('pointermove',event=>{
    const rect=canvas.getBoundingClientRect();
    pointer.sx=(event.clientX-rect.left)*canvas.width/rect.width;pointer.sy=(event.clientY-rect.top)*canvas.height/rect.height;
  });
  canvas.addEventListener('pointerdown',event=>{
    if(event.button===0){pointer.fire=true;canvas.setPointerCapture(event.pointerId);canvas.focus();audio.unlock(state.settings);}
  });
  canvas.addEventListener('pointerup',()=>pointer.fire=false);
  canvas.addEventListener('pointercancel',()=>pointer.fire=false);
  canvas.addEventListener('contextmenu',event=>event.preventDefault());
  fitBattleCanvas(canvas);
  updateHud();cancelAnimationFrame(frame);lastFrame=performance.now();frame=requestAnimationFrame(tick);
}
function fitBattleCanvas(canvas) {
  const dpr=Math.min(2,window.devicePixelRatio||1),w=Math.max(1,Math.round(canvas.clientWidth*dpr)),h=Math.max(1,Math.round(canvas.clientHeight*dpr));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
}
function updateHud() {
  if(!game||!document.querySelector('#hp'))return;
  const p=game.player,g=game.gear;
  document.querySelector('#hp').textContent=Math.max(0,Math.ceil(p.hp))+' / 100';
  document.querySelector('#hp-meter').style.width=Math.max(0,p.hp)+'%';
  document.querySelector('#armor').textContent=Math.ceil(p.armor)+' / '+p.maxArmor;
  document.querySelector('#armor-meter').style.width=(p.maxArmor?p.armor/p.maxArmor*100:0)+'%';
  document.querySelector('#shield-row').hidden=!p.maxShield;
  if(p.maxShield){document.querySelector('#shield').textContent=Math.ceil(p.shield)+' / '+p.maxShield;document.querySelector('#shield-meter').style.width=p.shield/p.maxShield*100+'%';}
  document.querySelector('#time').textContent=game.contract.timer?Math.max(0,Math.ceil(game.contract.timer-game.time))+'s left':Math.floor(game.time/60)+':'+String(Math.floor(game.time%60)).padStart(2,'0');
  document.querySelector('#objective').textContent=game.objectiveText();
  if(game.gear.economy.livestream)document.querySelector('#objective').textContent+=` / LIVE: +80% detection / ${game.earnedCredits} credits ${game.simulation?'simulated':'earned'}`;
  document.querySelector('#grenades').innerHTML=Object.entries(game.grenadeInventory).map(([id,count])=>`<button class="small belt-item ${game.activeGrenade===id?'acid':''}" data-action="grenade-select" data-id="${id}" title="${TECH_BY_ID[id].name}" aria-label="${TECH_BY_ID[id].name}, ${count} remaining" aria-pressed="${game.activeGrenade===id}">${icon(id)}${count}</button>`).join('');
  const activeQ=['cloak','breach','decoy','grapple','medkit','timewarp','portal','convert','instant','scanner','barrier','disguise','hackDrone','mindjack'].some(flag=>g.gadget[flag]);
  const activeF=!!(g.support.turret||g.support.supply||g.support.airstrike||g.support.evac||g.training.command);
  const abilities=[
    ['q','Q',game.loadout.gadget,activeQ,'Device'],
    ['t','T',game.loadout.underbarrel,!!game.loadout.underbarrel,game.loadout.underbarrel?`${Number.isFinite(game.underbarrelAmmo)?game.underbarrelAmmo+' charges':'Reusable'}`:'Empty mount'],
    ['r','R',game.loadout.melee||(g.training.recruit?'negotiator':g.training.empMelee?'combatHack':'cqc'),!!(game.loadout.melee||g.training.cqc),game.loadout.melee?TECH_BY_ID[game.loadout.melee].name:'Takedown'],
    ['space','Space',g.chassis.jump?'jumpjet':'runner',!!(g.training.roll||g.chassis.dash||g.chassis.phaseDash||g.chassis.blink||g.chassis.dome||g.chassis.jump),g.chassis.jump?'Jump jets':'Mobility'],
    ['f','F',game.loadout.support,activeF,'Support'],
  ];
  const cap=g.cap,hung=cap.hangfire?game.bullets.filter(b=>b.hung).length:0;
  if(cap.cortical)abilities.push(['c','C','cortical',true,'Mind transfer']);
  if(cap.hangfire)abilities.push(['v','V','hangfire',true,hung?`${hung} hanging`:'None hanging']);
  if(cap.takeover)abilities.push(['b','B','takeover',true,game.buyoutCost?`₡${money(game.buyoutCost)} spent`:'Buyout']);
  if(cap.dejavu)abilities.push(['z','Z','dejavu',true,'Rewind 3 s']);
  if(cap.gravsled)abilities.push(['y','Y','gravsled',true,game.gunDrone?`Recall · ${Math.ceil(game.gunDrone.life)}s`:'Launch primary']);
  if(cap.severance)abilities.push(['sever','Hold R','severance',true,'Mark and strike']);
  const named=['q','t','f'],detail=['t','v','b','y'];
  document.querySelector('#abilities').innerHTML=abilities.map(([key,label,id,active,extra])=>`<div class="ability ${active&&game.cooldowns[key]<=0?'ready':''}"><span class="ability-label">${id?icon(id):''}<span><kbd>${label}</kbd> ${id&&(named.includes(key)||TECH_BY_ID[id]?.capstone)?TECH_BY_ID[id].name:extra}</span></span><span>${!active?'—':key==='y'&&game.gunDrone?extra:game.cooldowns[key]>100?'Used':game.cooldowns[key]>0?Math.ceil(game.cooldowns[key])+'s':detail.includes(key)?extra:'Ready'}</span></div>`).join('');
  document.querySelector('#combat-log').innerHTML=game.log.map(entry=>`<div>${escape(entry.text)}</div>`).join('');
}
function tick(now) {
  if(!game)return;
  const dt=Math.min((now-lastFrame)/1000,.05);lastFrame=now;
  const shots=game.shots;
  const aim=screenToWorld(game,pointer.sx,pointer.sy);
  game.step(dt,{keys,x:aim.x,y:aim.y,fire:pointer.fire,pressed});pressed.clear();
  if(game.shots>shots)fx('shot');
  for(const event of game.soundEvents.splice(0))fx(event);
  const canvas=document.querySelector('#battle');
  if(canvas){fitBattleCanvas(canvas);renderBattle(canvas.getContext('2d'),game,canvas.width,canvas.height);}
  if(now-hudTime>140){hudTime=now;updateHud();}
  if(game&&!game.result)frame=requestAnimationFrame(tick);
}
function modal(content) {
  document.querySelector('.modal-backdrop')?.remove();
  const el=document.createElement('div');el.className='modal-backdrop';
  el.innerHTML=`<section class="modal" role="dialog" aria-modal="true" aria-label="ExoCorpo dialog">${content}</section>`;
  app.append(el);el.querySelector('button,input')?.focus();
}
function closeModal() {
  document.querySelector('.modal-backdrop')?.remove();
  if(modalPaused!==null&&game&&!game.result){game.paused=modalPaused;modalPaused=null;}
}
function launch(simulation=false) {
  if(game)return;
  if(simulation&&!composeGear(state.loadout,buildOptions()).support.simulation){toast('Research Mission simulation first.');return;}
  const contract=currentContract();
  const onFinish=result=>{
    if(result.simulation) {
      pointer.fire=false;keys.clear();audio.setScene('menu');
      modal(`<h2>Simulation ${result.success?'completed':'ended'}</h2><p>${escape(result.reason)}</p><p>${Math.round(result.time)}s / ${result.kills} kills / ${result.captures} takedowns</p><p>No credits, intel, enemy discoveries or service record were changed. Your contract and insertion plan remain available.</p><div class="modal-actions"><button class="primary" data-action="end-simulation">Return to preparation</button></div>`);
      return;
    }
    const payout=settleContract(state,contract,result);
    save();pointer.fire=false;keys.clear();audio.setScene('menu');fx(result.success?'good':'bad');updateHud();
    modal(`<h2 class="${result.success?'cyan':'danger'}">${result.success?'Contract completed':'Contract failed'}</h2><p>${escape(result.reason)}</p><div class="result-stats"><div><small>Payout</small><strong>₡ ${money(payout.reward)}</strong></div><div><small>Research</small><strong>${payout.intel} RP</strong></div><div><small>Mission time</small><strong>${Math.round(result.time)}s</strong></div></div><p>${result.kills} kills · ${result.captures} non-lethal takedowns · ${result.shots} primary shots${result.buyoutCost?` · ₡ ${money(result.buyoutCost)} spent on buyouts`:''}</p><p>Your permanent research remains available.</p><div class="modal-actions"><button class="primary" data-action="debrief">Contracts</button><button class="outline" data-action="debrief-research">Research</button></div>`);
  };
  let candidate;
  try{
    candidate=new Engine(contract,state.loadout,{...buildOptions(),prep:{...currentPlan()},simulation,onFinish,onDefeat:defeat=>{recordEnemyDefeat(state,defeat);save();}});
  }catch(error){console.error('Deployment failed:',error);toast(error.message);return;}
  game=candidate;if(!simulation)prepPlans.delete(contract.contractId);stage=simulation?'prep':'loadout';prepTool=null;prepEngine=null;if(!simulation)save();closeModal();keys.clear();pressed.clear();pointer.fire=false;
  audio.setScene('combat');
  renderGame();document.querySelector('#battle').focus();window.scrollTo(0,0);
}
function settingsView() {
  if(game&&!game.result&&modalPaused===null){modalPaused=game.paused;game.paused=true;}
  modal(`<h2>Settings</h2><label class="settings-row"><span>Background music</span><input type="checkbox" data-setting="music" ${state.settings.music?'checked':''}></label><label class="settings-row"><span>Music volume</span><input type="range" min="0" max="100" value="${Math.round(state.settings.musicVolume*100)}" data-volume aria-label="Music volume"></label><label class="settings-row"><span>Sound effects</span><input type="checkbox" data-setting="sound" ${state.settings.sound?'checked':''}></label><p>Export a backup before changing browsers or resetting progress.</p>${saveError?`<div class="warning">${escape(saveError)}</div>`:''}<div class="modal-actions"><button data-action="export">Export save</button><button data-action="import">Import save</button><button class="outline danger" data-action="reset" ${game?'disabled':''}>Reset progress</button></div><div class="modal-actions"><button class="primary" data-action="close">Close</button></div><input type="file" id="import-file" accept=".json,application/json" hidden>`);
}
function inspect(id) {
  if(!TECH_BY_ID[id])throw new Error('Unknown technology.');
  focusedTech=id;branch=TECH_BY_ID[id].branch;tab='research';render(true);
}
app.addEventListener('click',event=>{
  audio.unlock(state.settings);
  const el=event.target.closest('[data-action]');
  if(!el||el.disabled)return;
  const action=el.dataset.action;
  if(action==='tab'){if(game)return;tab=el.dataset.tab;search='';render(true);}
  if(action==='contract'){selected=Number(el.dataset.index);render(true);}
  if(action==='back'){selected=null;stage='loadout';prepTool=null;prepEngine=null;render(true);}
  if(action==='refresh'){state.contracts=generateContracts(state.cycle);save();render();toast('Contract list refreshed.');}
  if(action==='branch'){branch=el.dataset.branch;focusedTech=TECH.find(t=>t.branch===branch).id;search='';render();}
  if(action==='focus-tech'){focusedTech=el.dataset.id;render();}
  if(action==='inspect')inspect(el.dataset.id);
  if(action==='research'){
    try{
      const tech=researchTech(state,el.dataset.id);save();render();fx('good');
      toast(tech.name+(tech.mode==='passive'?' learned. It is now always active.':tech.mode==='toggle'?' researched. Enable it in equipment.':' researched. Configure it in equipment.'));
    }catch(error){toast(error.message);}
  }
  if(action==='return-loadout'){tab='contracts';render(true);}
  if(action==='equip'){
    const slot=el.dataset.slot,id=el.dataset.id||null;
    if(!['underbarrel','melee'].includes(slot)&&!Object.hasOwn(SLOT_BRANCH,slot)&&!Object.hasOwn(EXTRA_SLOTS,slot))throw new Error('Unknown equipment slot.');
    if(EXTRA_SLOTS[slot]&&!state.unlocked.includes(EXTRA_SLOTS[slot][1])){toast('Research the capstone first.');return;}
    if(id&&id!=='vest'&&(!state.unlocked.includes(id)||TECH_BY_ID[id]?.branch!==slotBranch(slot))){toast('Research this equipment first.');return;}
    state.loadout[slot]=id;save();render();
  }
  if(action==='time'){currentContract().time=el.dataset.time;currentContract().night=el.dataset.time==='NIGHT';save();render();}
  if(action==='prepare'){
    const r=readiness(currentContract(),state.loadout,buildOptions());
    if(r.missing.length)modal(`<h2>Required equipment missing</h2><p>${r.missing.map(id=>REQUIREMENTS[id]?.[0].toLowerCase()||'powered exoframe for the heavy weapon').join(', ')}.</p><p>These actions will be unavailable during the mission.</p><div class="modal-actions"><button class="primary" data-action="close">Review equipment</button><button class="outline danger" data-action="force-prepare">Plan anyway</button></div>`);
    else{stage='prep';render(true);}
  }
  if(action==='force-prepare'){closeModal();stage='prep';render(true);}
  if(action==='back-loadout'){stage='loadout';prepHover=null;render(true);}
  if(action==='prep-tool'){prepTool=el.dataset.id;render();}
  if(action==='prep-clear'){prepPlans.delete(currentContract().contractId);render();}
  if(action==='deploy')launch();
  if(action==='simulate')launch(true);
  if(action==='end-simulation'){
    cancelAnimationFrame(frame);game=null;modalPaused=null;stage='prep';tab='contracts';render(true);
  }
  if(action==='fullscreen'){
    const request=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();
    Promise.resolve(request).catch(error=>{console.error('Fullscreen request failed:',error);toast('Fullscreen is unavailable in this browser.');});
  }
  if(action==='pause'){game.paused=!game.paused;keys.clear();pointer.fire=false;}
  if(action==='grenade-select'){game.activeGrenade=el.dataset.id;game.gear.grenade={...TECH_BY_ID[el.dataset.id].stats};updateHud();}
  if(action==='abort'){
    game.paused=true;
    modal(`<h2>${game.simulation?'End this simulation?':'Abandon this contract?'}</h2><p>${game.simulation?'Your real contract and insertion plan are retained.':'No contract payout. Earned bounties and permanent research are retained.'}</p><div class="modal-actions"><button class="primary" data-action="resume">Continue mission</button><button class="outline danger" data-action="confirm-abort">Abandon</button></div>`);
  }
  if(action==='resume'){closeModal();game.paused=false;}
  if(action==='confirm-abort'){closeModal();game.finish(false,'Operator abandoned the contract.');}
  if(action==='debrief'||action==='debrief-research'){
    cancelAnimationFrame(frame);game=null;selected=null;modalPaused=null;tab=action==='debrief'?'contracts':'research';render(true);
  }
  if(action==='settings')settingsView();
  if(action==='close')closeModal();
  if(action==='export'){
    let exported=JSON.stringify(state,null,2);
    if(saveError){try{exported=localStorage.getItem(SAVE_KEY)||exported;}catch(error){console.error('Backup read failed:',error);toast('Previous save unavailable; exporting current session.');}}
    const url=URL.createObjectURL(new Blob([exported],{type:'application/json'})),anchor=document.createElement('a');
    anchor.href=url;anchor.download='exocorpo-save.json';anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  if(action==='import'){if(game){toast('Return from the mission before importing a save.');return;}document.querySelector('#import-file').click();}
  if(action==='reset'){
    if(game){toast('Return from the mission before resetting progress.');return;}
    modal('<h2>Reset all progress?</h2><p>This replaces your credits, research, equipment, contracts, enemy dossiers, reputation, service record and settings with a fresh start. Export a backup in Settings first.</p><div class="modal-actions"><button class="primary" data-action="close">Keep progress</button><button class="outline danger" data-action="confirm-reset">Reset progress</button></div>');
  }
  if(action==='confirm-reset'){
    if(game){toast('Return from the mission before resetting progress.');return;}
    state=freshState();saveError='';save();closeModal();selected=null;tab='contracts';stage='loadout';prepTool=null;prepHover=null;prepEngine=null;prepPlans.clear();mapCache.clear();treeScroll.clear();search='';branch='weapons';focusedTech='pistol';audio.configure(state.settings);render(true);
  }
});
app.addEventListener('change',async event=>{
  const el=event.target;
  if(el.dataset.toggle){
    if(!state.unlocked.includes(el.dataset.toggle)){toast('This module must be researched first.');return;}
    state.loadout.toggles[el.dataset.toggle]=el.checked;save();render();
  }
  if(el.dataset.setting){state.settings[el.dataset.setting]=el.checked;save();audio.configure(state.settings);audio.unlock(state.settings);}
  if(el.id==='import-file'&&el.files[0]){
    try{
      const imported=validateState(JSON.parse(await el.files[0].text()));
      state=imported;saveError='';save();selected=null;closeModal();audio.configure(state.settings);render(true);toast('Save restored.');
    }catch(error){console.error('Save import rejected:',error);toast('Import rejected: '+error.message);}
  }
});
app.addEventListener('input',event=>{
  const el=event.target;
  if(el.id==='tech-search'){
    const caret=el.selectionStart;search=el.value.toLowerCase();
    const match=TECH.find(t=>t.name.toLowerCase().includes(search)||t.effect.toLowerCase().includes(search));
    if(search&&match){branch=match.branch;focusedTech=match.id;}
    render();const next=document.querySelector('#tech-search');next.focus();next.setSelectionRange(caret,caret);
  }
  if(el.hasAttribute('data-volume')){state.settings.musicVolume=Number(el.value)/100;audio.configure(state.settings);save();}
});
app.addEventListener('keydown',event=>{
  if((event.key==='Enter'||event.key===' ')&&event.target.matches('.contract')){event.preventDefault();event.target.click();}
  if(event.key==='Tab'&&document.querySelector('.modal-backdrop')){
    const nodes=[...document.querySelectorAll('.modal button:not(:disabled),.modal input:not([hidden])')],first=nodes[0],last=nodes.at(-1);
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
    if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
  }
});
globalThis.addEventListener('keydown',event=>{
  if(!game||game.result||document.querySelector('.modal-backdrop'))return;
  const key=event.key===' '?'space':event.key.toLowerCase();
  if(['space','arrowup','arrowdown','arrowleft','arrowright'].includes(key))event.preventDefault();
  if(key==='escape'){if(!event.repeat){game.paused=!game.paused;pointer.fire=false;keys.clear();}return;}
  if(!keys.has(key))pressed.add(key);keys.add(key);
});
globalThis.addEventListener('keyup',event=>keys.delete(event.key===' '?'space':event.key.toLowerCase()));
globalThis.addEventListener('pointerup',()=>pointer.fire=false);
globalThis.addEventListener('blur',()=>{keys.clear();pressed.clear();pointer.fire=false;if(game&&!game.result)game.paused=true;});
document.addEventListener('visibilitychange',()=>{
  audio.setVisible(!document.hidden);
  if(document.hidden&&game&&!game.result){game.paused=true;keys.clear();pointer.fire=false;}
});
globalThis.addEventListener('pagehide',()=>audio.stop());
document.addEventListener('fullscreenchange',()=>{const button=document.querySelector('[data-action="fullscreen"]');if(button)button.textContent=document.fullscreenElement?'Exit fullscreen':'Fullscreen';});
globalThis.addEventListener('resize',()=>{if(stage==='prep'&&!game&&document.querySelector('#prep-map'))setupPrepCanvas();});
if(!saveError)save();
render();
