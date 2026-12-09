import { TECH_BY_ID, ENEMIES, rng, capabilities, composeGear } from './data.js';
import { CELL, clamp, dist, angle, wrap, rectContains, segmentCircle, segmentRect, segmentRectT, generateMap, buildNav, cellOf, podAllowed } from './map.js';
export { CELL, segmentCircle, segmentRect, generateMap, buildNav, floodReach, cellOf, podAllowed, THEMES } from './map.js';
export { renderBattle, drawMapOverview, drawEnemyMarker, screenToWorld } from './render.js';

const BUCKET=240;
const UNDERBARREL_AMMO={launcher:3,shotgun:6,emp:4,flame:5,taser:5,cameraDart:4,smokeShell:4};
const HUMAN=e=>!e.robot;

export class Engine {
  constructor(contract,loadout,{onFinish=()=>{},onDefeat=()=>{},unlocked=[],prep={},simulation=false}={}) {
    this.contract={...contract};
    this.loadout={underbarrel:null,melee:null,...loadout,...(loadout.toggles?{toggles:{...loadout.toggles}}:{})};
    this.random=rng(contract.seed);
    this.map=generateMap(contract.seed,contract.difficulty||1);
    this.gear=composeGear(this.loadout,{unlocked});
    this.caps=capabilities(this.loadout,{unlocked});this.onFinish=onFinish;this.onDefeat=onDefeat;this.simulation=simulation;
    this.time=0;this.result=null;this.paused=false;
    this.enemies=[];this.allies=[];this.bullets=[];this.fields=[];this.effects=[];this.pickups=[];this.thrown=[];this.particles=[];this.soundEvents=[];this.pings=[];
    this.stamp=0;this.wallVersion=0;this.navCache=new Map();this.rebuildWalls();
    const mule=this.gear.training.packmule?2:0;
    this.grenadeInventory={[this.loadout.grenade]:4+mule};this.activeGrenade=this.loadout.grenade;
    const ammoFor=u=>Object.entries(UNDERBARREL_AMMO).find(([flag])=>u[flag])?.[1]??Infinity;
    this.underbarrelAmmo=ammoFor(this.gear.underbarrel);
    this.shieldDeployed=false;this.swing=null;this.lastShot=-99;
    this.log=[];this.kills=0;this.captures=0;this.shots=0;this.buyoutCost=0;
    this.earnedCredits=0;this.route=[];this.nextBroadcast=0;this.missileAt=0;
    this.cooldowns={q:0,c:0,g:0,f:0,r:0,space:0,t:0,y:0,v:0,b:0,z:0,sever:0};
    this.trail=[];this.echoes=[];this.rHold=null;this.sever=null;this.severMarks=[];this.innerFrame=null;
    this.fireCD=0;this.charge=0;this.spin=0;this.wave=0;this.nextWave=18;this.lastDamage=-99;this.pulse=0;this.echoT=0;
    if(this.gear.shell){this.innerFrame=this.gear.chassis;this.gear.chassis=this.gear.shell;}
    const s=this.map.start;
    this.player={x:s.x,y:s.y,hp:100,maxHp:100,armor:this.gear.chassis.armor||0,maxArmor:this.gear.chassis.armor||0,r:this.gear.chassis.radius||10,aim:-.5,
          shield:this.gear.chassis.frontShield||0,maxShield:this.gear.chassis.frontShield||0,shieldHitAt:-99,cloak:0,invuln:0,slow:0,poison:0,blind:0,disguise:0,rhythm:0,still:0,quiet:0,hidden:false,jump:null,height:0,revived:false,adrenalUsed:false};
    this.cols=Math.ceil(this.map.w/CELL);this.rows=Math.ceil(this.map.h/CELL);this.seen=new Uint8Array(this.cols*this.rows);
    this.progress=0;this.objectiveComplete=false;this.upload=0;this.carrying=false;this.sabotaged=0;this.objectives=[];
    this.setupObjectives();this.spawnInitial();this.setupSupport();this.applyPrep(prep||{});
    this.route.push({x:this.player.x,y:this.player.y});
    this.message('Contract live.');this.message(contract.verb+'.');
    if(TECH_BY_ID[this.loadout.weapon].stats.heavy&&!this.caps.heavy)this.message('Heavy weapon is inoperable without an exoframe.');
  }
  get W(){return this.map.w;}
  get H(){return this.map.h;}
  get grenades(){return this.grenadeInventory[this.activeGrenade]||0;}
  set grenades(count){this.grenadeInventory[this.activeGrenade]=count;}
  get grenadeTotal(){return Object.values(this.grenadeInventory).reduce((sum,n)=>sum+n,0);}
  cycleGrenade() {
    const types=Object.keys(this.grenadeInventory).filter(id=>this.grenadeInventory[id]>0);
    if(!types.length){this.message('Grenade belt empty.');return;}
    this.activeGrenade=types[(types.indexOf(this.activeGrenade)+1)%types.length];
    this.gear.grenade={...TECH_BY_ID[this.activeGrenade].stats};
    this.message(`${TECH_BY_ID[this.activeGrenade].name} selected.`);
  }
  message(text){if(this.log[0]?.text===text&&this.time-this.log[0].time<1.5)return;this.log.unshift({text,time:this.time});this.log=this.log.slice(0,7);}
  setupObjectives() {
    const kind=this.contract.objective,pos=this.map.objectives[0];
    if(['vip','capture'].includes(kind))this.vip=this.spawnEnemy('vip',pos.x,pos.y,{objective:true});
    else if(kind==='rescue')this.hostage={...pos,hp:90,r:9,following:false,dead:false,name:'Analyst',path:[],navAt:0};
    else if(kind==='convoy')this.hostage={...this.map.roverStart,hp:160,r:14,following:true,dead:false,name:'Cargo rover',rover:true,path:[],navAt:0};
    else if(['hack','doubleHack'].includes(kind)) {
      this.objectives.push({...pos,type:'terminal',progress:0,done:false,r:18});
      if(kind==='doubleHack')this.objectives.push({...this.map.objectives[1],type:'terminal',progress:0,done:false,r:18});
    } else if(kind==='defend')this.objectives.push({...this.map.uplink,type:'uplink',progress:0,done:false,r:23,hp:240});
    else if(kind==='sabotage')this.objectives=this.map.objectives.map(p=>({...p,type:'reactor',hp:180,r:22,done:false}));
    else if(['courier','sample'].includes(kind))this.objectives.push({...pos,type:kind,r:15,done:false});
  }
  spawnEnemy(type,x,y,extra={}) {
    const base=ENEMIES[type];
    if(!base)throw new Error(`Unknown enemy type: ${type}`);
    // Threat above 5 hardens every hostile; the executive stays killable on capture jobs.
    const over=type==='vip'?0:Math.max(0,(this.contract.difficulty||1)-5),hp=Math.round(base.hp*(1+over*.12));
    const e={...base,type,x,y,hp,damage:base.damage*(1+over*.06),maxHp:hp,r:base.radius,angle:Math.PI,cd:this.random()*2,alert:0,stun:0,poison:0,burn:0,corroded:0,marked:0,dead:false,knocked:false,patrol:{x,y},path:[],navAt:0,...extra};
    this.enemies.push(e);return e;
  }
  freeNear(p,r=12) {
    for(let ring=0;ring<6;ring++)for(let i=0;i<8;i++) {
      const a=i/8*Math.PI*2,q={x:clamp(p.x+Math.cos(a)*ring*35,r,this.map.w-r),y:clamp(p.y+Math.sin(a)*ring*35,r,this.map.h-r)};
      if(!this.solid(q.x,q.y,r))return q;
    }
    return {...p};
  }
  spawnInitial() {
    const c=this.contract,m=this.map,diff=c.difficulty||1;
    const count=4+Math.min(diff,8)*2+Math.max(0,diff-8)+Math.round(m.w*m.h/900000),spots=[...m.patrol];
    const pool=c.enemies.filter(t=>ENEMIES[t]&&!ENEMIES[t].minion),types=pool.length?pool:['gunner'];
    for(let i=0;i<count&&spots.length;i++) {
      const spot=spots.splice(Math.floor(this.random()*spots.length),1)[0];
      const type=types[i%types.length],q=this.freeNear({x:spot.x+(this.random()-.5)*30,y:spot.y+(this.random()-.5)*30},ENEMIES[type].radius);
      this.spawnEnemy(type,q.x,q.y);
    }
    const guard=(type,p,dx,dy)=>{const q=this.freeNear({x:p.x+dx,y:p.y+dy},ENEMIES[type].radius);this.spawnEnemy(type,q.x,q.y);};
    if(c.armored&&!this.enemies.some(e=>e.type==='mech'))guard('mech',m.objectives[1],40,0);
    if(this.vip){guard('gunner',this.vip,-70,0);guard('shield',this.vip,0,70);}
    for(const o of this.objectives)if(o.type!=='uplink')guard(types[0],o,60,-50);
  }
  setupSupport() {
    const s=this.gear.support,p=this.player;
    if(s.drone)for(let i=0;i<(s.wing?3:1);i++)this.allies.push({x:p.x-20,y:p.y-20,r:6,hp:70,type:'drone',angle:0,cd:i*.2,orbit:i*2.1,interceptor:s.wing&&i===2});
    if(s.recon)for(let i=0;i<3;i++)this.allies.push({x:p.x,y:p.y,r:4,hp:999,type:'scout',orbit:i*2.1,cd:0});
  }
  // Preparation choices are applied after spawning so intel previews match the deployed mission.
  applyPrep(prep) {
    const s=this.gear.support,p=this.player,m=this.map,inside=q=>q&&Number.isFinite(q.x)&&Number.isFinite(q.y)?{x:clamp(q.x,40,m.w-40),y:clamp(q.y,40,m.h-40)}:null;
    this.prep={};
    if(s.satellite){const at=inside(prep.satellite)||{...m.objectives[0]};this.satCircle={...at,r:s.alwaysTime?420:340};this.prep.satellite=at;}
    if(s.exfil&&Number.isInteger(prep.exit)&&m.exits[prep.exit]){m.exit={...m.exits[prep.exit],r:43};this.prep.exit=prep.exit;}
    const pod=inside(prep.pod);
    if(s.dropPod&&pod&&podAllowed(m,pod,this.keyPoints())) {
      p.x=pod.x;p.y=pod.y;this.prep.pod=pod;
      for(const e of this.enemies)if(!e.dead&&dist(e,pod)<160){e.stun=3;e.alert=6;e.lastKnown={...pod};}
      for(const a of this.allies){a.x=pod.x;a.y=pod.y;}
      this.burst(pod.x,pod.y,160,'#e4ad6b');this.effects.push({x:pod.x,y:pod.y,r:160,life:.9,maxLife:.9,color:'#e4ad6b',pod:true});
      this.message('Drop pod landed. Nearby hostiles staggered.');
    }
    const cache=inside(prep.sentry);
    if(s.cache&&cache&&!this.solid(cache.x,cache.y,10)){this.allies.push({...cache,r:10,hp:120,type:'sentry',cd:0});this.prep.sentry=cache;}
    const salvo=inside(prep.salvo);
    if(s.salvo&&salvo){this.addField('strike',salvo.x,salvo.y,130,4,{damage:300});this.prep.salvo=salvo;}
    const grid=inside(prep.grid);
    if(s.gridCut&&grid){for(const e of this.enemies)if(e.robot&&dist(e,grid)<420)e.stun=25;this.prep.grid=grid;}
    const sniper=inside(prep.sniper);
    if(s.sniperTeam&&sniper){this.allies.push({...sniper,r:8,hp:999,type:'marksman',cd:1.5,angle:0});this.prep.sniper=sniper;}
  }
  keyPoints(){return [...this.objectives,...(this.vip?[this.vip]:[]),...(this.hostage?[this.hostage]:[])];}
  rebuildWalls() {
    const m=this.map,cols=Math.ceil(m.w/BUCKET),rows=Math.ceil(m.h/BUCKET);
    m.walls=m.walls.filter(w=>w.hp>0||!w.temp);
    this.buckets=Array.from({length:cols*rows},()=>[]);this.bucketCols=cols;this.bucketRows=rows;
    for(const w of m.walls) {
      if(w.hp<=0)continue;
      for(let y=clamp(Math.floor(w.y/BUCKET),0,rows-1);y<=clamp(Math.floor((w.y+w.h)/BUCKET),0,rows-1);y++)
        for(let x=clamp(Math.floor(w.x/BUCKET),0,cols-1);x<=clamp(Math.floor((w.x+w.w)/BUCKET),0,cols-1);x++)this.buckets[y*cols+x].push(w);
    }
    this.wallVersion++;
  }
  wallsIn(x0,y0,x1,y1) {
    const cols=this.bucketCols,rows=this.bucketRows,s=++this.stamp,out=[];
    const ax=clamp(Math.floor(Math.min(x0,x1)/BUCKET),0,cols-1),bx=clamp(Math.floor(Math.max(x0,x1)/BUCKET),0,cols-1);
    const ay=clamp(Math.floor(Math.min(y0,y1)/BUCKET),0,rows-1),by=clamp(Math.floor(Math.max(y0,y1)/BUCKET),0,rows-1);
    for(let y=ay;y<=by;y++)for(let x=ax;x<=bx;x++)for(const w of this.buckets[y*cols+x])if(w._s!==s){w._s=s;if(w.hp>0)out.push(w);}
    return out;
  }
  solid(x,y,r=0) {
    if(x<r||x>this.map.w-r||y<r||y>this.map.h-r)return true;
    return this.wallsIn(x-r,y-r,x+r,y+r).some(w=>rectContains(w,x,y,r));
  }
  los(a,b){return !this.wallsIn(a.x,a.y,b.x,b.y).some(w=>segmentRect(a.x,a.y,b.x,b.y,w));}
  rayWall(ax,ay,bx,by) {
    let best=null;
    for(const w of this.wallsIn(ax,ay,bx,by)){const t=segmentRectT(ax,ay,bx,by,w);if(t>=0&&(!best||t<best.t))best={t,wall:w};}
    return best;
  }
  move(entity,dx,dy,phase=false) {
    const r=entity.r||10,m=this.map;
    if(phase||this.solid(entity.x,entity.y,r)){entity.x=clamp(entity.x+dx,r,m.w-r);entity.y=clamp(entity.y+dy,r,m.h-r);return;}
    const steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/12));
    for(let i=0;i<steps;i++) {
      if(!this.solid(entity.x+dx/steps,entity.y,r))entity.x+=dx/steps;
      if(!this.solid(entity.x,entity.y+dy/steps,r))entity.y+=dy/steps;
    }
  }
  navigate(e,target,dt,speed) {
    const r=e.r||10;
    const direct=!this.wallsIn(e.x-r,e.y-r,target.x+r,target.y+r).some(w=>segmentRect(e.x,e.y,target.x,target.y,{x:w.x-r,y:w.y-r,w:w.w+2*r,h:w.h+2*r}))
      &&!(e.x<r||e.y<r);
    if(direct&&!this.solid(target.x,target.y,r)) {
      const a=angle(e,target);this.move(e,Math.cos(a)*speed*dt,Math.sin(a)*speed*dt);return;
    }
    if(this.time>=e.navAt||e.navVersion!==this.wallVersion){e.path=this.findPath(e,target);e.navAt=this.time+1+this.random()*.3;e.navVersion=this.wallVersion;}
    if(e.path.length){const p=e.path[0];if(dist(e,p)<18)e.path.shift();else {const a=angle(e,p);this.move(e,Math.cos(a)*speed*dt,Math.sin(a)*speed*dt);}}
  }
  navFor(r) {
    const pad=Math.max(8,Math.ceil(r/4)*4);
    let entry=this.navCache.get(pad);
    if(!entry||entry.version!==this.wallVersion){entry={version:this.wallVersion,nav:buildNav(this.map.walls,this.map.w,this.map.h,pad)};this.navCache.set(pad,entry);}
    return entry.nav;
  }
  findPath(start,end) {
    const nav=this.navFor(start.r||10),{cols,rows,blocked}=nav,origin=cellOf(nav,start);
    let goal=cellOf(nav,end);
    if(blocked[goal]) {
      const gx=goal%cols,gy=(goal-gx)/cols;let best=-1,bestD=Infinity;
      for(let dy=-5;dy<=5;dy++)for(let dx=-5;dx<=5;dx++) {
        const nx=gx+dx,ny=gy+dy;if(nx<0||ny<0||nx>=cols||ny>=rows)continue;
        const k=ny*cols+nx;if(!blocked[k]&&dx*dx+dy*dy<bestD){bestD=dx*dx+dy*dy;best=k;}
      }
      if(best<0)return [];goal=best;
    }
    const from=new Int32Array(cols*rows).fill(-1),queue=new Int32Array(cols*rows);
    from[origin]=origin;queue[0]=origin;let tail=1,found=origin===goal;
    for(let i=0;i<tail&&!found;i++) {
      const k=queue[i],x=k%cols,y=(k-x)/cols;
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]) {
        const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=cols||ny>=rows)continue;
        const n=ny*cols+nx;if(from[n]>=0||blocked[n])continue;
        if(dx&&dy&&(blocked[y*cols+nx]||blocked[ny*cols+x]))continue;
        from[n]=k;queue[tail++]=n;if(n===goal){found=true;break;}
      }
    }
    if(!found)return [];
    const path=[];let k=goal;
    while(k!==origin){path.push({x:(k%cols)*CELL+15,y:Math.floor(k/cols)*CELL+15});k=from[k];}
    return path.reverse();
  }
  jammed() {
    if(this.jamAt!==this.time){this.jamAt=this.time;this.jam=this.enemies.some(e=>!e.dead&&e.jammer&&!e.stun&&dist(e,this.player)<260);}
    return this.jam;
  }
  smokeAt(p){return this.fields.some(f=>f.type==='smoke'&&dist(f,p)<f.r);}
  visible(e) {
    const o=this.gear.optics,p=this.player,d=dist(p,e);
    if(this.gear.cap.panopticon&&!e.dead)return true;
    if(e.tracked&&!e.dead||e.marked>0)return true;
    if(e.ninja&&!e.dead&&d>110&&!(o.thermal&&d<230))return false;
    if(o.map&&e.type==='wall')return true;
    const blind=p.blind>0;
    if(!blind&&this.satCircle&&!this.jammed()&&dist(e,this.satCircle)<this.satCircle.r)return true;
    for(const f of this.fields)if(f.type==='camera'&&dist(f,e)<f.r)return true;
    if((o.network||this.gear.training.command)&&this.allies.some(a=>!a.dead&&dist(a,e)<210&&this.los(a,e)))return true;
    if(this.gear.support.recon&&!this.jammed()&&this.allies.some(a=>a.type==='scout'&&dist(a,e)<180))return true;
    if(!blind&&(o.xray&&d<330||o.thermal&&!e.robot&&d<230||o.radar&&e.moving&&d<380))return true;
    if(e.cloak&&d>100&&!o.thermal&&!o.xray&&!o.classify)return false;
    const range=blind?120:this.contract.time==='NIGHT'&&!o.night?190:440;
    if(d>range||!this.los(p,e))return false;
    if(d<85||o.omni)return true;
    return Math.abs(wrap(angle(p,e)-p.aim))<(o.wide?Math.PI*2/3:Math.PI/3);
  }
  addField(type,x,y,r,duration,extra={}){const f={type,x,y,r,life:duration,maxLife:duration,tick:0,...extra};this.fields.push(f);return f;}
  addTempWall(rect,life,{breakable=true,hp=120,kind='foam'}={}) {
    const wall={x:Math.round(rect.x),y:Math.round(rect.y),w:Math.round(rect.w),h:Math.round(rect.h),hp,breakable,temp:true,life,kind,round:null,tint:0,id:`t${this.time.toFixed(2)}${this.map.walls.length}`};
    this.map.walls.push(wall);this.rebuildWalls();return wall;
  }
  damageWall(w,amount) {
    if(!w.breakable||w.hp<=0)return;
    w.hp-=amount;
    if(w.hp<=0){w.hp=0;this.rebuildWalls();this.burst(w.x+w.w/2,w.y+w.h/2,40,'#d6ef68');if(!w.temp)this.message('Light cover destroyed.');}
  }
  burst(x,y,r,color='#d6ef68') {
    this.effects.push({x,y,r,life:.5,maxLife:.5,color});
    for(let i=0;i<(r>50?12:3);i++) {
      const a=this.random()*Math.PI*2,speed=40+this.random()*Math.min(240,r*3);
      this.particles.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,life:.25+this.random()*.45,color});
    }
    if(this.particles.length>260)this.particles=this.particles.slice(-200);
  }
  shoot(source,target,stats,team='player') {
    const a=angle(source,target),pellets=stats.pellets||1;
    for(let i=0;i<pellets;i++) {
      const spread=pellets>1?(i/(pellets-1)-.5)*stats.spread*2:(this.random()-.5)*2*(stats.spread||0);
      const theta=a+spread,speed=(stats.speed||600)*(stats.speedMult||1);
      if(stats.laser&&team!=='enemy'){this.beam(source,theta,stats,team);continue;}
      const life=(stats.range||800)/speed;
      this.bullets.push({...stats,x:source.x+Math.cos(theta)*((source.r||10)+5),y:source.y+Math.sin(theta)*((source.r||10)+5),vx:Math.cos(theta)*speed,vy:Math.sin(theta)*speed,
        life,maxLife:life,team,damage:(stats.damage||20)*(stats.damageMult||1),r:stats.charge?7:stats.acid?5:stats.returning?6:stats.rocket||stats.explosive?5:stats.napalm?4:2,bounce:stats.bounce||0,hit:new Set()});
    }
    if(team==='player') {
      const p=this.player;if(!stats.echo){this.lastShot=this.time;p.disguise=0;p.quiet=0;}
      if(!this.gear.gadget.silent&&!stats.tranq) {
        this.burst(source.x,source.y,15,'#fff0a8');
        for(const e of this.enemies)if(!e.dead&&dist(source,e)<450){e.alert=12;e.lastKnown={x:source.x,y:source.y};}
      }
    }
  }
  beam(source,theta,stats,team='player') {
    const range=stats.range||800,ax=source.x+Math.cos(theta)*((source.r||10)+4),ay=source.y+Math.sin(theta)*((source.r||10)+4);
    let bx=ax+Math.cos(theta)*range,by=ay+Math.sin(theta)*range,wall=null;
    if(!stats.wall){const hit=this.rayWall(ax,ay,bx,by);if(hit){bx=ax+(bx-ax)*hit.t;by=ay+(by-ay)*hit.t;wall=hit.wall;}}
    const damage=(stats.damage||20)*(stats.damageMult||1),b={...stats,damage,team,source:stats.source||this.player,hit:new Set()};
    const targets=[...this.enemies.filter(e=>!e.dead&&segmentCircle(ax,ay,bx,by,e.x,e.y,e.r+2)),...this.objectives.filter(o=>o.type==='reactor'&&!o.done&&segmentCircle(ax,ay,bx,by,o.x,o.y,o.r))]
      .sort((m,n)=>Math.hypot(m.x-ax,m.y-ay)-Math.hypot(n.x-ax,n.y-ay));
    for(const t of targets) {
      if(t.type==='reactor')this.damageObjective(t,damage,b);else this.bulletHit(b,t);
      if(!stats.pierce){bx=t.x;by=t.y;wall=null;break;}
    }
    if(wall&&stats.cutter)this.damageWall(wall,damage*1.4);
    if(wall&&team==='player')this.wallImpact(b,bx,by);
    this.effects.push({x:ax,y:ay,x2:bx,y2:by,life:.09,maxLife:.09,color:stats.cutter?'#ff9a4d':'#ff5f8f',beam:true,width:stats.cutter?4:2});
  }
  bulletHit(b,e) {
    const from=b.source||this.player;
    if(e.deflect&&!e.stun&&!b.explosive&&!b.melee&&Math.abs(wrap(angle(e,from)-e.angle))<1.2) {
      const a=angle(e,from),speed=520;
      this.bullets.push({x:e.x+Math.cos(a)*(e.r+4),y:e.y+Math.sin(a)*(e.r+4),vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,life:1.4,maxLife:1.4,team:'enemy',damage:Math.min(40,b.damage*.6),r:2,bounce:0,hit:new Set(),source:e});
      this.effects.push({x:e.x,y:e.y,r:e.r+10,life:.2,maxLife:.2,color:'#ffffff',ring:true});e.alert=15;e.lastKnown={x:from.x,y:from.y};
      return;
    }
    if(b.explosive)this.explode(e.x,e.y,100,b.damage,b);
    else this.damageEnemy(e,b.damage,b,b.source||this.player);
    if(b.blastRound)this.explode(e.x,e.y,50,b.damage*.6,{blast:true,explosive:true,nonlethal:b.nonlethal});
    if(b.acid)this.addField('acid',e.x,e.y,45,4,{nonlethal:b.nonlethal});
    if(b.fire)this.addField('fire',e.x,e.y,40,3,{nonlethal:b.nonlethal});
    if(b.cryo)this.fields=this.fields.filter(f=>f.type!=='fire'||dist(f,e)>100);
    if(b.graviton)this.addField('gravity',e.x,e.y,110,1);
    if(b.track)e.tracked=true;
    if(b.tranq&&!e.robot&&!e.dead&&!e.tranq){e.tranq=3;this.message(`${e.name} darted. Unconscious in three seconds.`);}
    if(b.pull&&!e.dead) {
      const p=this.player,a=angle(e,p),length=Math.max(0,dist(e,p)-(e.r+p.r+16));
      this.effects.push({x:p.x,y:p.y,x2:e.x,y2:e.y,life:.3,maxLife:.3,color:'#e4ad6b'});
      this.move(e,Math.cos(a)*length,Math.sin(a)*length);e.stun=Math.max(e.stun,.6);
    }
  }
  damageEnemy(e,damage,stats={},source=this.player) {
    if(e.dead)return;
    if(e.ninja&&!stats.melee&&!stats.tick&&!stats.aoe&&!e.stun&&this.random()<.3) {
      const a=angle(source,e)+(this.random()<.5?1.6:-1.6);this.move(e,Math.cos(a)*30,Math.sin(a)*30);
      this.burst(e.x,e.y,14,e.color);e.alert=15;e.lastKnown={x:source.x,y:source.y};return;
    }
    if(stats.emp) {if(e.robot){damage*=3;e.stun=Math.max(e.stun,4);}else if(stats.robotOnly){damage=0;}else {e.stun=Math.max(e.stun,1.2);damage*=.6;}}
    if(e.aegisT>0&&!stats.emp)damage*=.3;
    const back=Math.abs(wrap(angle(e,source)-e.angle))>Math.PI*.6;
    const bypass=stats.antiArmor||stats.acid||stats.emp||(this.gear.training.flank&&back);
    if(e.armor&&!bypass&&e.corroded<=0)damage*=.25;
    if(e.shield&&!bypass&&!e.stun&&!back)damage*=.12;
    if(this.gear.training.ambush&&!e.alert&&!e.robot&&source===this.player) {damage=e.hp+1;stats={...stats,nonlethal:true};}
    e.hp-=damage;e.alert=15;e.lastKnown={x:source.x,y:source.y};e.marked=stats.mark?10:Math.max(e.marked||0,1);
    if(damage>0&&!stats.tick)e.needsSignal=true;
    if(damage>0&&stats.satellite&&this.satCircle)e.avoidZone={...this.satCircle,until:this.time+10};
    if(stats.fire&&!stats.tick){e.burn=4;e.burnNonlethal=!!stats.nonlethal;}
    if(stats.acid&&!stats.tick){e.poison=6;e.corroded=8;e.infection=stats.spreadInfection;e.poisonNonlethal=!!stats.nonlethal;}
    if(stats.cryo){e.stun=3;e.burn=0;}
    if(stats.knockback){const a=angle(source,e);this.move(e,Math.cos(a)*stats.knockback,Math.sin(a)*stats.knockback);}
    if(stats.leech){if(e.robot)this.player.armor=Math.min(this.player.maxArmor,this.player.armor+6);else this.player.hp=Math.min(100,this.player.hp+5);}
    if(stats.chain&&!stats.chained) {
      const targets=this.enemies.filter(o=>o!==e&&!o.dead&&dist(o,e)<130).slice(0,3);
      for(const o of targets){this.damageEnemy(o,damage*.55,{...stats,chained:true},e);this.effects.push({x:e.x,y:e.y,x2:o.x,y2:o.y,life:.25,maxLife:.25,color:'#71d9d6'});}
    }
    if(e.hp<=0)this.neutralize(e,!!stats.nonlethal);
  }
  neutralize(e,knocked) {
    if(e.dead)return;
    e.dead=true;e.knocked=knocked;e.charging=null;e.aiming=0;
    if(!e.recorded) {
      e.recorded=true;
      if(!this.simulation)this.onDefeat({type:e.type,knocked:!!knocked});
      const economy=this.gear.economy;
      this.earnedCredits+=(economy.livestream?25+(economy.sponsorship?10:0):0)+(knocked&&economy.humaneBounty?30:0)+(e.robot&&economy.scrapBroker?20:0)+(e.elite&&economy.eliteBounty?60:0);
    }
    if(knocked&&this.gear.training.combatTriage)this.player.hp=Math.min(this.player.maxHp,this.player.hp+8);
    if(knocked){this.captures++;if(!e.minion)this.message(`${e.name} incapacitated.`);}
    else {this.kills++;if(!e.minion)this.message(`${e.name} neutralized.`);if(this.gear.training.rhythm)this.player.rhythm=3;}
    if(e===this.vip) {
      if(this.contract.objective==='capture') {
        if(!knocked){this.finish(false,'The executive was killed. Contract required a live acquisition.');return;}
        this.message('Executive secured. Approach and hold E to collect.');
      }else {this.objectiveComplete=true;this.message('Executive terminated. Extract.');}
    }
    if(this.gear.chassis.symbiote&&!e.minion)this.pickups.push({x:e.x,y:e.y,type:'health'});
    if(this.gear.training.sapper&&e.robot&&!e.minion)this.addField('mine',e.x,e.y,65,999);
    this.burst(e.x,e.y,25,e.color);
  }
  knockOut(e){if(!e.dead&&!e.robot)this.neutralize(e,true);}
  damagePlayer(damage,source,{rocket=false}={}) {
    const p=this.player,c=this.gear.chassis;
    if(p.invuln>0||p.jump||this.fields.some(f=>f.type==='dome'&&dist(p,f)<f.r))return;
    if(rocket&&c.reactive)damage*=.5;
    const frontal=source&&Math.abs(wrap(angle(p,source)-p.aim))<Math.PI/3;
    if(frontal&&this.shieldDeployed){this.burst(p.x,p.y,22,'#71d9d6');return;}
    if(frontal&&p.shield>0) {
      const soaked=Math.min(p.shield,damage);p.shield-=soaked;damage-=soaked;p.shieldHitAt=this.time;
      this.burst(p.x,p.y,22,'#71d9d6');
      if(p.shield<=0){this.burst(p.x,p.y,45,'#9ff0ec');this.message('Frontal shield collapsed. Recharging after six quiet seconds.');}
      if(damage<=0)return;
    }
    if(c.reflect&&source?.hp!==undefined&&this.pulse<=0){this.pulse=2;this.damageEnemy(source,damage*2,{antiArmor:true});this.burst(p.x,p.y,28,'#71d9d6');return;}
    if(this.innerFrame) {
      p.armor-=damage;this.lastDamage=this.time;p.cloak=0;p.quiet=0;this.burst(p.x,p.y,18,'#ffd36a');
      if(p.armor<=0)this.eject();
      return;
    }
    const absorbed=Math.min(p.armor,damage);p.armor-=absorbed;p.hp-=damage-absorbed;this.lastDamage=this.time;p.cloak=0;p.quiet=0;
    this.burst(p.x,p.y,18,'#f08270');
    if(this.gear.training.adrenal&&p.hp<30&&!p.adrenalUsed){p.adrenalUsed=true;p.invuln=5;this.slowTime=5;this.message('Adrenal protocol: five seconds borrowed.');}
    if(p.hp<=0) {
      if(c.revive&&!p.revived){p.revived=true;p.hp=60;p.invuln=3;this.message('Trauma harness restarted your heart.');}
      else if(this.gear.cap.cortical&&!this.corticalUsed&&this.corticalTarget(p,600)){this.corticalUsed=true;this.mindJump(this.corticalTarget(p,600),'Body lost. Relay caught your mind in a new host.');}
      else this.finish(false,'Operator lost. Corporate assets remain unrecovered.');
    }
  }
  eject() {
    const p=this.player,inner=this.innerFrame;
    this.innerFrame=null;this.gear.chassis=inner;
    this.explode(p.x,p.y,150,120,{blast:true,breach:true,explosive:true});
    this.effects.push({x:p.x,y:p.y,r:150,life:.6,maxLife:.6,color:'#ffd36a',ring:true});
    p.maxArmor=inner.armor||0;p.armor=p.maxArmor;p.maxShield=inner.frontShield||0;p.shield=Math.min(p.shield,p.maxShield);p.r=inner.radius||10;p.invuln=Math.max(p.invuln,.6);
    this.soundEvents.push('explosion');this.message('Outer frame breached and jettisoned. Inner frame online.');
  }
  corticalTarget(near,range=450) {
    const p=this.player;
    return this.enemies.filter(e=>!e.dead&&!e.robot&&!e.elite&&!e.objective&&e!==this.vip&&!e.minion&&dist(e,near)<(near===p?range:150)&&dist(e,p)<range&&this.visible(e))
      .sort((a,b)=>dist(a,near)-dist(b,near))[0]||null;
  }
  mindJump(host,text) {
    const p=this.player,from={x:p.x,y:p.y};
    this.addField('decoy',from.x,from.y,30,4);
    p.x=host.x;p.y=host.y;this.neutralize(host,true);
    p.hp=100;p.poison=0;p.slow=0;p.invuln=Math.max(p.invuln,.8);
    this.effects.push({x:from.x,y:from.y,x2:p.x,y2:p.y,life:.5,maxLife:.5,color:'#c08cff',width:3});
    this.effects.push({x:p.x,y:p.y,r:40,life:.5,maxLife:.5,color:'#c08cff',ring:true});
    this.message(text);
  }
  meleeHitPlayer(e) {
    const p=this.player;
    e.swing={t:.22,angle:angle(e,p)};
    this.damagePlayer(e.damage,e);
    if(this.gear.chassis.reactive&&!e.dead) {
      const a=angle(p,e);this.move(e,Math.cos(a)*90,Math.sin(a)*90);e.stun=Math.max(e.stun,2);
      this.damageEnemy(e,25,{antiArmor:true,melee:true});this.burst(p.x,p.y,40,'#e4ad6b');
    }
  }
  empPlayer() {
    for(const k of ['q','f','space','t'])this.cooldowns[k]=Math.max(this.cooldowns[k],4);
    const p=this.player;p.cloak=0;p.disguise=0;p.quiet=0;
    this.burst(p.x,p.y,30,'#5fb8ff');this.message('EMP hit: devices rebooting for four seconds.');
  }
  explode(x,y,r,damage,stats={},team='player') {
    this.burst(x,y,r,stats.emp?'#71d9d6':'#e4ad6b');
    if(team==='enemy') {
      if(dist({x,y},this.player)<r)this.damagePlayer(damage,stats.source,{rocket:!!stats.rocket});
      if(this.hostage&&!this.hostage.dead&&dist({x,y},this.hostage)<r)this.damageHostage(damage);
      for(const a of this.allies)if(!a.dead&&a.type!=='scout'&&a.type!=='marksman'&&dist(a,{x,y})<r)a.hp-=damage;
      return;
    }
    const s={...stats,aoe:true};
    for(const e of this.enemies)if(!e.dead&&dist({x,y},e)<r)this.damageEnemy(e,damage,s,{x,y});
    if(stats.breach||stats.blast||stats.explosive) {
      for(const wall of this.wallsIn(x-r,y-r,x+r,y+r))if(wall.breakable&&rectContains(wall,x,y,r))this.damageWall(wall,damage*2);
      for(const o of this.objectives)if(o.type==='reactor'&&!o.done&&dist({x,y},o)<r+o.r)this.damageObjective(o,damage,stats);
    }
  }
  damageObjective(o,damage,stats) {
    if(o.done)return;
    if(!(stats.breach||stats.wall||stats.explosive||stats.cutter)){this.message('Reactor plating rejects ordinary ammunition. Bring demolition.');return;}
    o.hp-=damage;
    if(o.hp<=0){o.done=true;this.sabotaged++;this.burst(o.x,o.y,85,'#e4ad6b');this.message('Reactor permanently decommissioned.');}
  }
  damageHostage(amount) {
    const h=this.hostage;
    if(!h||h.dead)return;
    if(this.gear.training.guardian&&this.player.armor>0&&dist(h,this.player)<140)return;
    h.hp-=amount*(this.gear.training.escort?.5:1);
    if(h.hp<=0){h.dead=true;this.finish(false,`${h.name} destroyed. The asset had to survive.`);}
  }
  meleeStrike(target) {
    const p=this.player,m=this.gear.melee,t=this.gear.training,a=angle(p,target);
    const reach=(m.reach||55)+(m.reachBonus?30:0),arc=m.arc||.6,kind=m.kind||'fist',quick=m.reachBonus?.6:1;
    const inArc=e=>!e.dead&&dist(p,e)<reach+e.r&&(arc>=Math.PI||Math.abs(wrap(angle(p,e)-a))<arc+.25)&&this.los(p,e);
    const recruitable=t.recruit&&this.enemies.find(e=>!e.dead&&!e.robot&&e.stun>0&&dist(p,e)<reach);
    if(recruitable){recruitable.dead=true;recruitable.knocked=true;this.allies.push({...recruitable,dead:false,type:'recruit',cd:0});this.message('Hostile recruited.');this.cooldowns.r=.9;this.swing={t:0,dur:.28,angle:a,kind:'fist',reach,arc};return;}
    let targets=this.enemies.filter(inArc).sort((x,y)=>dist(x,p)-dist(y,p));
    if(kind==='fist') {
      const enemy=this.enemies.filter(e=>!e.dead&&dist(p,e)<reach).sort((x,y)=>dist(x,p)-dist(y,p))[0];
      if(!enemy){this.message('No target in melee reach.');this.cooldowns.r=.4;return;}
      const back=m.backstab&&!enemy.alert&&Math.abs(wrap(angle(enemy,p)-enemy.angle))>Math.PI*.6;
      if(enemy.robot&&t.empMelee)this.damageEnemy(enemy,back?999:100,{emp:true,nonlethal:true,melee:true});
      else if(t.cqc&&!enemy.robot)this.damageEnemy(enemy,back||enemy.stun>0?300:85,{nonlethal:true,antiArmor:back||enemy.stun>0,melee:true});
      else {this.message('No compatible takedown capability equipped.');return;}
      p.cloak=0;this.cooldowns.r=.9*quick;this.swing={t:0,dur:.22,angle:angle(p,enemy),kind,reach,arc};this.soundEvents.push('melee');return;
    }
    if(kind==='mantis') {
      const prey=this.enemies.filter(e=>!e.dead&&dist(p,e)<reach&&Math.abs(wrap(angle(p,e)-a))<.8&&this.los(p,e)).sort((x,y)=>dist(x,p)-dist(y,p))[0];
      if(prey){const d=Math.max(0,dist(p,prey)-p.r-prey.r-4),b=angle(p,prey);for(let i=0;i<10;i++)this.move(p,Math.cos(b)*d/10,Math.sin(b)*d/10);p.invuln=Math.max(p.invuln,.25);targets=[prey];}
      else targets=[];
    }
    if(kind==='wire') {
      const ex=p.x+Math.cos(a)*reach,ey=p.y+Math.sin(a)*reach,hit=this.rayWall(p.x,p.y,ex,ey),len=hit?reach*hit.t:reach;
      targets=this.enemies.filter(e=>!e.dead&&segmentCircle(p.x,p.y,p.x+Math.cos(a)*len,p.y+Math.sin(a)*len,e.x,e.y,e.r+4));
    }
    if(kind==='hammer')for(const w of this.wallsIn(p.x-reach,p.y-reach,p.x+reach,p.y+reach))if(w.breakable&&rectContains(w,p.x,p.y,reach))this.damageWall(w,400);
    if(['baton','thunder'].includes(kind))targets=targets.slice(0,1);
    const stats={melee:true,nonlethal:!!m.nonlethal,antiArmor:!!m.antiArmor,emp:!!m.emp,knockback:m.knockback||0};
    for(const e of targets) {
      const back=m.backstab&&!e.alert&&Math.abs(wrap(angle(e,p)-e.angle))>Math.PI*.6;
      this.damageEnemy(e,back?e.hp+999:m.damage||40,{...stats,antiArmor:stats.antiArmor||back,emp:stats.emp&&!back});
      if(m.stun&&!e.dead)e.stun=Math.max(e.stun,m.stun);
      if(kind==='thunder')for(const o of this.enemies.filter(o=>o!==e&&!o.dead&&dist(o,e)<170).slice(0,5)) {
        this.damageEnemy(o,m.damage*.7,{emp:true,melee:true},e);this.effects.push({x:e.x,y:e.y,x2:o.x,y2:o.y,life:.3,maxLife:.3,color:'#5fb8ff',bolt:true});
      }
    }
    if(m.parry)for(const b of this.bullets)if(b.team==='enemy'&&b.life>0&&dist(p,b)<reach+25&&Math.abs(wrap(angle(p,b)-a))<arc+.5) {
      b.team='player';b.vx*=-1.5;b.vy*=-1.5;b.damage*=1.5;b.source=p;b.hit=new Set();b.life=Math.max(b.life,.8);this.burst(b.x,b.y,10,'#ffffff');
    }
    p.cloak=0;p.disguise=0;this.cooldowns.r=(m.cooldown||.9)*quick;
    this.swing={t:0,dur:kind==='hammer'?.36:.28,angle:a,kind,reach:kind==='wire'?reach:reach,arc};this.soundEvents.push('melee');
    if(!targets.length&&kind!=='hammer')this.message('Swing connects with nothing.');
  }
  leap(target) {
    const p=this.player,a=angle(p,target),length=Math.min(260,dist(p,target));
    let tx=p.x+Math.cos(a)*length,ty=p.y+Math.sin(a)*length;
    for(let k=0;k<12&&this.solid(tx,ty,p.r);k++){tx-=Math.cos(a)*20;ty-=Math.sin(a)*20;}
    if(this.solid(tx,ty,p.r)){this.message('No landing zone.');return false;}
    p.jump={t:0,dur:.55,sx:p.x,sy:p.y,tx,ty};this.cooldowns.space=4;p.cloak=0;return true;
  }
  land() {
    const p=this.player;p.jump=null;p.height=0;
    for(const e of this.enemies)if(!e.dead&&dist(e,p)<110){e.stun=Math.max(e.stun,1.6);this.damageEnemy(e,15,{melee:true,aoe:true});}
    this.burst(p.x,p.y,110,'#e4ad6b');this.soundEvents.push('explosion');
  }
  activate(key,input) {
    if(key==='y'&&this.gunDrone&&!this.result){this.recallDrone();return;}
    if(this.cooldowns[key]>0||this.result||this.player.jump)return;
    const p=this.player,g=this.gear.gadget,c=this.gear.chassis,s=this.gear.support,t=this.gear.training,m=this.map;
    const target={x:clamp(input.x,10,m.w-10),y:clamp(input.y,10,m.h-10)};
    if(key==='r')this.meleeStrike(target);
    if(key==='space') {
      const a=angle(p,target);let length=0,phase=false;
      if(c.jump){this.leap(target);return;}
      if(c.blink){length=230;phase=true;this.cooldowns.space=6;}
      else if(c.phaseDash){length=165;phase=true;this.addField('decoy',p.x,p.y,15,6);this.cooldowns.space=5;}
      else if(c.dome){this.addField('dome',p.x,p.y,100,5);this.cooldowns.space=15;}
      else if(t.roll||c.dash){length=100;p.invuln=t.roll?.65:.15;this.cooldowns.space=2.5;}
      else {this.message('Equip a mobility chassis or combat evasion for Space.');return;}
      if(length){if(phase){const x=p.x+Math.cos(a)*length,y=p.y+Math.sin(a)*length;if(!this.solid(x,y,p.r))this.move(p,Math.cos(a)*length,Math.sin(a)*length,true);else this.message('Destination obstructed.');}
        else for(let i=0;i<10;i++)this.move(p,Math.cos(a)*length/10,Math.sin(a)*length/10);}
      this.burst(p.x,p.y,35,'#71d9d6');
    }
    if(key==='q')this.useGadget(target);
    if(['c','v','b','z','y'].includes(key)){this.capstone(key,target);return;}
    if(key==='g') {
      if(!this.grenades){this.message('No grenades of this type remaining. Press X to switch.');this.cooldowns.g=.5;return;}
      this.grenades--;this.cooldowns.g=1.2;
      this.throwGrenade(this.activeGrenade,target);
      this.message(`${TECH_BY_ID[this.activeGrenade].name} thrown.`);
    }
    if(key==='t')this.useUnderbarrel(target);
    if(key==='f') {
      if(t.command){for(const a of this.allies)a.order={...target};this.message('Friendly assets ordered to cursor.');}
      if(this.jammed()){this.message('Support link jammed.');this.cooldowns.f=1;return;}
      if(s.turret){if(this.allies.filter(a=>a.type==='sentry'&&!a.dead).length>=2){this.message('Two sentry assets already deployed.');return;}this.allies.push({x:p.x,y:p.y,r:10,hp:120,type:'sentry',cd:0});this.cooldowns.f=18;this.message('Sentry delivered.');}
      else if(s.supply){this.pickups.push({x:p.x+20,y:p.y,type:'supply'});this.cooldowns.f=30;this.message('Supply pod delivered.');}
      else if(s.airstrike){for(let i=0;i<(s.barrage?3:1);i++)this.addField('strike',clamp(target.x+(i-1)*90*(s.barrage?1:0),0,m.w),target.y,110,1.5+i*.65,{damage:240});this.cooldowns.f=s.barrage?35:25;this.message('Orbital strike designated. Clear impact area.');}
      else if(s.evac&&!this.evacUsed){m.exit={x:p.x,y:p.y,r:43};this.evacUsed=true;this.cooldowns.f=999;this.message('Extraction relocated. Complete the objective, then hold E.');}
      else if(!t.command){this.message('Equipped support is passive.');this.cooldowns.f=1;}
      else this.cooldowns.f=1;
    }
  }
  capstone(key,target) {
    const p=this.player,cap=this.gear.cap;
    const need={c:['cortical','Cortical relay'],v:['hangfire','Hangfire rounds'],b:['takeover','Hostile takeover'],z:['dejavu','Déjà vu protocol'],y:['gravsled','Grav-sled receiver']}[key];
    if(!cap[need[0]]){this.message(`Requires the ${need[1]} capstone.`);this.cooldowns[key]=.5;return;}
    if(key==='c') {
      const host=this.corticalTarget(target);
      if(!host){this.message('No human host near the cursor (visible, within 450 units, no elites or robots).');this.cooldowns.c=.5;return;}
      this.mindJump(host,`Mind transferred into ${host.name}. Your old body is a decoy now.`);this.cooldowns.c=25;
    }
    if(key==='v') {
      const hung=this.bullets.filter(b=>b.hung);
      if(!hung.length){this.message('No rounds hanging in the air.');this.cooldowns.v=.3;return;}
      for(const b of hung) {
        const a=angle(b,target),speed=b.hungSpeed||700;
        b.hung=false;b.released=true;b.vx=Math.cos(a)*speed;b.vy=Math.sin(a)*speed;b.life=b.maxLife=1.6;b.hit=new Set();
        this.effects.push({x:b.x,y:b.y,r:10,life:.25,maxLife:.25,color:'#ffd36a',ring:true});
      }
      this.cooldowns.v=.5;this.soundEvents.push('shot');this.message(`${hung.length} hanging rounds released.`);
    }
    if(key==='b') {
      if(this.jammed()){this.message('Payment network jammed.');this.cooldowns.b=1;return;}
      const bought=this.enemies.filter(e=>!e.dead&&!e.elite&&!e.objective&&e!==this.vip&&!e.minion&&dist(e,target)<240);
      if(!bought.length){this.message('No regular hostiles within 240 units of the cursor.');this.cooldowns.b=.5;return;}
      for(const e of bought){e.dead=true;e.knocked=true;this.allies.push({...e,dead:false,type:'jacked',hired:true,cd:0,alert:0,charging:null,aiming:0});this.effects.push({x:e.x,y:e.y,r:22,life:.6,maxLife:.6,color:'#ffd36a',ring:true});}
      this.buyoutCost+=60*bought.length;this.cooldowns.b=60;
      this.effects.push({x:target.x,y:target.y,r:240,life:.7,maxLife:.7,color:'#ffd36a',ring:true});
      this.message(`${bought.length} contract${bought.length>1?'s':''} bought out for ₡${60*bought.length}. They work for you now.`);
    }
    if(key==='z') {
      const goal=this.time-3,past=this.trail.reduce((best,h)=>!best||Math.abs(h.t-goal)<Math.abs(best.t-goal)?h:best,null);
      if(!past){this.message('Nothing to rewind to yet.');return;}
      this.effects.push({x:p.x,y:p.y,x2:past.x,y2:past.y,life:.5,maxLife:.5,color:'#9fe8ff'});
      p.x=past.x;p.y=past.y;p.hp=Math.max(p.hp,past.hp);p.armor=Math.max(p.armor,Math.min(p.maxArmor,past.armor));p.jump=null;p.height=0;
      this.effects.push({x:p.x,y:p.y,r:45,life:.5,maxLife:.5,color:'#9fe8ff',ring:true});
      this.trail=this.trail.filter(h=>h.t<=past.t);this.cooldowns.z=18;this.message('Déjà vu: three seconds undone.');
    }
    if(key==='y') {
      const spot=dist(p,target)<300&&!this.solid(target.x,target.y,8)&&this.los(p,target)?target:{x:p.x,y:p.y};
      this.gunDrone={x:spot.x,y:spot.y,r:8,hp:150,maxHp:150,type:'gundrone',life:15,cd:0,weapon:{...this.gear.weapon,...this.gear.ammo}};
      this.allies.push(this.gunDrone);this.cooldowns.y=20;
      this.effects.push({x:p.x,y:p.y,x2:spot.x,y2:spot.y,life:.3,maxLife:.3,color:'#ffd36a'});
      this.message('Primary launched on the grav-sled. Sidearm drawn.');
    }
  }
  recallDrone() {
    const d=this.gunDrone;this.gunDrone=null;
    if(d){d.dead=true;this.effects.push({x:d.x,y:d.y,x2:this.player.x,y2:this.player.y,life:.3,maxLife:.3,color:'#ffd36a'});}
    this.message('Primary back in hand.');
  }
  useGadget(target,g=this.gear.gadget,key='q') {
    const p=this.player;
    if(this.jammed()){this.message('Device jammed. Destroy the nearby jammer.');this.cooldowns[key]=1;return;}
    if(g.cloak){p.cloak=6;this.cooldowns[key]=18;this.message('Cloak active. Firing breaks concealment.');}
    else if(g.breach){this.explode(p.x,p.y,150,160,{breach:true});this.cooldowns[key]=8;}
    else if(g.decoy){this.addField('decoy',target.x,target.y,15,10);this.cooldowns[key]=15;}
    else if(g.grapple){const a=angle(p,target),length=Math.min(260,dist(p,target));for(let i=0;i<20;i++)this.move(p,Math.cos(a)*length/20,Math.sin(a)*length/20);this.cooldowns[key]=6;}
    else if(g.medkit){p.hp=Math.min(100,p.hp+55);p.poison=0;p.slow=0;this.cooldowns[key]=24;this.message('Autodoc administered.');}
    else if(g.timewarp){this.slowTime=6;this.cooldowns[key]=20;this.message('Reflex accelerator online.');}
    else if(g.portal){if(!this.anchor){this.anchor={x:p.x,y:p.y};this.message('Transit anchor placed.');this.cooldowns[key]=1;}else{p.x=this.anchor.x;p.y=this.anchor.y;this.anchor=null;this.cooldowns[key]=12;this.burst(p.x,p.y,60,'#71d9d6');}}
    else if(g.convert||g.instant){const e=this.enemies.filter(e=>!e.dead&&e.robot&&dist(p,e)<220).sort((a,b)=>dist(a,p)-dist(b,p))[0];if(e){e.dead=true;this.allies.push({...e,dead:false,type:'converted',cd:0});this.cooldowns[key]=20;this.message('Machine reassigned to your payroll.');}else{this.message('No robot in conversion range (220).');this.cooldowns[key]=1;}}
    else if(g.scanner){let n=0;for(const e of this.enemies)if(!e.dead&&dist(p,e)<900){e.marked=Math.max(e.marked,5);n++;}this.effects.push({x:p.x,y:p.y,r:900,life:.8,maxLife:.8,color:'#5fb8ff',ring:true});this.cooldowns[key]=12;this.message(`Ping: ${n} contacts tagged.`);}
    else if(g.barrier) {
      const a=p.aim,cx=p.x+Math.cos(a)*48,cy=p.y+Math.sin(a)*48,vertical=Math.abs(Math.cos(a))>Math.abs(Math.sin(a));
      this.addTempWall(vertical?{x:cx-7,y:cy-60,w:14,h:120}:{x:cx-60,y:cy-7,w:120,h:14},8,{breakable:false,hp:9999,kind:'barrier'});
      this.cooldowns[key]=14;this.message('Barrier raised for eight seconds.');
    }
    else if(g.disguise){p.disguise=10;this.cooldowns[key]=22;this.message('Disguise active. Do not shoot, do not get close.');}
    else if(g.hackDrone) {
      if(this.allies.some(a=>a.type==='hacker'&&!a.dead)){this.allies.find(a=>a.type==='hacker'&&!a.dead).order={...target};this.message('Intrusion drone redirected.');this.cooldowns[key]=1;return;}
      this.allies.push({x:p.x,y:p.y,r:5,hp:40,type:'hacker',cd:0,order:{...target},life:40});this.cooldowns[key]=10;this.message('Intrusion drone launched. It hacks terminals within 60 units.');
    }
    else if(g.mindjack) {
      const e=this.enemies.filter(e=>!e.dead&&!e.robot&&e!==this.vip&&dist(p,e)<240).sort((a,b)=>dist(a,p)-dist(b,p))[0];
      if(!e){this.message('No human mind within 240 units.');this.cooldowns[key]=1;return;}
      e.dead=true;e.knocked=true;this.captures++;this.allies.push({...e,dead:false,type:'jacked',cd:0,life:10});
      this.effects.push({x:p.x,y:p.y,x2:e.x,y2:e.y,life:.4,maxLife:.4,color:'#4fe0c0',bolt:true});this.cooldowns[key]=20;this.message(`${e.name} hijacked for ten seconds.`);
    }
    else {this.message(g.hack?'Intrusion deck: hold E near a terminal.':'This device is passive.');this.cooldowns[key]=1;}
  }
  useUnderbarrel(target) {
    const key='t',ammo='underbarrelAmmo';
    const p=this.player,u=this.gear.underbarrel;
    if(!this.loadout.underbarrel||!Object.keys(u).length){this.message('No underbarrel attachment installed.');return;}
    if(this[ammo]<=0){this.message('Underbarrel ammunition exhausted.');return;}
    if(u.shield){this.shieldDeployed=!this.shieldDeployed;this.cooldowns[key]=.4;this.message(this.shieldDeployed?'Gun shield deployed. Movement reduced.':'Gun shield folded.');return;}
    if(u.grapple){
      const a=angle(p,target),length=Math.min(260,dist(p,target));
      for(let i=0;i<20;i++)this.move(p,Math.cos(a)*length/20,Math.sin(a)*length/20);
      this.cooldowns[key]=6;this.burst(p.x,p.y,25,'#71d9d6');return;
    }
    if(u.bayonet) {
      const a=angle(p,target),sx=p.x,sy=p.y;
      for(let i=0;i<10;i++)this.move(p,Math.cos(a)*14,Math.sin(a)*14);
      for(const e of this.enemies)if(!e.dead&&segmentCircle(sx,sy,p.x,p.y,e.x,e.y,e.r+p.r+6))this.damageEnemy(e,70,{melee:true});
      this.swing={t:0,dur:.25,angle:a,kind:'bayonet',reach:40,arc:.3};this.cooldowns[key]=1.5;p.cloak=0;p.invuln=Math.max(p.invuln,.2);this.soundEvents.push('melee');return;
    }
    if(u.taser) {
      const a=angle(p,target),e=this.enemies.filter(e=>!e.dead&&!e.robot&&dist(p,e)<260&&Math.abs(wrap(angle(p,e)-a))<.35&&this.los(p,e)).sort((x,y)=>dist(x,p)-dist(y,p))[0];
      if(!e){this.message('No human in taser line (260).');this.cooldowns[key]=.4;return;}
      e.stun=Math.max(e.stun,5);this.damageEnemy(e,5,{nonlethal:true,melee:true});
      this.effects.push({x:p.x,y:p.y,x2:e.x,y2:e.y,life:.35,maxLife:.35,color:'#5fb8ff',bolt:true});
    }
    else if(u.launcher)this.throwGrenade('frag',target,{range:450,impact:true});
    else if(u.smokeShell)this.throwGrenade('smoke',target,{range:500,impact:true});
    else if(u.cameraDart)this.throwGrenade('camera',target,{range:520,impact:true,stats:{camera:true,radius:220,duration:30}});
    else if(u.shotgun)this.shoot(p,target,{rate:1,damage:14,speed:600,spread:.36,pellets:9,range:220,knockback:60,nonlethal:true});
    else if(u.emp){
      for(const e of this.enemies)if(!e.dead&&dist(p,e)<210&&Math.abs(wrap(angle(p,e)-angle(p,target)))<.65&&this.los(p,e))this.damageEnemy(e,90,{emp:true,robotOnly:true});
      this.burst(p.x,p.y,100,'#71d9d6');
    }
    else if(u.flame)for(let i=1;i<=4;i++){
      const a=angle(p,target),point={x:p.x+Math.cos(a)*i*45,y:p.y+Math.sin(a)*i*45};
      if(this.los(p,point))this.addField('fire',point.x,point.y,35,5);
    }
    this[ammo]--;this.cooldowns[key]=1;p.cloak=0;this.soundEvents.push('shot');
  }
  throwGrenade(id,target,{range=330,impact=false,stats=null,from=this.player,team='player',flight=null}={}) {
    const s=stats||TECH_BY_ID[id].stats,m=this.map;
    const a=angle(from,target),length=s.mine?0:Math.min(range,dist(from,target));
    const time=flight||(impact?.4:.55);
    const grenade={id,stats:s,team,startX:from.x,startY:from.y,x:from.x,y:from.y,targetX:clamp(from.x+Math.cos(a)*length,8,m.w-8),targetY:clamp(from.y+Math.sin(a)*length,8,m.h-8),
      elapsed:0,flight:time,fuse:flight?time:impact?.4:.85,height:0,impact,lob:!!flight};
    this.thrown.push(grenade);
    this.soundEvents.push('throw');
    return grenade;
  }
  detonateGrenade(grenade) {
    this.detonateCore(grenade);
    const b=grenade.stats;
    if(grenade.team!=='player'||grenade.child||b.shell||b.bomblet||!this.gear.cap.fractal||TECH_BY_ID[grenade.id]?.branch!=='grenade')return;
    const at={x:grenade.x,y:grenade.y},turn=this.random()*Math.PI*2;
    for(let i=0;i<3;i++) {
      const a=turn+i/3*Math.PI*2,r=110+this.random()*50,spot={x:clamp(at.x+Math.cos(a)*r,8,this.map.w-8),y:clamp(at.y+Math.sin(a)*r,8,this.map.h-8)};
      if(b.mine){this.addField('mine',spot.x,spot.y,80,999);continue;}
      const child=this.throwGrenade(grenade.id,spot,{range:200,stats:b,from:at,flight:.45});
      child.child=true;child.impact=grenade.impact;
    }
    this.effects.push({x:at.x,y:at.y,r:150,life:.4,maxLife:.4,color:'#ffd36a',ring:true});
  }
  detonateCore(grenade) {
    const {x,y,stats:b}=grenade,at={x,y};
    this.soundEvents.push(b.emp||b.blackout||b.tesla?'emp':b.camera||b.noise||b.smoke||b.foam?'throw':'explosion');
    if(grenade.team==='enemy'){this.explode(x,y,b.r||90,b.damage||30,{source:b.source,rocket:true},'enemy');return;}
    if(b.shell){this.explode(x,y,b.r||110,b.damage||90,{blast:true,breach:true,explosive:true});return;}
    if(b.bomblet){this.explode(x,y,75,70,{blast:true});return;}
    if(b.blackout){for(const e of this.enemies)if(!e.dead&&e.robot){e.stun=10;e.marked=10;}this.burst(x,y,600,'#71d9d6');}
    else if(b.swarm){for(let i=0;i<3;i++)this.allies.push({x:x+i*12,y,r:5,hp:35,type:'microdrone',cd:0,orbit:i*2.1,life:20});this.burst(x,y,90,'#71d9d6');}
    else if(b.mine)this.addField('mine',x,y,80,999);
    else if(b.smoke){this.addField('smoke',x,y,140,12);this.burst(x,y,60,'#8ba2a6');}
    else if(b.gas){this.addField('gas',x,y,115,10,{nonlethal:true});this.burst(x,y,50,'#a7c894');}
    else if(b.gravity)this.addField('gravity',x,y,180,7);
    else if(b.stasis)this.addField('stasis',x,y,140,7);
    else if(b.fire){this.addField('fire',x,y,100,9);this.explode(x,y,110,140,{breach:true,fire:true});}
    else if(b.cryo){this.explode(x,y,130,10,{cryo:true,nonlethal:true});this.fields=this.fields.filter(f=>f.type!=='fire'||dist(f,at)>180);}
    else if(b.flash){this.burst(x,y,150,'#ffffff');for(const e of this.enemies)if(!e.dead&&!e.robot&&dist(e,at)<150){e.stun=5;e.marked=5;}}
    else if(b.camera){this.addField('camera',x,y,b.radius||260,b.duration||40);this.burst(x,y,20,'#5fb8ff');}
    else if(b.noise){for(const e of this.enemies)if(!e.dead&&dist(e,at)<600&&!e.stun){e.alert=Math.max(e.alert,8);e.lastKnown={...at};e.investigate=6;}this.effects.push({x,y,r:600,life:1,maxLife:1,color:'#ffcf5a',ring:true});}
    else if(b.sticky){const e=this.enemies.filter(e=>!e.dead&&dist(e,at)<70).sort((m,n)=>dist(m,at)-dist(n,at))[0];this.addField('sticky',x,y,90,1.5,{target:e||null});if(e)this.message(`Charge stuck to ${e.name}.`);}
    else if(b.tesla)this.addField('tesla',x,y,170,8);
    else if(b.foam){this.addTempWall({x:x-35,y:y-35,w:70,h:70},25,{breakable:true,hp:120,kind:'foam'});this.burst(x,y,45,'#e8eef0');}
    else if(b.cluster){for(let i=0;i<6;i++){const a=i/6*Math.PI*2+this.random(),r=50+this.random()*80;this.throwGrenade('cluster',{x:x+Math.cos(a)*r,y:y+Math.sin(a)*r},{range:200,stats:{bomblet:true},from:at,flight:.35});}this.burst(x,y,40,'#e4ad6b');}
    else this.explode(x,y,120,grenade.impact?190:85,b.emp?{emp:true,robotOnly:true,nonlethal:true}:{blast:true,breach:grenade.impact});
  }
  updateThrown(dt) {
    for(const grenade of this.thrown.slice()) {
      if(this.fields.some(f=>f.type==='stasis'&&dist(f,grenade)<f.r))continue;
      const ox=grenade.x,oy=grenade.y;
      grenade.elapsed+=dt;
      const t=clamp(grenade.elapsed/grenade.flight,0,1);
      grenade.x=grenade.startX+(grenade.targetX-grenade.startX)*t;
      grenade.y=grenade.startY+(grenade.targetY-grenade.startY)*t;
      grenade.height=grenade.impact?0:Math.sin(t*Math.PI)*(grenade.lob?120:55);
      if(grenade.impact&&this.rayWall(ox,oy,grenade.x,grenade.y)){grenade.x=ox;grenade.y=oy;grenade.elapsed=grenade.fuse;}
      if(grenade.elapsed>=grenade.fuse&&!grenade.done){grenade.done=true;this.detonateGrenade(grenade);}
    }
    this.thrown=this.thrown.filter(g=>!g.done);
  }
  interact(dt) {
    const p=this.player,g=this.gear.gadget,t=this.gear.training,kind=this.contract.objective,range=g.remote?150:48;
    if(this.vip?.dead&&this.vip.knocked&&kind==='capture'&&!this.carrying&&dist(p,this.vip)<48){this.carrying=true;this.objectiveComplete=true;this.message('Executive acquired. Return to extraction.');}
    if(this.hostage&&!this.hostage.dead&&!this.hostage.following&&dist(p,this.hostage)<55){this.hostage.following=true;this.message('Hostage following. Keep them alive.');}
    for(const o of this.objectives) {
      if(o.done||dist(p,o)>range)continue;
      if(o.type==='terminal') {
        if(!g.hack){if(this.time>(this.lastInteractWarning||0)+2){this.message('Intrusion deck required. This terminal cannot be shot open.');this.lastInteractWarning=this.time;}continue;}
        o.progress+=dt*(g.instant?20:g.remote?2:1);
        if(o.progress>=5){o.done=true;this.message('Archive extracted.');}
      }else if(['courier','sample'].includes(o.type)){
        if(o.type==='sample'&&!this.caps.hazmat){this.message('Sample requires a sealed chassis. Acquisition denied.');this.damagePlayer(8);this.cooldowns.r=1;return;}
        o.done=true;this.carrying=true;this.objectiveComplete=true;this.message('Package acquired. Return to extraction.');
      }
    }
    if(g.capture)for(const e of this.enemies)if(!e.dead&&e.robot&&dist(p,e)<range&&e.stun>0){e.dead=true;this.allies.push({...e,dead:false,type:'converted',cd:0});this.message('Disabled security asset converted.');break;}
    if(t.scavenge)for(const e of this.enemies)if(e.dead&&e.robot&&!e.salvaged&&dist(p,e)<50){e.salvaged=true;p.armor=Math.min(p.maxArmor,p.armor+35);this.grenades=Math.min(6,this.grenades+1);this.message('Machine salvaged: armor +35, grenade +1.');break;}
    if(t.interrogate)for(const e of this.enemies)if(e.dead&&e.knocked&&!e.robot&&!e.questioned&&dist(p,e)<50) {
      e.questioned=true;for(const o of this.enemies)if(!o.dead)o.marked=Math.max(o.marked,12);this.message('Interrogated: every hostile position revealed for 12 seconds.');break;
    }
    if(this.objectiveComplete&&dist(p,this.map.exit)<this.map.exit.r) {
      if(this.hostage&&(!this.hostage.following||dist(this.hostage,this.map.exit)>80)){this.message('Asset must reach extraction with you.');return;}
      this.upload+=dt;
      if(this.upload>=this.extractionDuration)this.finish(true,'All contracted objectives verified. Operator extracted.');
    }else this.upload=0;
  }
  finish(success,reason) {
    if(this.result)return;
    const e=this.gear.economy;
    const bonus=success?(e.completionBond?100:0)+(e.speedDividend&&this.time<=180?Math.floor(this.contract.reward*.15):0):(e.lossInsurance?120:0);
    this.result={success,reason,time:this.time,kills:this.kills,captures:this.captures,shots:this.shots,buyoutCost:this.buyoutCost,simulation:this.simulation,earnedCredits:this.simulation?0:this.earnedCredits+bonus,bonusIntel:!this.simulation&&success&&e.researchDividend?1:0};
    this.onFinish(this.result);
  }
  get extractionDuration(){return this.gear.training.fastExtraction?.8:1.2;}
  fireWeapon(weapon,power=1) {
    const p=this.player,g=this.gear,origin=p;
    const aimAt={x:origin.x+Math.cos(p.aim)*100,y:origin.y+Math.sin(p.aim)*100};
    const steady=g.training.deadeye&&p.still>.35;
    const stats={...weapon,spread:steady?0:(weapon.spread||0)*(g.optics.sight?.5:1),damage:(weapon.damage||24)*power*(steady?1.5:1)};
    let shell=null;
    if(weapon.mortar) {
      const t=this.aimPoint||aimAt;
      shell={target:{...t},range:weapon.range||750,stats:{shell:true,damage:stats.damage*(weapon.damageMult||1),r:110}};
      this.throwGrenade('frag',t,{range:shell.range,stats:shell.stats,flight:.9});
      this.lastShot=this.time;p.cloak=0;p.disguise=0;p.quiet=0;
      for(const e of this.enemies)if(!e.dead&&dist(p,e)<350){e.alert=10;e.lastKnown={x:p.x,y:p.y};}
    } else this.shoot(origin,aimAt,{...stats,source:p});
    if(g.cap.afterimage)this.echoes.push({at:this.time+1,from:{x:p.x,y:p.y,r:p.r},aimAt,stats,shell});
    this.fireCD=(weapon.rate||.3)*(p.rhythm>0?.5:1);
    this.shots++;p.cloak=0;
  }
  replayEchoes() {
    while(this.echoes.length&&this.echoes[0].at<=this.time) {
      const echo=this.echoes.shift();
      if(echo.shell)this.throwGrenade('frag',echo.shell.target,{range:echo.shell.range,stats:echo.shell.stats,from:echo.from,flight:.9});
      else this.shoot(echo.from,echo.aimAt,{...echo.stats,echo:true,source:echo.from});
    }
  }
  recordTrail() {
    const p=this.player;
    if(this.trail.length&&this.time-this.trail[this.trail.length-1].t<.05)return;
    this.trail.push({t:this.time,x:p.x,y:p.y,hp:p.hp,armor:p.armor,aim:p.aim});
    while(this.trail.length&&this.time-this.trail[0].t>3.5)this.trail.shift();
  }
  ghostAt(ago) {
    const goal=this.time-ago;let best=null;
    for(const h of this.trail)if(h.t<=goal)best=h;
    return best;
  }
  updateSeverance(dt,input) {
    const p=this.player,keys=input.keys;
    if(this.sever) {
      const s=this.sever;s.t-=dt;
      if(s.t<=0) {
        const e=s.list[s.i++];
        if(e&&!e.dead) {
          const m=this.gear.melee,a=angle(e,p),from={x:p.x,y:p.y};
          const spot={x:e.x+Math.cos(a)*(e.r+p.r+4),y:e.y+Math.sin(a)*(e.r+p.r+4)};
          if(!this.solid(spot.x,spot.y,p.r)){p.x=spot.x;p.y=spot.y;}
          p.invuln=Math.max(p.invuln,.3);p.aim=angle(p,e);
          const nonlethal=!!m.nonlethal||(m.kind||'fist')==='fist';
          this.damageEnemy(e,(m.damage||85)*3,{melee:true,antiArmor:true,nonlethal},p);
          this.effects.push({x:from.x,y:from.y,x2:p.x,y2:p.y,life:.35,maxLife:.35,color:'#ff9ac0',width:2});
          this.swing={t:0,dur:.12,angle:p.aim,kind:m.kind||'fist',reach:m.reach||55,arc:m.arc||.6};this.soundEvents.push('melee');
        }
        s.t=.09;
        if(s.i>=s.list.length){this.sever=null;this.cooldowns.sever=15;this.slowTime=0;}
      }
      return;
    }
    if(input.pressed?.has('r'))this.rHold=0;
    if(this.rHold===null)return;
    if(keys.has('r')) {
      this.rHold+=dt;
      if(this.rHold>.3&&this.cooldowns.sever<=0) {
        this.slowTime=Math.max(this.slowTime,.15);
        this.severMarks=this.enemies.filter(e=>!e.dead&&dist(p,e)<450&&this.visible(e)&&this.los(p,e)).sort((a,b)=>dist(a,p)-dist(b,p)).slice(0,8);
      }
      return;
    }
    const marks=this.severMarks,held=this.rHold;
    this.rHold=null;this.severMarks=[];
    if(marks.length&&held>.3&&this.cooldowns.sever<=0){this.sever={list:marks,i:0,t:0};this.message(`Severance: ${marks.length} marked.`);}
    else this.activate('r',input);
  }
  step(dt,input={keys:new Set(),x:this.player.x+1,y:this.player.y,fire:false,pressed:new Set()}) {
    if(this.paused||this.result)return;
    dt=clamp(dt,0,.05);this.time+=dt;
    const p=this.player,g=this.gear,c=g.chassis,keys=input.keys;
    this.aimPoint={x:input.x,y:input.y};
    for(const k of Object.keys(this.cooldowns))this.cooldowns[k]=Math.max(0,this.cooldowns[k]-dt);
    this.fireCD=Math.max(0,this.fireCD-dt);this.pulse=Math.max(0,this.pulse-dt);this.slowTime=Math.max(0,(this.slowTime||0)-dt);
    for(const k of ['cloak','invuln','slow','poison','blind','disguise','rhythm'])p[k]=Math.max(0,p[k]-dt);
    if(this.swing&&(this.swing.t+=dt)>=this.swing.dur)this.swing=null;
    for(const key of input.pressed||[]) {
      if(key==='x')this.cycleGrenade();
      else if(key==='r'&&g.cap.severance)continue;
      else if(['q','c','g','r','f','space','t','y','v','b','z'].includes(key))this.activate(key,input);
    }
    if(g.cap.severance)this.updateSeverance(dt,input);
    if(this.result)return;
    this.recordTrail();this.replayEchoes();
    let dx=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0);
    let dy=(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0);
    const moving=!!(dx||dy),sprint=keys.has('shift'),norm=Math.hypot(dx,dy)||1;
    if(p.jump) {
      const j=p.jump;j.t+=dt;const k=clamp(j.t/j.dur,0,1);
      p.x=j.sx+(j.tx-j.sx)*k;p.y=j.sy+(j.ty-j.sy)*k;p.height=Math.sin(k*Math.PI)*40;
      if(k>=1)this.land();
    } else {
      let speed=180*(c.speed||1)*(this.carrying?.82:1)*(sprint?1.35:1)*(p.slow>0?.5:1);
      if(input.fire&&g.weapon.heavy)speed*=.55;
      if(this.shieldDeployed)speed*=.7;
      this.move(p,dx/norm*speed*dt,dy/norm*speed*dt);
    }
    p.still=moving?0:p.still+dt;
    if(dist(p,this.route[this.route.length-1])>=65){this.route.push({x:p.x,y:p.y});if(this.route.length>120)this.route.shift();}
    p.quiet=moving||input.fire?0:p.quiet+dt;
    p.hidden=!!c.mimic&&p.quiet>1.5;
    const desired=angle(p,{x:input.x,y:input.y});
    p.aim=g.weapon.turn&&input.fire?p.aim+clamp(wrap(desired-p.aim),-g.weapon.turn*dt,g.weapon.turn*dt):desired;
    if(moving&&sprint&&!g.training.lightstep&&!c.hover)for(const e of this.enemies)if(!e.dead&&dist(e,p)<180){e.alert=5;e.lastKnown={x:p.x,y:p.y};}
    if(moving&&sprint&&c.ram) {
      for(const e of this.enemies)if(!e.dead&&dist(e,p)<e.r+p.r+6&&!(e.rammed>this.time)) {
        e.rammed=this.time+1;const a=angle(p,e);this.move(e,Math.cos(a)*80,Math.sin(a)*80);e.stun=Math.max(e.stun,2);
        this.damageEnemy(e,30,{melee:true,antiArmor:true});this.burst(e.x,e.y,30,'#e4ad6b');
      }
      for(const w of this.wallsIn(p.x-p.r-8,p.y-p.r-8,p.x+p.r+8,p.y+p.r+8))if(w.breakable&&rectContains(w,p.x,p.y,p.r+8))this.damageWall(w,999);
    }
    const held=this.gunDrone?TECH_BY_ID.pistol.stats:g.weapon,weapon={...held,...g.ammo};
    const heavyOk=w=>!w.heavy||c.heavy||this.innerFrame?.heavy;
    if(this.sever){this.charge=0;this.spin=0;}
    else if(input.fire&&!this.jammed()&&!p.jump) {
      if(heavyOk(held)) {
        if(weapon.charge)this.charge=Math.min(1.5,this.charge+dt);
        else {
          this.spin=held.spin?Math.min(1,this.spin+dt):1;
          if(this.fireCD<=0&&this.spin>=.5)this.fireWeapon(weapon);
        }
      }
    } else {
      if(!input.fire&&this.charge>=.25&&heavyOk(held)&&!this.jammed()&&this.fireCD<=0)this.fireWeapon(weapon,clamp(this.charge,.25,1.5));
      this.charge=0;this.spin=0;
    }
    if(c.regen&&this.time-this.lastDamage>8)p.hp=Math.min(100,p.hp+dt*5);
    if(p.maxShield&&this.time-p.shieldHitAt>6)p.shield=Math.min(p.maxShield,p.shield+dt*20);
    if(this.contract.objective==='sample'&&!c.hazmat&&this.time%2<dt)this.damagePlayer(3);
    if(g.optics.echo&&(this.echoT-=dt)<=0) {
      this.echoT=4;for(const e of this.enemies)if(!e.dead&&dist(e,p)<320)e.marked=Math.max(e.marked,1.2);
      this.effects.push({x:p.x,y:p.y,r:320,life:.6,maxLife:.6,color:'#71d9d6',ring:true});
    }
    for(const w of this.map.walls)if(w.temp&&w.hp>0&&(w.life-=dt)<=0){w.hp=0;this.rebuildWalls();}
    if(g.economy.livestream&&this.time>=this.nextBroadcast) {
      this.nextBroadcast=this.time+6;
      for(const e of this.enemies)if(!e.dead&&dist(e,p)<700){e.alert=Math.max(e.alert,8);e.lastKnown={x:p.x,y:p.y};}
      this.effects.push({x:p.x,y:p.y,r:700,life:.7,maxLife:.7,color:'#e4ad6b',ring:true});
    }
    this.updateSatellite();
    this.updateEnemies(dt);
    this.updateAllies(dt);
    this.updateThrown(dt);
    this.updateBullets(dt);
    this.updateFields(dt);
    if(this.result)return;
    if(keys.has('e'))this.interact(dt);else this.upload=0;
    this.updateObjectives(dt);
    if(this.hostage?.following&&!this.hostage.dead) {
      const h=this.hostage;
      if(h.rover){if(dist(p,h)<180&&dist(h,this.map.exit)>30)this.navigate(h,this.map.exit,dt,55);}
      else if(dist(p,h)>40)this.navigate(h,p,dt,130);
      if(dist(h,this.map.exit)<65&&!this.objectiveComplete)this.objectiveComplete=true;
    }
    for(const pickup of this.pickups)if(!pickup.used&&dist(p,pickup)<30){pickup.used=true;p.hp=Math.min(100,p.hp+(pickup.type==='supply'?70:20));if(pickup.type==='supply'){p.armor=p.maxArmor;this.grenades=Math.max(this.grenades,4);}this.message('Field supplies acquired.');}
    if(this.contract.timer&&this.time>=this.contract.timer)this.finish(false,'Delivery window expired. The dead drop is no longer viable.');
    this.effects=this.effects.filter(e=>(e.life-=dt)>0);
    for(const particle of this.particles){particle.x+=particle.vx*dt;particle.y+=particle.vy*dt;particle.vy+=90*dt;particle.life-=dt;}
    this.particles=this.particles.filter(particle=>particle.life>0);
  }
  updateObjectives(dt) {
    const k=this.contract.objective;
    if(k==='purge')this.objectiveComplete=this.enemies.filter(e=>!e.minion).every(e=>e.dead);
    if(k==='jammer')this.objectiveComplete=this.enemies.filter(e=>e.jammer).every(e=>e.dead);
    if(['hack','doubleHack','sabotage'].includes(k))this.objectiveComplete=this.objectives.every(o=>o.done);
    if(k==='defend') {
      const o=this.objectives[0];
      if(dist(o,this.player)<120){o.progress+=dt;if(o.progress>=60){o.done=true;this.objectiveComplete=true;}}
      if(o.hp<=0)this.finish(false,'Corporate uplink destroyed. Perimeter retention failed.');
      if(!o.done&&this.time>=this.nextWave){this.nextWave=this.time+18;this.wave++;this.spawnWave();this.message(`Reinforcement wave ${this.wave}. Hold the uplink.`);}
    }
    if(this.objectiveComplete&&!this.completionAnnounced){this.completionAnnounced=true;this.planInterception();this.message('Objective complete. Return to orange extraction and hold E.');}
  }
  planInterception() {
    if(this.random()>=.8)return;
    const candidates=this.enemies.filter(e=>!e.dead&&!e.objective&&!e.minion&&e.speed>0&&!e.hunter);
    const route=this.route.filter(q=>dist(q,this.player)>150);
    const goal=route.length?route[Math.floor(route.length*.6)]:{x:(this.player.x+this.map.exit.x)/2,y:(this.player.y+this.map.exit.y)/2};
    candidates.sort((a,b)=>Number(this.visible(a))-Number(this.visible(b))||dist(a,goal)-dist(b,goal));
    let assigned=0;
    for(const e of candidates) {
      const q=this.freeNear(goal,e.r);
      if(this.solid(q.x,q.y,e.r)||!this.findPath(e,q).length)continue;
      e.intercept={...q,until:this.time+45};e.path=[];e.navAt=0;e.navVersion=-1;
      if(this.gear.optics.patrolAnalysis)e.marked=Math.max(e.marked,8);
      if(++assigned>=Math.min(3,Math.max(1,Math.ceil(candidates.length*.4))))break;
    }
    if(assigned)this.message('Security is repositioning to cut off your return route.');
  }
  updateSatellite() {
    const s=this.gear.support,zone=this.satCircle;
    if(!s.microMissiles||!zone||this.jammed()||this.player.blind>0||this.time<this.missileAt)return;
    const target=this.enemies.filter(e=>!e.dead&&dist(e,zone)<zone.r&&this.visible(e)).sort((a,b)=>(a.missileTargetedAt??-99)-(b.missileTargetedAt??-99))[0];
    if(!target)return;
    this.missileAt=this.time+2;target.missileTargetedAt=this.time;
    this.addField('missile',target.x,target.y,35,.65,{damage:s.missileGuidance?16:10});
    this.effects.push({x:target.x-65,y:target.y-200,x2:target.x,y2:target.y,life:.65,maxLife:.65,color:'#b19dde',beam:true});
  }
  spawnWave() {
    const pool=this.contract.enemies.filter(t=>ENEMIES[t]&&!ENEMIES[t].minion),types=pool.length?pool:['gunner'];
    for(let i=0;i<3+this.contract.difficulty;i++){
      const spot=this.map.waveSpawns[i%this.map.waveSpawns.length],type=types[i%types.length],pos=this.freeNear({x:spot.x+(i%2)*25,y:spot.y+(i%3)*25},ENEMIES[type].radius);
      const e=this.spawnEnemy(type,pos.x,pos.y);e.alert=999;e.lastKnown={x:this.player.x,y:this.player.y};
    }
  }
  enemyLob(e,target,flight,r) {
    this.throwGrenade('frag',target,{range:e.range,stats:{damage:e.damage,r,source:e},from:e,team:'enemy',flight});
  }
  sightOf(e){return (e.phantom?900:e.spotter?700:e.type==='sniper'?650:this.contract.time==='NIGHT'?240:380)*(this.gear.economy.livestream?1.8:1);}
  signalSquad(e) {
    if(e.robot||this.time<(e.signalAt||0))return;
    e.needsSignal=false;e.signalAt=this.time+6;e.signalling=1;
    const radius=this.gear.support.signalScrambler?180:360;
    for(const n of this.enemies)if(n!==e&&!n.dead&&dist(e,n)<radius){n.alert=Math.max(n.alert,10);n.lastKnown={...e.lastKnown};}
    this.effects.push({x:e.x,y:e.y,r:radius,life:.6,maxLife:.6,color:'#e88d78',ring:true});
  }
  evadeHazards(e,dt,speed) {
    if(!e.speed)return false;
    const field=this.fields.find(f=>f.life>0&&['fire','napalm','acid'].includes(f.type)&&dist(e,f)<f.r+e.r+15);
    const zone=field||e.avoidZone;
    if(!zone)return false;
    if(!field&&zone.until<=this.time){e.avoidZone=null;return false;}
    if(!field&&dist(e,zone)>zone.r+e.r+25)return false;
    const away=dist(e,zone)<1?e.angle:angle(zone,e);
    for(const offset of [0,.65,-.65,1.25,-1.25,1.8,-1.8]) {
      const a=away+offset,q={x:e.x+Math.cos(a)*Math.max(20,speed*dt),y:e.y+Math.sin(a)*Math.max(20,speed*dt)};
      if(this.solid(q.x,q.y,e.r)||dist(q,zone)<=dist(e,zone))continue;
      e.charging=null;e.aiming=0;e.angle=a;e.moving=true;
      this.move(e,Math.cos(a)*speed*dt,Math.sin(a)*speed*dt);return true;
    }
    const escape=this.map.patrol.filter(q=>dist(q,zone)>zone.r+e.r+30).sort((a,b)=>dist(a,e)-dist(b,e))[0];
    if(escape){e.charging=null;e.aiming=0;e.moving=true;this.navigate(e,escape,dt,speed);return true;}
    return false;
  }
  updateEnemies(dt) {
    const p=this.player,o=this.gear.optics,slow=this.slowTime>0?.3:1,night=this.contract.time==='NIGHT';
    const fpvAlive=this.enemies.filter(e=>e.type==='fpv'&&!e.dead).length;
    for(const e of this.enemies) {
      if(e.dead)continue;
      for(const key of ['stun','marked','corroded','alert','aegisT','signalling'])e[key]=Math.max(0,(e[key]||0)-dt);
      if(e.swing&&(e.swing.t-=dt)<=0)e.swing=null;
      if(e.life!==undefined&&(e.life-=dt)<=0){e.dead=true;continue;}
      if(e.tranq>0&&(e.tranq-=dt)<=0){this.knockOut(e);continue;}
      if(e.poison>0){e.poison-=dt;this.damageEnemy(e,dt*7,{acid:true,tick:true,nonlethal:e.poisonNonlethal});if(e.infection)for(const n of this.enemies)if(n!==e&&!n.dead&&dist(e,n)<75&&n.poison<=0){n.poison=3;n.corroded=5;n.poisonNonlethal=e.poisonNonlethal;}}
      if(e.burn>0){e.burn-=dt;this.damageEnemy(e,dt*9,{tick:true,nonlethal:e.burnNonlethal});}
      if(e.dead)continue;
      if(e.unstoppable&&e.stun>.5)e.stun=.5;
      if(e.stun>0){e.moving=false;e.charging=null;e.aiming=0;e.seesPlayer=false;continue;}
      e.cd-=dt*slow;
      const d=dist(e,p);
      const sight=this.sightOf(e);
      const disguised=p.disguise>0&&d>60;
      const canSee=d<sight&&p.cloak<=0&&!p.hidden&&!disguised&&!p.jump&&!this.smokeAt(p)&&!this.smokeAt(e)&&this.los(e,p);
      e.seesPlayer=canSee;
      if(canSee){e.alert=10;e.lastKnown={x:p.x,y:p.y};}
      if(!e.robot&&(canSee||e.needsSignal)&&e.lastKnown)this.signalSquad(e);
      if(e.hunter){e.alert=10;e.lastKnown={x:p.x,y:p.y};}
      if(this.evadeHazards(e,dt,e.speed*slow))continue;
      if(e.ward)for(const n of this.enemies)if(!n.dead&&n!==e&&dist(n,e)<130)n.aegisT=Math.max(n.aegisT,.3);
      if(e.reviver&&(e.reviveT=(e.reviveT??5)-dt)<=0) {
        e.reviveT=5;
        const body=this.enemies.find(n=>n.dead&&!n.minion&&!n.elite&&n!==this.vip&&!n.knocked&&!n.objective&&dist(n,e)<220);
        if(body){body.dead=false;body.knocked=false;body.hp=body.maxHp*.5;body.alert=10;body.lastKnown={x:p.x,y:p.y};body.poison=0;body.burn=0;body.tranq=0;this.burst(body.x,body.y,40,'#7dffb0');this.effects.push({x:e.x,y:e.y,x2:body.x,y2:body.y,life:.5,maxLife:.5,color:'#7dffb0',bolt:true});this.message(`Warden revived a ${body.name.toLowerCase()}.`);}
      }
      if(canSee&&e.spotter)for(const n of this.enemies)if(!n.dead&&n!==e&&dist(n,e)<700){n.alert=Math.max(n.alert,8);n.lastKnown={x:p.x,y:p.y};}
      if(e.aegis) {
        const ward=this.enemies.filter(n=>!n.dead&&!n.aegis&&!n.minion&&dist(n,e)<400).sort((m,n)=>dist(m,e)-dist(n,e))[0];
        for(const n of this.enemies)if(!n.dead&&n!==e&&dist(n,e)<140)n.aegisT=.3;
        if(ward&&dist(ward,e)>40){e.moving=true;this.navigate(e,ward,dt,e.speed*slow);}else e.moving=false;
        continue;
      }
      let target=canSee?p:null;
      const decoy=this.fields.find(f=>f.type==='decoy'&&dist(e,f)<350&&this.los(e,f));if(decoy)target=decoy;
      if(this.hostage?.following&&!this.hostage.dead&&dist(e,this.hostage)<250&&this.los(e,this.hostage)&&(!target||dist(e,this.hostage)<dist(e,target)))target=this.hostage;
      const uplink=this.contract.objective==='defend'?this.objectives[0]:null;
      if(uplink&&!uplink.done&&dist(e,uplink)<Math.max(e.range,60)&&this.los(e,uplink)&&!target)target=uplink;
      if(!target){const ally=this.allies.find(a=>!a.dead&&!['scout','marksman'].includes(a.type)&&dist(a,e)<220&&this.los(e,a));if(ally)target=ally;}
      if(e.charging) {
        const c=e.charging;c.t-=dt;
        if(c.wind>0){c.wind-=dt;e.angle=c.a;continue;}
        const bx=e.x,by=e.y,v=330*slow*dt;this.move(e,Math.cos(c.a)*v,Math.sin(c.a)*v);e.moving=true;
        if(dist(e,p)<e.r+p.r+4){this.damagePlayer(e.damage,e);const a=angle(e,p);this.move(p,Math.cos(a)*90,Math.sin(a)*90);p.slow=Math.max(p.slow,1.5);e.charging=null;e.cd=e.frenzy?1.2:3.5;}
        else if(Math.hypot(e.x-bx,e.y-by)<v*.5){e.charging=null;e.stun=2.5;e.cd=3.5;this.burst(e.x,e.y,30,'#e66363');this.message('Charger slammed into cover.');}
        else if(c.t<=0){e.charging=null;e.cd=e.frenzy?1.2:2.5;}
        continue;
      }
      if(e.aiming>0) {
        e.aiming-=dt*slow;e.angle=angle(e,p);
        if(e.aiming<=0){e.aiming=0;if(canSee)this.shoot(e,p,{damage:e.damage,speed:1600,range:e.range+100,spread:0,source:e,phantom:true,armorBreak:e.armorBreak},'enemy');e.cd=e.rate;}
        continue;
      }
      if(e.mortar&&e.alert>0&&e.lastKnown&&e.cd<=0&&dist(e,e.lastKnown)<e.range){this.enemyLob(e,{...e.lastKnown},1.6,110);e.cd=e.rate;}
      if(target) {
        e.angle=angle(e,target);const dt2=dist(e,target);
        e.moving=e.kamikaze||e.melee||e.range<65?dt2>e.r+(target.r||8):dt2>e.range*.75;
        if(e.mortar)e.moving=false;
        if(e.moving)this.navigate(e,target,dt,e.speed*slow);
        if(e.kamikaze&&dt2<e.range+(target.r||8)+e.r){e.dead=true;this.explode(e.x,e.y,e.blast||70,e.damage,{source:e},'enemy');continue;}
        if(e.minigun)e.spin=Math.min(1,(e.spin||0)+dt);
        const ready=e.cd<=0&&dt2<e.range&&(!e.minigun||e.spin>=1);
        if(ready&&e.carrier){
          if(fpvAlive<(e.brood?16:9))for(let i=0;i<(e.brood||3);i++){const q=this.freeNear({x:e.x+(i-2)*14,y:e.y+14},5),f=this.spawnEnemy('fpv',q.x,q.y,{life:22,alert:999,lastKnown:{x:p.x,y:p.y}});f.cd=.3;}
          e.cd=e.rate;
        }
        else if(ready&&e.netrunner) {
          const asset=this.allies.find(a=>!a.dead&&['drone','sentry','microdrone','converted'].includes(a.type)&&dist(a,e)<e.range);
          if(asset){asset.dead=true;this.spawnEnemy('drone',asset.x,asset.y,{alert:10,lastKnown:{x:p.x,y:p.y}});this.message('Netrunner hijacked one of your machines.');}
          else if(target===p){p.blind=4;this.message('Optics hacked: vision collapsed for four seconds.');}
          this.effects.push({x:e.x,y:e.y,x2:asset?.x??p.x,y2:asset?.y??p.y,life:.4,maxLife:.4,color:'#4fe0c0',bolt:true});
          e.cd=e.rate;
        }
        else if(ready&&e.phantom&&target===p){e.aiming=1.2;}
        else if(ready&&e.lobber){this.enemyLob(e,{x:target.x,y:target.y},1.1,85);e.cd=e.rate;}
        else if(ready&&e.charger&&target===p&&dt2<330&&this.los(e,p)){e.charging={a:angle(e,p),wind:.35,t:.9};e.cd=99;}
        else if(ready&&e.damage>0&&!e.mortar&&!e.charger&&this.los(e,target)) {
          if(e.range<65||e.melee){if(target===p)this.meleeHitPlayer(e);else if(target===this.hostage)this.damageHostage(e.damage);else if(target.hp!==undefined)target.hp-=e.damage;e.swing={t:.22,angle:angle(e,target)};this.burst(target.x,target.y,15,'#f08270');}
          else if(e.flamer)this.shoot(e,target,{damage:e.damage,speed:260,range:e.range,spread:.22,napalm:true,source:e},'enemy');
          else this.shoot(e,target,{damage:e.damage,speed:e.rocket?270:e.minigun?520:350,range:e.range+80,spread:e.minigun?.14:e.volley?.25:.075,pellets:e.volley||1,rocket:e.rocket,empShot:e.empShot,source:e},'enemy');
          e.cd=e.rate;
          if(o.sonar)e.marked=5;
        }
        else if(ready&&e.charger)e.cd=.3;
      } else if(e.intercept&&e.intercept.until>this.time) {
        e.spin=0;e.moving=dist(e,e.intercept)>25;
        if(e.moving){e.angle=angle(e,e.intercept);this.navigate(e,e.intercept,dt,e.speed*slow);}
        else e.angle+=dt*.7;
      } else if(e.alert>0&&e.lastKnown){e.spin=0;e.moving=dist(e,e.lastKnown)>20&&!e.mortar;if(e.moving)this.navigate(e,e.lastKnown,dt,e.speed*slow);}
      else if(e.speed>0) {
        e.spin=0;
        if(!e.patrolGoal||dist(e,e.patrolGoal)<30||this.time>e.patrolUntil) {
          const points=this.map.patrol.filter(q=>dist(e,q)>100&&dist(e,q)<850&&!this.solid(q.x,q.y,e.r));
          e.patrolGoal=points.length?points[Math.floor(this.random()*points.length)]:this.freeNear(e.patrol,e.r);
          e.patrolUntil=this.time+25;e.navAt=0;e.navVersion=-1;
        }
        e.moving=dist(e,e.patrolGoal)>20;e.angle=angle(e,e.patrolGoal);
        if(e.moving)this.navigate(e,e.patrolGoal,dt,e.speed*.65*slow);
      }
      if(e.heal&&this.time%1<dt)for(const other of this.enemies)if(!other.dead&&dist(e,other)<120)other.hp=Math.min(other.maxHp,other.hp+4);
      if(e===this.vip&&this.contract.objective==='vip') {
        if(e.alert>0)this.navigate(e,this.map.vipEscape,dt,e.speed*slow);
        if(this.time>150&&dist(e,this.map.vipEscape)<40)this.finish(false,'The executive escaped through their private exit.');
      }
      if(this.gear.chassis.crush&&d<e.r+p.r+8&&e.robot)this.damageEnemy(e,dt*100,{antiArmor:true});
    }
    if(this.gear.chassis.crush)for(const wall of this.wallsIn(p.x-p.r-8,p.y-p.r-8,p.x+p.r+8,p.y+p.r+8))if(wall.breakable&&rectContains(wall,p.x,p.y,p.r+8))this.damageWall(wall,dt*220);
    if(this.enemies.length>160)this.enemies=this.enemies.filter(e=>!e.dead||!e.minion);
  }
  updateAllies(dt) {
    const p=this.player;
    for(const a of this.allies) {
      if(a.dead)continue;
      if(a.hp<=0){a.dead=true;if(a===this.gunDrone){this.gunDrone=null;this.message('Grav-sled shot down. Primary recovered automatically.');}else this.message('Friendly asset destroyed.');continue;}
      if(a.life!==undefined){a.life-=dt;if(a.life<=0){a.dead=true;if(a.type==='jacked'){this.burst(a.x,a.y,20,a.color);this.message(`${a.name} collapses as the hijack ends.`);}if(a===this.gunDrone)this.recallDrone();continue;}}
      a.cd-=dt;
      if(a.type==='gundrone') {
        const w=a.weapon,reach=Math.min(w.range||800,700);
        const e=this.enemies.filter(e=>!e.dead&&dist(a,e)<reach&&this.visible(e)&&(w.wall||this.los(a,e))).sort((x,y)=>dist(x,a)-dist(y,a))[0];
        if(e){a.angle=angle(a,e);if(a.cd<=0){if(w.mortar)this.throwGrenade('frag',e,{range:reach,stats:{shell:true,damage:(w.damage||60)*(w.damageMult||1),r:110},from:a,flight:.9});else this.shoot(a,e,{...w,source:a},'ally');a.cd=Math.max(.06,w.rate||.3)*(w.charge?2:1);}}
        continue;
      }
      if(a.type==='marksman') {
        if(a.cd>0)continue;
        const e=this.enemies.filter(e=>!e.dead&&dist(a,e)<900&&this.visible(e)).sort((x,y)=>dist(x,a)-dist(y,a))[0];
        if(e){a.angle=angle(a,e);this.damageEnemy(e,90,{nonlethal:this.contract.objective==='capture'},a);this.effects.push({x:a.x,y:a.y,x2:e.x,y2:e.y,life:.15,maxLife:.15,color:'#fff0a8',beam:true,width:1.5});a.cd=2.5;}
        continue;
      }
      if(a.type==='hacker') {
        const goal=a.order||p,th=angle(a,goal),len=Math.min(dist(a,goal),200*dt);this.move(a,Math.cos(th)*len,Math.sin(th)*len,true);
        for(const o of this.objectives)if(o.type==='terminal'&&!o.done&&dist(a,o)<60){o.progress+=dt;a.hacking=true;if(o.progress>=5){o.done=true;this.message('Intrusion drone extracted the archive.');}}
        continue;
      }
      if(a.type==='jacked') {
        const e=this.enemies.filter(e=>!e.dead&&dist(a,e)<600).sort((x,y)=>dist(x,a)-dist(y,a))[0];
        if(e){if(dist(a,e)>Math.min(a.range||200,200)*.7)this.navigate(a,e,dt,a.speed||60);
          if(a.cd<=0&&this.los(a,e)){a.angle=angle(a,e);if((a.range||200)<65)this.damageEnemy(e,a.damage||15,{melee:true},a);else this.shoot(a,e,{damage:Math.max(8,a.damage||10),speed:450,range:(a.range||300)+80,spread:.05,source:a},'ally');a.cd=Math.max(.3,a.rate||1);}}
        else if(a.hired&&dist(a,p)>120)this.navigate(a,a.order||p,dt,a.speed||60);
        continue;
      }
      if(!['sentry','converted','recruit'].includes(a.type)) {
        const desired=a.order||{x:p.x+Math.cos(this.time*1.5+a.orbit)*(a.type==='scout'?90:35),y:p.y+Math.sin(this.time*1.5+a.orbit)*(a.type==='scout'?90:35)};
        const theta=angle(a,desired),length=Math.min(dist(a,desired),240*dt);this.move(a,Math.cos(theta)*length,Math.sin(theta)*length);
      }else if(a.order&&a.type!=='sentry')this.navigate(a,a.order,dt,100);
      if(a.type==='scout'||this.jammed())continue;
      if(a.interceptor){const rocket=this.bullets.find(b=>b.team==='enemy'&&b.rocket&&dist(b,a)<100);if(rocket){rocket.life=0;this.burst(rocket.x,rocket.y,30,'#71d9d6');}}
      const e=this.enemies.filter(e=>!e.dead&&dist(a,e)<(a.type==='sentry'?360:280)&&this.los(a,e)).sort((x,y)=>dist(x,a)-dist(y,a))[0];
      if(e&&a.cd<=0){a.angle=angle(a,e);this.shoot(a,e,{damage:a.type==='sentry'?22:14,speed:600,range:400,spread:.03,nonlethal:this.contract.objective==='capture',source:a},'ally');a.cd=a.type==='sentry'?.45:.7;}
    }
    if(this.allies.length>40)this.allies=this.allies.filter(a=>!a.dead);
  }
  bulletWall(b,ox,oy,hit) {
    const w=hit.wall,hx=ox+(b.x-ox)*hit.t,hy=oy+(b.y-oy)*hit.t;
    if(b.returning&&!b.back){b.back=true;b.x=hx;b.y=hy;b.hit=new Set();return;}
    if(b.bounce>0) {
      const nearX=Math.min(Math.abs(hx-w.x),Math.abs(hx-w.x-w.w)),nearY=Math.min(Math.abs(hy-w.y),Math.abs(hy-w.y-w.h));
      if(nearX<nearY)b.vx*=-1;else b.vy*=-1;
      b.x=hx+Math.sign(b.vx)*2;b.y=hy+Math.sign(b.vy)*2;b.bounce--;b.hit=new Set();this.burst(hx,hy,6,'#fff0a8');return;
    }
    if(this.canHang(b)){const back=Math.atan2(b.vy,b.vx);this.hang(b,hx-Math.cos(back)*4,hy-Math.sin(back)*4);return;}
    b.life=0;b.x=hx;b.y=hy;
    if(b.team==='player'&&b.split&&!b.fragment) {
      const back=Math.atan2(-b.vy,-b.vx);
      for(let i=0;i<5;i++){const a=back+(i-2)*.35,s=500;this.bullets.push({...b,fragment:true,split:false,x:hx+Math.cos(a)*4,y:hy+Math.sin(a)*4,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:.45,maxLife:.45,damage:b.damage*.4,bounce:1,hit:new Set(),r:2});}
    }
    if(b.explosive||b.rocket)this.explode(hx,hy,90,b.damage,b,b.team==='enemy'?'enemy':'player');
    else if(b.team==='player')this.wallImpact(b,hx,hy);
    if(b.napalm&&this.fields.length<120)this.addField('napalm',hx,hy,34,4);
  }
  canHang(b){return b.team==='player'&&this.gear.cap.hangfire&&!b.hung&&!b.released&&!b.fragment&&!b.returning&&this.bullets.filter(o=>o.hung&&o.life>0).length<60;}
  hang(b,x,y){b.hungSpeed=Math.hypot(b.vx,b.vy)||700;b.x=x;b.y=y;b.vx=0;b.vy=0;b.life=b.maxLife=25;b.hung=true;}
  // Special rounds keep their on-impact effect when they strike cover instead of a target.
  wallImpact(b,x,y) {
    const at={x,y},room=this.fields.length<120,color=b.acid?'#a4dd65':b.fire?'#ff8a3d':b.cryo?'#9fe8ff':b.graviton?'#be91e5':b.emp||b.chain?'#5fb8ff':null;
    if(b.blastRound)this.explode(x,y,50,b.damage*.6,{blast:true,explosive:true,nonlethal:b.nonlethal});
    if(b.acid&&room)this.addField('acid',x,y,45,4,{nonlethal:b.nonlethal});
    if(b.fire&&room)this.addField('fire',x,y,40,3,{nonlethal:b.nonlethal});
    if(b.cryo){this.fields=this.fields.filter(f=>f.type!=='fire'&&f.type!=='napalm'||dist(f,at)>100);for(const e of this.enemies)if(!e.dead&&dist(e,at)<45+e.r)e.stun=Math.max(e.stun,1.5);}
    if(b.graviton&&room)this.addField('gravity',x,y,110,1);
    if(b.emp||b.chain)for(const e of this.enemies)if(!e.dead&&e.robot&&dist(e,at)<60+e.r)this.damageEnemy(e,b.damage*.5,{emp:true,aoe:true,nonlethal:b.nonlethal},at);
    if(color)this.effects.push({x,y,r:b.graviton?110:50,life:.35,maxLife:.35,color,ring:true});
  }
  updateBullets(dt) {
    const p=this.player,m=this.map,count=this.bullets.length;
    for(let i=0;i<count;i++) {
      const b=this.bullets[i];
      if(b.life<=0)continue;
      if(this.fields.some(f=>f.type==='stasis'&&dist(f,b)<f.r))continue;
      if(b.hung) {
        b.life-=dt;
        for(const e of this.enemies)if(!e.dead&&!b.hit.has(e)&&dist(b,e)<e.r+b.r+2){b.hit.add(e);this.bulletHit(b,e);if(!b.pierce){b.life=0;break;}}
        continue;
      }
      if(b.homing&&b.team==='player'){
        const e=this.enemies.filter(e=>!e.dead&&this.visible(e)&&dist(e,b)<220).sort((a,c)=>dist(a,b)-dist(c,b))[0];
        if(e){const desired=angle(b,e),old=Math.atan2(b.vy,b.vx),theta=old+clamp(wrap(desired-old),-dt*5,dt*5),speed=Math.hypot(b.vx,b.vy);b.vx=Math.cos(theta)*speed;b.vy=Math.sin(theta)*speed;}
      }
      if(b.returning&&!b.back&&b.life<b.maxLife/2){b.back=true;b.hit=new Set();}
      if(b.back){const speed=Math.hypot(b.vx,b.vy),a=angle(b,p);b.vx=Math.cos(a)*speed;b.vy=Math.sin(a)*speed;b.life=Math.max(b.life,.1);if(dist(b,p)<p.r+8){b.life=0;continue;}}
      const slow=b.team==='enemy'&&this.slowTime>0?.3:1,ox=b.x,oy=b.y;
      b.x+=b.vx*dt*slow;b.y+=b.vy*dt*slow;if(!b.back)b.life-=dt;
      if(b.x<0||b.x>m.w||b.y<0||b.y>m.h){if(this.canHang(b))this.hang(b,clamp(b.x,4,m.w-4),clamp(b.y,4,m.h-4));else b.life=0;continue;}
      if(!b.wall&&!b.back){const hit=this.rayWall(ox,oy,b.x,b.y);if(hit)this.bulletWall(b,ox,oy,hit);}
      if(b.hung)continue;
      if(b.life<=0&&this.canHang(b)){this.hang(b,b.x,b.y);continue;}
      if(b.life<=0)continue;
      if(b.team==='enemy') {
        const targets=[p,...(this.hostage&&!this.hostage.dead?[this.hostage]:[]),...this.allies.filter(a=>!a.dead&&!['scout','marksman'].includes(a.type)),...this.objectives.filter(o=>o.type==='uplink'&&!o.done)];
        for(const t of targets)if(segmentCircle(ox,oy,b.x,b.y,t.x,t.y,t.r+b.r)) {
          if(b.rocket)this.explode(b.x,b.y,85,b.damage,b,'enemy');
          else if(t===p){if(b.armorBreak&&p.invuln<=0&&!p.jump&&p.armor>0){p.armor=0;this.message('Armor shattered by a shieldbreaker round.');}this.damagePlayer(b.damage,b.source);if(b.empShot&&!p.jump&&p.invuln<=0)this.empPlayer();if(b.napalm&&!this.gear.chassis.hover&&!this.gear.chassis.hazmat)p.slow=Math.max(p.slow,.5);}
          else if(t===this.hostage)this.damageHostage(b.damage);
          else t.hp-=b.damage;
          if(b.napalm&&this.fields.length<120)this.addField('napalm',b.x,b.y,34,4);
          b.life=0;break;
        }
        if(b.life<=0)continue;
        if(b.napalm&&b.life<=dt&&this.fields.length<120)this.addField('napalm',b.x,b.y,34,4);
      } else {
        for(const e of this.enemies) {
          if(e.dead||b.hit.has(e)||!segmentCircle(ox,oy,b.x,b.y,e.x,e.y,e.r+b.r))continue;
          b.hit.add(e);this.bulletHit(b,e);
          if(!b.pierce){b.life=0;break;}
        }
        for(const o of this.objectives)if(o.type==='reactor'&&!o.done&&!b.hit.has(o)&&segmentCircle(ox,oy,b.x,b.y,o.x,o.y,o.r+b.r)){
          b.hit.add(o);this.damageObjective(o,b.damage,b);if(!b.pierce)b.life=0;
        }
      }
    }
    this.bullets=this.bullets.filter(b=>b.life>0);
  }
  updateFields(dt) {
    const p=this.player,c=this.gear.chassis;
    for(const f of this.fields) {
      f.life-=dt;
      if(f.type==='strike'&&f.life<=0){this.explode(f.x,f.y,f.r,f.damage,{breach:true,explosive:true});if(dist(f,p)<f.r)this.damagePlayer(70);}
      if(f.type==='missile'&&f.life<=0) {
        for(const e of this.enemies)if(!e.dead&&dist(e,f)<f.r+e.r)this.damageEnemy(e,f.damage,{satellite:true,aoe:true},f);
        this.burst(f.x,f.y,f.r,'#b19dde');
      }
      if(f.type==='mine'&&this.enemies.some(e=>!e.dead&&dist(e,f)<f.r)){f.life=0;this.explode(f.x,f.y,f.r,120,{blast:true});}
      if(f.type==='sticky'){if(f.target&&!f.target.dead){f.x=f.target.x;f.y=f.target.y;}if(f.life<=0)this.explode(f.x,f.y,90,260,{blast:true,explosive:true});}
      if(f.type==='tesla'&&(f.tick-=dt)<=0) {
        f.tick=.5;const e=this.enemies.filter(e=>!e.dead&&dist(e,f)<f.r).sort((m,n)=>dist(m,f)-dist(n,f))[0];
        if(e){this.damageEnemy(e,30,{emp:true,aoe:true},f);this.effects.push({x:f.x,y:f.y,x2:e.x,y2:e.y,life:.2,maxLife:.2,color:'#5fb8ff',bolt:true});}
      }
      if(['stasis','gravity','gas','acid','fire'].includes(f.type))for(const e of this.enemies)if(!e.dead&&dist(e,f)<f.r) {
        if(f.type==='stasis')e.stun=Math.max(e.stun,.1);
        if(f.type==='gravity'){const theta=angle(e,f);this.move(e,Math.cos(theta)*dt*180,Math.sin(theta)*dt*180);e.stun=Math.max(e.stun,.1);}
        if(f.type==='gas'&&!e.robot)this.damageEnemy(e,dt*22,{nonlethal:true,tick:true});
        if(f.type==='acid')this.damageEnemy(e,dt*12,{acid:true,tick:true,nonlethal:f.nonlethal});
        if(f.type==='fire')this.damageEnemy(e,dt*20,{tick:true,antiArmor:e.robot,nonlethal:f.nonlethal});
      }
      if(dist(p,f)<f.r&&!p.jump) {
        if(f.type==='fire'&&!c.hazmat&&!c.hover)this.damagePlayer(dt*10);
        if(f.type==='napalm'&&!c.hazmat&&!c.hover)this.damagePlayer(dt*14);
        if(f.type==='acid'&&c.symbiote)p.hp=Math.min(100,p.hp+dt*5);
      }
    }
    this.fields=this.fields.filter(f=>f.life>0);
  }
  objectiveText() {
    const k=this.contract.objective;
    if(this.objectiveComplete)return `Extract: hold E at the orange exit${this.upload>0?' ('+Math.round(this.upload/this.extractionDuration*100)+'%)':''}`;
    if(k==='purge'){const list=this.enemies.filter(e=>!e.minion);return `Hostiles neutralized: ${list.filter(e=>e.dead).length} of ${list.length}`;}
    if(k==='jammer')return `Jammers remaining: ${this.enemies.filter(e=>e.jammer&&!e.dead).length}`;
    if(k==='defend')return `Hold the uplink: ${Math.floor(this.objectives[0].progress)} of 60 s, uplink HP ${Math.ceil(this.objectives[0].hp)}`;
    if(['hack','doubleHack'].includes(k))return `Data extracted: ${this.objectives.filter(o=>o.done).length} of ${this.objectives.length} (${Math.floor((this.objectives.find(o=>!o.done)?.progress||0)/5*100)}%)`;
    if(k==='sabotage')return `Reactors destroyed: ${this.sabotaged} of ${this.objectives.length}`;
    if(k==='capture')return this.vip.dead?'Hold E next to the executive to collect them':'Incapacitate the executive. Do not kill them.';
    if(k==='rescue')return this.hostage.following?'Bring the analyst to extraction':'Hold E next to the analyst to release them';
    if(k==='convoy')return 'Stay within 180 units of the rover to guide it';
    return this.contract.verb.charAt(0).toUpperCase()+this.contract.verb.slice(1);
  }
}
