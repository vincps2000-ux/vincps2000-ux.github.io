import { CELL, THEMES, clamp, dist, angle } from './map.js';
import { ENEMY_COLORS } from './data.js';

const FONT='"Segoe UI", sans-serif';
const TAU=Math.PI*2;
const FIELD_COLORS={fire:'#ff8a3d',napalm:'#ff5a2a',acid:'#a4dd65',gas:'#a7c894',smoke:'#8ba2a6',gravity:'#be91e5',stasis:'#71d9d6',dome:'#71d9d6',decoy:'#71d9d6',mine:'#e4ad6b',strike:'#f08270',missile:'#b19dde',camera:'#5fb8ff',tesla:'#5fb8ff',sticky:'#ff5f8f'};

export function screenToWorld(game,px,py) {
  const c=game.camera;
  if(!c)return {x:px,y:py};
  return {x:c.x+(px-c.cw/2)/c.zoom,y:c.y+(py-c.ch/2)/c.zoom};
}
const toScreen=(c,x,y)=>({x:(x-c.x)*c.zoom+c.cw/2,y:(y-c.y)*c.zoom+c.ch/2});

function updateCamera(game,cw,ch) {
  const m=game.map,p=game.player,zoom=Math.sqrt(cw*ch/(1300*950))*(game.gear.optics.overview?.74:1);
  const aim=game.aimPoint||p,a=angle(p,aim),look=Math.min(170,dist(p,aim)*.25);
  const hw=cw/2/zoom,hh=ch/2/zoom;
  const fit=(v,half,size)=>size<=half*2?size/2:clamp(v,half,size-half);
  const tx=fit(p.x+Math.cos(a)*look,hw,m.w),ty=fit(p.y+Math.sin(a)*look,hh,m.h),prev=game.camera;
  const smooth=prev&&prev.zoom===zoom&&prev.cw===cw&&prev.ch===ch&&Math.hypot(prev.x-tx,prev.y-ty)<500;
  game.camera={x:smooth?prev.x+(tx-prev.x)*.2:tx,y:smooth?prev.y+(ty-prev.y)*.2:ty,zoom,cw,ch};
  return game.camera;
}
export function circle(ctx,x,y,r,fill,stroke,width) {
  ctx.beginPath();ctx.arc(x,y,Math.max(0,r),0,TAU);
  if(fill){ctx.fillStyle=fill;ctx.fill();}
  if(stroke){ctx.strokeStyle=stroke;if(width)ctx.lineWidth=width;ctx.stroke();if(width)ctx.lineWidth=1;}
}
function shapePath(ctx,kind,x,y,r,rot=0) {
  ctx.beginPath();
  const poly=(n,off)=>{for(let i=0;i<n;i++){const a=rot+off+i/n*TAU;i?ctx.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r):ctx.moveTo(x+Math.cos(a)*r,y+Math.sin(a)*r);}ctx.closePath();};
  if(kind==='diamond')poly(4,0);
  else if(kind==='hex')poly(6,0);
  else if(kind==='tri')poly(3,0);
  else if(kind==='square')poly(4,Math.PI/4);
  else if(kind==='ellipse')ctx.ellipse(x,y,r*1.35,r*.7,rot,0,TAU);
  else if(kind==='x'){for(let i=0;i<4;i++){const a=rot+Math.PI/4+i*Math.PI/2;ctx.moveTo(x,y);ctx.lineTo(x+Math.cos(a)*r*1.3,y+Math.sin(a)*r*1.3);}ctx.moveTo(x+r*.6,y);ctx.arc(x,y,r*.6,0,TAU);}
  else ctx.arc(x,y,r,0,TAU);
}
export function drawEnemyMarker(ctx,e,x=e.x,y=e.y,r=e.r) {
  const rot=['tri','ellipse'].includes(e.shape)?e.angle||0:0,scale=r/(e.r||e.radius||10);
  shapePath(ctx,e.shape,x,y,r,rot);ctx.fillStyle=e.color+'55';ctx.fill();ctx.strokeStyle=e.color;ctx.lineWidth=1.5;ctx.stroke();
  if(e.armor) {
    ctx.strokeStyle=ENEMY_COLORS.armor;ctx.lineWidth=1;
    for(const extra of [2.5,5]){shapePath(ctx,e.shape,x,y,r+extra*scale,rot);ctx.stroke();}
  }
  if(e.elite){ctx.fillStyle=ENEMY_COLORS.armor;ctx.fillRect(x+r+3*scale,y-r-6*scale,5*scale,5*scale);}
  ctx.lineWidth=1;
}
export function drawEnemyBody(ctx,e) {
  if(!e.knocked) {
    ctx.globalAlpha=.4;drawEnemyMarker(ctx,e,e.x,e.y,e.r*.7);ctx.globalAlpha=1;
    if(!e.objective)return;
  } else {
    const r=e.r,color='#71d9d6';
    ctx.save();ctx.translate(e.x,e.y);ctx.rotate(e.angle||0);
    ctx.beginPath();ctx.ellipse(0,0,r*.85,r*.4,0,0,TAU);ctx.fillStyle='#51747bcc';ctx.fill();ctx.strokeStyle=color;ctx.lineWidth=1.5;ctx.stroke();
    circle(ctx,-r,0,r*.32,color);
    ctx.beginPath();ctx.moveTo(-r*.3,-r*.25);ctx.lineTo(r*.15,-r*.75);ctx.moveTo(-r*.3,r*.25);ctx.lineTo(r*.15,r*.75);
    ctx.moveTo(r*.6,0);ctx.lineTo(r*1.25,-r*.45);ctx.moveTo(r*.6,0);ctx.lineTo(r*1.25,r*.45);ctx.stroke();ctx.restore();
  }
  ctx.fillStyle=e.knocked?'#71d9d6':'#f08270';ctx.font=`600 12px ${FONT}`;ctx.textAlign='center';
  ctx.fillText(e.knocked?(e.objective?'Secured (unconscious)':'Unconscious'):'Terminated',e.x,e.y-e.r-10);ctx.textAlign='left';
}
function drawWall(ctx,w,theme,o,drawn) {
  if(w.temp) {
    const color=w.kind==='barrier'?'#71d9d6':'#dfe7e3';
    ctx.globalAlpha=w.kind==='barrier'?.55+Math.sin(w.life*12)*.1:.85;ctx.fillStyle=w.kind==='barrier'?'#71d9d633':'#c9d2cf';ctx.fillRect(w.x,w.y,w.w,w.h);
    ctx.strokeStyle=color;ctx.lineWidth=2;ctx.strokeRect(w.x,w.y,w.w,w.h);ctx.lineWidth=1;ctx.globalAlpha=1;return;
  }
  const edge=w.breakable&&o.map?theme.accent:theme.edge;
  if(w.round) {
    if(drawn.has(w.round))return;
    drawn.add(w.round);const {x,y,r}=w.round;
    circle(ctx,x+4,y+5,r,'#00000060');circle(ctx,x,y,r,theme.wall,edge,1.5);circle(ctx,x,y,r*.62,theme.top);
    if(w.breakable){ctx.strokeStyle=theme.top;ctx.beginPath();ctx.moveTo(x-r*.5,y-r*.5);ctx.lineTo(x+r*.5,y+r*.5);ctx.stroke();}
    return;
  }
  ctx.fillStyle='#00000060';ctx.fillRect(w.x+4,w.y+5,w.w,w.h);
  ctx.fillStyle=theme.wall;ctx.fillRect(w.x,w.y,w.w,w.h);
  if(w.tint){ctx.fillStyle=`rgba(255,255,255,${w.tint*.025})`;ctx.fillRect(w.x,w.y,w.w,w.h);}
  const inset=Math.min(7,w.w/4,w.h/4);
  ctx.fillStyle=theme.top;ctx.fillRect(w.x+inset,w.y+inset,w.w-inset*2,w.h-inset*2);
  ctx.strokeStyle=edge;ctx.lineWidth=w.breakable&&o.map?2:1;ctx.strokeRect(w.x+.5,w.y+.5,w.w-1,w.h-1);ctx.lineWidth=1;
  ctx.strokeStyle=theme.wall;ctx.beginPath();
  if(w.kind==='crates'){ctx.moveTo(w.x+inset,w.y+inset);ctx.lineTo(w.x+w.w-inset,w.y+w.h-inset);ctx.moveTo(w.x+w.w-inset,w.y+inset);ctx.lineTo(w.x+inset,w.y+w.h-inset);}
  else if(w.kind==='containers'){const along=w.w>w.h;for(let i=1;i<6;i++){if(along){const x=w.x+w.w*i/6;ctx.moveTo(x,w.y+inset);ctx.lineTo(x,w.y+w.h-inset);}else{const y=w.y+w.h*i/6;ctx.moveTo(w.x+inset,y);ctx.lineTo(w.x+w.w-inset,y);}}}
  else if(w.breakable){for(let d=12;d<w.w+w.h;d+=16){ctx.moveTo(w.x+Math.min(d,w.w),w.y+Math.max(0,d-w.w));ctx.lineTo(w.x+Math.max(0,d-w.h),w.y+Math.min(d,w.h));}}
  ctx.stroke();
}
function drawFloor(ctx,m,theme,x0,y0,x1,y1,detail=true) {
  ctx.fillStyle=theme.floor;ctx.fillRect(0,0,m.w,m.h);
  ctx.fillStyle=theme.zone;
  for(const z of m.zones)if(z.x<x1&&z.x+z.w>x0&&z.y<y1&&z.y+z.h>y0)ctx.fillRect(z.x,z.y,z.w,z.h);
  if(detail) {
    ctx.strokeStyle=theme.grid;ctx.lineWidth=1;ctx.beginPath();
    for(let x=Math.max(0,Math.floor(x0/CELL)*CELL);x<=Math.min(m.w,x1);x+=CELL){ctx.moveTo(x,Math.max(0,y0));ctx.lineTo(x,Math.min(m.h,y1));}
    for(let y=Math.max(0,Math.floor(y0/CELL)*CELL);y<=Math.min(m.h,y1);y+=CELL){ctx.moveTo(Math.max(0,x0),y);ctx.lineTo(Math.min(m.w,x1),y);}
    ctx.stroke();
  }
  ctx.strokeStyle=theme.accent+'30';ctx.lineWidth=detail?3:6;ctx.setLineDash([18,26]);ctx.beginPath();
  for(const l of m.lines){ctx.moveTo(l.x1,l.y1);ctx.lineTo(l.x2,l.y2);}
  ctx.stroke();ctx.setLineDash([]);ctx.lineWidth=1;
  ctx.strokeStyle=theme.edge;ctx.lineWidth=4;ctx.strokeRect(0,0,m.w,m.h);ctx.lineWidth=1;
}
// Draws the whole map fitted into a canvas for the preparation screen and returns its transform.
export function drawMapOverview(ctx,map,w,h) {
  const theme=THEMES[map.theme]||THEMES.blocks,scale=Math.min(w/map.w,h/map.h),ox=(w-map.w*scale)/2,oy=(h-map.h*scale)/2;
  ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#0a0f10';ctx.fillRect(0,0,w,h);
  ctx.setTransform(scale,0,0,scale,ox,oy);
  drawFloor(ctx,map,theme,0,0,map.w,map.h,false);
  const drawn=new Set();
  for(const wall of map.walls)if(wall.hp>0)drawWall(ctx,wall,theme,{map:false},drawn);
  ctx.setTransform(1,0,0,1,0,0);
  return {scale,ox,oy,toWorld:(px,py)=>({x:(px-ox)/scale,y:(py-oy)/scale}),toScreen:(x,y)=>({x:x*scale+ox,y:y*scale+oy})};
}
function drawFog(ctx,game,x0,y0,x1,y1) {
  const o=game.gear.optics,cols=game.cols;
  if(o.map&&!game.mapRevealed){game.seen.fill(1);game.mapRevealed=true;}
  const cx0=Math.max(0,Math.floor(x0/CELL)),cy0=Math.max(0,Math.floor(y0/CELL)),cx1=Math.min(cols-1,Math.floor(x1/CELL)),cy1=Math.min(game.rows-1,Math.floor(y1/CELL));
  const dark=new Path2D(),dim=new Path2D(),point={x:0,y:0};
  for(let cy=cy0;cy<=cy1;cy++)for(let cx=cx0;cx<=cx1;cx++) {
    point.x=cx*CELL+15;point.y=cy*CELL+15;const k=cy*cols+cx;
    if(game.visible(point)){game.seen[k]=1;continue;}
    (game.seen[k]?dim:dark).rect(cx*CELL,cy*CELL,CELL,CELL);
  }
  ctx.fillStyle='#03090bee';ctx.fill(dark);ctx.fillStyle='#03090b94';ctx.fill(dim);
  if(game.satCircle){const s=game.satCircle;ctx.setLineDash([10,8]);circle(ctx,s.x,s.y,s.r,null,game.jammed()||game.player.blind>0?'#f0827088':'#5fb8ffaa',2);ctx.setLineDash([]);}
}
function drawSwing(ctx,s,x,y,r,color,enemy=false) {
  const k=clamp(s.t/s.dur,0,1),fade=1-k,a=s.angle;
  ctx.save();ctx.lineCap='round';
  if(enemy){const k2=1-clamp(s.t/.22,0,1);ctx.globalAlpha=1-k2;ctx.strokeStyle='#ff5a4a';ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y,r+12,a-.9+k2*1.8-.5,a-.9+k2*1.8+.3);ctx.stroke();ctx.restore();return;}
  const ease=1-Math.pow(1-k,3),reach=s.reach;
  if(['katana','baton','mantis','bayonet'].includes(s.kind)) {
    const arc=s.kind==='bayonet'?.15:s.arc,start=a-arc,cur=start+arc*2*ease;
    ctx.globalAlpha=fade*.35;ctx.fillStyle=s.kind==='baton'?'#5fb8ff':'#e8f7ff';
    ctx.beginPath();ctx.moveTo(x,y);ctx.arc(x,y,reach,start,cur);ctx.closePath();ctx.fill();
    ctx.globalAlpha=fade;ctx.strokeStyle=s.kind==='baton'?'#5fb8ff':s.kind==='mantis'?'#ff5f8f':'#ffffff';ctx.lineWidth=s.kind==='katana'?3:4;
    const blades=s.kind==='mantis'?[-.12,.12]:[0];
    for(const off of blades){ctx.beginPath();ctx.moveTo(x+Math.cos(cur+off)*r,y+Math.sin(cur+off)*r);ctx.lineTo(x+Math.cos(cur+off)*reach,y+Math.sin(cur+off)*reach);ctx.stroke();}
    ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,reach,Math.max(start,cur-.6),cur);ctx.stroke();
    if(s.kind==='baton'&&k<.6){ctx.strokeStyle='#bfe6ff';ctx.lineWidth=1.5;ctx.beginPath();for(let i=0;i<5;i++){const d=r+(reach-r)*i/4,j=(i%2?1:-1)*5;ctx.lineTo(x+Math.cos(cur)*d-Math.sin(cur)*j,y+Math.sin(cur)*d+Math.cos(cur)*j);}ctx.stroke();}
  } else if(s.kind==='hammer') {
    ctx.globalAlpha=fade;ctx.strokeStyle='#ffcf5a';ctx.lineWidth=6*fade+1;circle(ctx,x,y,reach*ease,null,'#ffcf5a',6*fade+1);
    ctx.globalAlpha=fade*.25;circle(ctx,x,y,reach*ease,'#ffcf5a');
    ctx.globalAlpha=fade;ctx.lineWidth=2;for(let i=0;i<8;i++){const b=i/8*TAU+.3;ctx.beginPath();ctx.moveTo(x+Math.cos(b)*r*1.5,y+Math.sin(b)*r*1.5);ctx.lineTo(x+Math.cos(b)*(r*1.5+reach*.45*ease),y+Math.sin(b)*(r*1.5+reach*.45*ease));ctx.stroke();}
  } else if(s.kind==='wire') {
    const len=reach*Math.min(1,k*2.5);ctx.globalAlpha=fade;ctx.strokeStyle='#ff5f8f';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,y);
    for(let i=1;i<=12;i++){const d=len*i/12,wave=Math.sin(i*1.3+k*20)*6*fade;ctx.lineTo(x+Math.cos(a)*d-Math.sin(a)*wave,y+Math.sin(a)*d+Math.cos(a)*wave);}ctx.stroke();
  } else {
    const out=Math.sin(k*Math.PI),d=r+(reach-r)*out,fx=x+Math.cos(a)*d,fy=y+Math.sin(a)*d;
    ctx.globalAlpha=1;ctx.strokeStyle=s.kind==='thunder'?'#5fb8ff':'#f2e8d1';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x+Math.cos(a)*r,y+Math.sin(a)*r);ctx.lineTo(fx,fy);ctx.stroke();
    circle(ctx,fx,fy,s.kind==='thunder'?7:5,s.kind==='thunder'?'#5fb8ff':'#f2e8d1');
    if(k>.4){ctx.globalAlpha=fade;circle(ctx,x+Math.cos(a)*reach,y+Math.sin(a)*reach,8+14*k,null,s.kind==='thunder'?'#5fb8ff':'#ffffff',2);}
  }
  ctx.restore();
}
function bolt(ctx,x,y,x2,y2,seed) {
  ctx.beginPath();ctx.moveTo(x,y);
  const n=6,len=Math.hypot(x2-x,y2-y),nx=-(y2-y)/(len||1),ny=(x2-x)/(len||1);
  for(let i=1;i<n;i++){const t=i/n,j=Math.sin(seed*31+i*7.7)*10;ctx.lineTo(x+(x2-x)*t+nx*j,y+(y2-y)*t+ny*j);}
  ctx.lineTo(x2,y2);ctx.stroke();
}
function edgeArrow(ctx,c,target,color,label,s) {
  const p=toScreen(c,target.x,target.y),m=28*s;
  if(p.x>m&&p.y>m&&p.x<c.cw-m&&p.y<c.ch-m)return;
  const cx=c.cw/2,cy=c.ch/2,a=Math.atan2(p.y-cy,p.x-cx);
  const k=Math.min((c.cw/2-m)/Math.abs(Math.cos(a)||1e-6),(c.ch/2-m)/Math.abs(Math.sin(a)||1e-6)),x=cx+Math.cos(a)*k,y=cy+Math.sin(a)*k;
  ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(12*s,0);ctx.lineTo(-8*s,-8*s);ctx.lineTo(-4*s,0);ctx.lineTo(-8*s,8*s);ctx.closePath();ctx.fill();ctx.restore();
  ctx.fillStyle=color;ctx.font=`600 ${12*s}px ${FONT}`;ctx.textAlign='center';ctx.fillText(label,x-Math.cos(a)*22*s,y-Math.sin(a)*22*s+4*s);ctx.textAlign='left';
}
export function minimapLayout(game,c,s) {
  const m=game.map,p=game.player;
  const maxW=Math.min(200*s,c.cw*.28),maxH=Math.min(170*s,c.ch*.3);
  let mw=maxW,mh=mw*m.h/m.w;if(mh>maxH){mh=maxH;mw=mh*m.w/m.h;}
  const x0=c.cw-mw-14*s,y0=14*s,k=mw/m.w;
  const overlaps=(point,r)=>{
    const at=toScreen(c,point.x,point.y),pad=3*s;
    return Math.hypot(at.x-clamp(at.x,x0-pad,x0+mw+pad),at.y-clamp(at.y,y0-pad,y0+mh+pad))<=r*c.zoom+4*s;
  };
  if(overlaps(p,p.r+18)||overlaps({x:p.x,y:p.y-(p.height||0)},p.r+18)||overlaps(m.exit,m.exit.r+10))return null;
  return {x0,y0,mw,mh,k};
}
function drawMinimap(ctx,game,c,s) {
  const layout=minimapLayout(game,c,s);
  if(!layout)return;
  const {x0,y0,mw,mh,k}=layout,m=game.map,theme=THEMES[m.theme]||THEMES.blocks;
  if(!game._mm||game._mm.version!==game.wallVersion) {
    const cv=document.createElement('canvas');cv.width=Math.ceil(m.w/8);cv.height=Math.ceil(m.h/8);
    const g=cv.getContext('2d');g.fillStyle=theme.floor;g.fillRect(0,0,cv.width,cv.height);g.fillStyle=theme.edge;
    for(const w of m.walls)if(w.hp>0&&!w.temp)g.fillRect(w.x/8,w.y/8,Math.max(1,w.w/8),Math.max(1,w.h/8));
    const fog=document.createElement('canvas');fog.width=game.cols;fog.height=game.rows;
    game._mm={version:game.wallVersion,walls:cv,fog,fogCtx:fog.getContext('2d'),image:fog.getContext('2d').createImageData(game.cols,game.rows),fogAt:-1};
  }
  const mm=game._mm;
  if(game.time-mm.fogAt>.3||mm.fogAt<0) {
    mm.fogAt=game.time;const d=mm.image.data;
    for(let i=0;i<game.seen.length;i++){d[i*4]=3;d[i*4+1]=9;d[i*4+2]=11;d[i*4+3]=game.seen[i]?0:235;}
    mm.fogCtx.putImageData(mm.image,0,0);
  }
  ctx.save();ctx.globalAlpha=.92;ctx.fillStyle='#05090a';ctx.fillRect(x0-3*s,y0-3*s,mw+6*s,mh+6*s);
  ctx.imageSmoothingEnabled=false;ctx.drawImage(mm.walls,x0,y0,mw,mh);ctx.drawImage(mm.fog,x0,y0,mw,mh);ctx.imageSmoothingEnabled=true;ctx.globalAlpha=1;
  const dot=(p,r,color)=>{ctx.fillStyle=color;ctx.beginPath();ctx.arc(x0+p.x*k,y0+p.y*k,r*s,0,TAU);ctx.fill();};
  if(game.satCircle){ctx.strokeStyle='#5fb8ff99';ctx.beginPath();ctx.arc(x0+game.satCircle.x*k,y0+game.satCircle.y*k,game.satCircle.r*k,0,TAU);ctx.stroke();}
  for(const f of game.fields)if(f.type==='camera'){ctx.strokeStyle='#5fb8ff88';ctx.beginPath();ctx.arc(x0+f.x*k,y0+f.y*k,f.r*k,0,TAU);ctx.stroke();}
  ctx.strokeStyle='#e4ad6b';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(x0+m.exit.x*k,y0+m.exit.y*k,Math.max(4*s,m.exit.r*k),0,TAU);ctx.stroke();ctx.lineWidth=1;
  for(const o of game.objectives)if(!o.done)dot(o,3.5,o.type==='reactor'?'#e4ad6b':'#71d9d6');
  if(game.vip&&!game.vip.dead)dot(game.vip,3.5,'#faf09d');
  if(game.hostage&&!game.hostage.dead)dot(game.hostage,3.5,'#71d9d6');
  for(const e of game.enemies)if(!e.dead&&game.visible(e))drawEnemyMarker(ctx,e,x0+e.x*k,y0+e.y*k,(e.minion?1.2:2.2)*s);
  if(game.gear.optics.seismic)for(const e of game.enemies)if(!e.dead&&e.moving&&dist(e,game.player)<650&&!game.visible(e))dot(e,1.6,'#ffcf5a');
  for(const a of game.allies)if(!a.dead)dot(a,1.8,'#71d9d6');
  dot(game.player,3,'#d6ef68');
  const vw=c.cw/c.zoom,vh=c.ch/c.zoom;ctx.strokeStyle='#ffffff55';ctx.strokeRect(x0+(c.x-vw/2)*k,y0+(c.y-vh/2)*k,vw*k,vh*k);
  ctx.strokeStyle='#5d6b6c';ctx.strokeRect(x0-.5,y0-.5,mw+1,mh+1);ctx.restore();
}
export function renderBattle(ctx,game,width,height) {
  const c=updateCamera(game,width,height),m=game.map,p=game.player,o=game.gear.optics,theme=THEMES[m.theme]||THEMES.blocks,z=c.zoom;
  const vw=width/z,vh=height/z,x0=c.x-vw/2,y0=c.y-vh/2,x1=x0+vw,y1=y0+vh,inView=(e,pad=40)=>e.x>x0-pad&&e.x<x1+pad&&e.y>y0-pad&&e.y<y1+pad;
  const s=clamp(Math.min(width,height)/800,1,2.6);
  ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#050809';ctx.fillRect(0,0,width,height);
  ctx.setTransform(z,0,0,z,width/2-c.x*z,height/2-c.y*z);
  drawFloor(ctx,m,theme,x0,y0,x1,y1);
  for(const w of m.walls)if(w.hp<=0&&!w.temp&&inView({x:w.x+w.w/2,y:w.y+w.h/2},Math.max(w.w,w.h))) {
    ctx.fillStyle=theme.wall+'aa';
    if(w.round)circle(ctx,w.round.x,w.round.y,w.round.r*.8,theme.wall+'66');
    else for(let i=0;i<6;i++)ctx.fillRect(w.x+(i*37%Math.max(1,w.w-8)),w.y+(i*53%Math.max(1,w.h-8)),8,6);
  }
  const drawn=new Set();
  for(const w of game.wallsIn(x0-20,y0-20,x1+20,y1+20))drawWall(ctx,w,theme,o,drawn);
  const exit=m.exit;
  circle(ctx,exit.x,exit.y,exit.r,'#e4ad6b18','#e4ad6b',2);ctx.setLineDash([5,5]);circle(ctx,exit.x,exit.y,exit.r-9,null,'#e4ad6b88');ctx.setLineDash([]);
  ctx.fillStyle='#e4ad6b';ctx.font=`600 13px ${FONT}`;ctx.textAlign='center';ctx.fillText('Extraction',exit.x,exit.y-exit.r-8);
  if(game.upload>0){ctx.strokeStyle='#d6ef68';ctx.lineWidth=4;ctx.beginPath();ctx.arc(exit.x,exit.y,exit.r+5,-Math.PI/2,-Math.PI/2+game.upload/game.extractionDuration*TAU);ctx.stroke();ctx.lineWidth=1;}
  const labels={terminal:'Terminal',uplink:'Uplink',reactor:'Reactor',courier:'Dead drop',sample:'Sample'};
  for(const obj of game.objectives) {
    if(obj.done){circle(ctx,obj.x,obj.y,12,'#d6ef6820','#d6ef68');continue;}
    const color=obj.type==='reactor'?'#e4ad6b':'#71d9d6';
    circle(ctx,obj.x,obj.y,obj.r+7+Math.sin(game.time*3)*3,color+'15',color);
    ctx.fillStyle=color;ctx.fillRect(obj.x-9,obj.y-9,18,18);
    ctx.font=`600 12px ${FONT}`;ctx.fillText(labels[obj.type]||obj.type,obj.x,obj.y+obj.r+22);
    if(obj.type==='uplink'){ctx.setLineDash([4,6]);circle(ctx,obj.x,obj.y,120,null,'#71d9d655');ctx.setLineDash([]);}
    if(obj.progress>0){ctx.fillStyle='#d6ef68';ctx.fillRect(obj.x-25,obj.y-obj.r-16,50*clamp(obj.progress/(obj.type==='uplink'?60:5),0,1),4);}
    if(obj.hp!==undefined&&obj.type==='reactor'){ctx.fillStyle='#3a2a22';ctx.fillRect(obj.x-25,obj.y-obj.r-16,50,4);ctx.fillStyle='#e4ad6b';ctx.fillRect(obj.x-25,obj.y-obj.r-16,50*clamp(obj.hp/180,0,1),4);}
  }
  ctx.textAlign='left';
  for(const f of game.fields) {
    if(!inView(f,f.r))continue;
    const color=FIELD_COLORS[f.type]||'#71d9d6';
    if(f.type==='camera'){ctx.setLineDash([3,7]);circle(ctx,f.x,f.y,f.r,'#5fb8ff0d','#5fb8ff66');ctx.setLineDash([]);circle(ctx,f.x,f.y,5,'#5fb8ff','#ffffff');circle(ctx,f.x,f.y,9+Math.sin(game.time*4)*2,null,'#5fb8ff');continue;}
    if(f.type==='tesla'){circle(ctx,f.x,f.y,f.r,'#5fb8ff10','#5fb8ff55');ctx.fillStyle='#5fb8ff';ctx.fillRect(f.x-4,f.y-9,8,18);circle(ctx,f.x,f.y-11,5,'#bfe6ff');continue;}
    if(f.type==='sticky'){circle(ctx,f.x,f.y,6,'#ff5f8f','#ffffff');circle(ctx,f.x,f.y,f.r*(1-f.life/f.maxLife),null,'#ff5f8f88');continue;}
    if(f.type==='napalm'){ctx.globalAlpha=clamp(f.life/f.maxLife,.2,1);for(let i=0;i<3;i++)circle(ctx,f.x+Math.cos(i*2.1+f.maxLife)*10,f.y+Math.sin(i*2.1+f.maxLife)*10,f.r*.55,'#ff5a2a40');circle(ctx,f.x,f.y,f.r*.5,'#ffb04855');ctx.globalAlpha=1;continue;}
    circle(ctx,f.x,f.y,f.type==='decoy'?12:f.r,color+(f.type==='smoke'?'55':'20'),color);
    if(f.type==='smoke'||f.type==='gas')for(let i=0;i<6;i++){const a=i*1.05+game.time*.12,r=f.r*(.25+(i%3)*.18);circle(ctx,f.x+Math.cos(a)*r,f.y+Math.sin(a)*r,f.r*.35,color+'18');}
    if(f.type==='fire')for(let i=0;i<5;i++){const a=i*1.3+game.time*2,r=f.r*.45;circle(ctx,f.x+Math.cos(a)*r,f.y+Math.sin(a)*r,f.r*.25,'#ffcf5a30');}
    if(f.type==='strike'||f.type==='missile'){ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(f.x-20,f.y);ctx.lineTo(f.x+20,f.y);ctx.moveTo(f.x,f.y-20);ctx.lineTo(f.x,f.y+20);ctx.stroke();circle(ctx,f.x,f.y,f.r*(1-f.life/f.maxLife),null,color,3);ctx.lineWidth=1;ctx.fillStyle=color;ctx.font=`600 13px ${FONT}`;ctx.fillText(f.life.toFixed(1)+' s',f.x+8,f.y-f.r-8);}
    if(f.type==='mine'){ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(f.x-6,f.y-6);ctx.lineTo(f.x+6,f.y+6);ctx.moveTo(f.x+6,f.y-6);ctx.lineTo(f.x-6,f.y+6);ctx.stroke();}
  }
  if(o.seismic)for(const e of game.enemies) {
    if(e.dead||!e.moving||dist(e,p)>650||!inView(e)||game.visible(e))continue;
    for(let i=0;i<2;i++){const k=(game.time*1.4+i*.5+e.r*.1)%1;ctx.globalAlpha=1-k;circle(ctx,e.x,e.y,6+k*26,null,'#ffcf5a',1.5);}ctx.globalAlpha=1;
  }
  for(const e of game.enemies)if(e.dead&&inView(e)&&(game.visible(e)||e.objective))drawEnemyBody(ctx,e);
  for(const e of game.enemies) {
    if(e.dead)continue;
    if(!inView(e))continue;
    if(!game.visible(e)&&!e.objective)continue;
    if(e.aiming>0){ctx.strokeStyle=`rgba(255,60,60,${.3+.7*(1-e.aiming/1.2)})`;ctx.lineWidth=1+2*(1-e.aiming/1.2);ctx.beginPath();ctx.moveTo(e.x,e.y);ctx.lineTo(p.x,p.y);ctx.stroke();ctx.lineWidth=1;}
    if(e.charging?.wind>0){ctx.strokeStyle='#ff5a4a';ctx.lineWidth=3;ctx.setLineDash([8,6]);ctx.beginPath();ctx.moveTo(e.x,e.y);ctx.lineTo(e.x+Math.cos(e.charging.a)*300,e.y+Math.sin(e.charging.a)*300);ctx.stroke();ctx.setLineDash([]);ctx.lineWidth=1;}
    if(e.aegis){ctx.setLineDash([2,5]);circle(ctx,e.x,e.y,140,'#8fb4ff08','#8fb4ff55');ctx.setLineDash([]);}
    if(e.aegisT>0)circle(ctx,e.x,e.y,e.r+6,'#8fb4ff22','#8fb4ff',1.5);
    if(game.severMarks.includes(e)){const k=game.severMarks.indexOf(e)+1;circle(ctx,e.x,e.y,e.r+12,null,'#ff9ac0',2);ctx.fillStyle='#ff9ac0';ctx.font=`700 12px ${FONT}`;ctx.textAlign='center';ctx.fillText(String(k),e.x,e.y-e.r-16);ctx.textAlign='left';}
    const ghost=(e.cloak||e.ninja)&&dist(e,p)>90;ctx.globalAlpha=ghost?.55:1;
    drawEnemyMarker(ctx,e);
    ctx.strokeStyle=e.color;ctx.beginPath();ctx.moveTo(e.x,e.y);ctx.lineTo(e.x+Math.cos(e.angle)*(e.r+6),e.y+Math.sin(e.angle)*(e.r+6));ctx.stroke();
    if(e.shield){ctx.strokeStyle='#efcb82';ctx.lineWidth=4;ctx.beginPath();ctx.arc(e.x,e.y,e.r+5,e.angle-.8,e.angle+.8);ctx.stroke();ctx.lineWidth=1;}
    if(e.minigun&&e.spin>0){ctx.strokeStyle='#ffcf5a';ctx.beginPath();ctx.arc(e.x,e.y,e.r+3,game.time*20,game.time*20+e.spin*4);ctx.stroke();}
    if(e.stun>0)circle(ctx,e.x,e.y,e.r+8,null,'#71d9d6');
    if(e.tranq>0)circle(ctx,e.x,e.y,e.r+4,null,'#a4dd65');
    if(e.tracked){ctx.strokeStyle='#ff5f8f';ctx.beginPath();ctx.arc(e.x,e.y,e.r+10,0,1);ctx.stroke();}
    ctx.fillStyle='#f2efe6';ctx.font=`700 ${e.r>12?12:10}px ${FONT}`;ctx.textAlign='center';if(!e.minion)ctx.fillText(e.icon,e.x,e.y+4);
    if(e.objective||o.classify){ctx.fillStyle=e.color;ctx.font=`600 12px ${FONT}`;ctx.fillText(e.name+(o.classify&&e.armor?', plated':''),e.x,e.y-e.r-12);}
    ctx.textAlign='left';
    if(!e.minion){ctx.fillStyle='#382b2b';ctx.fillRect(e.x-15,e.y+e.r+7,30,3);ctx.fillStyle=e.color;ctx.fillRect(e.x-15,e.y+e.r+7,30*clamp(e.hp/e.maxHp,0,1),3);}
    if(e.alert>0&&!e.minion){ctx.fillStyle='#f08270';ctx.font=`700 13px ${FONT}`;ctx.fillText('!',e.x+e.r+5,e.y-4);}
    if(e.signalling>0){ctx.fillStyle='#f2efe6';ctx.font=`600 11px ${FONT}`;ctx.fillText('RADIO',e.x-18,e.y-e.r-22);}
    if(e.swing)drawSwing(ctx,e.swing,e.x,e.y,e.r,e.color,true);
    ctx.globalAlpha=1;
  }
  if(game.hostage&&!game.hostage.dead){const h=game.hostage;if(h.rover){ctx.fillStyle='#71d9d644';ctx.fillRect(h.x-16,h.y-11,32,22);ctx.strokeStyle='#71d9d6';ctx.strokeRect(h.x-16,h.y-11,32,22);ctx.setLineDash([4,6]);circle(ctx,h.x,h.y,180,null,'#71d9d633');ctx.setLineDash([]);}else circle(ctx,h.x,h.y,h.r,'#71d9d644','#71d9d6');
    ctx.fillStyle='#71d9d6';ctx.font=`600 12px ${FONT}`;ctx.textAlign='center';ctx.fillText(h.name,h.x,h.y-20);ctx.textAlign='left';ctx.fillRect(h.x-20,h.y+h.r+6,40*clamp(h.hp/(h.rover?160:90),0,1),3);}
  for(const a of game.allies) {
    if(a.dead||!inView(a))continue;
    if(a.type==='marksman'){circle(ctx,a.x,a.y,10,'#71d9d633','#71d9d6');ctx.strokeStyle='#71d9d6';ctx.beginPath();ctx.moveTo(a.x-14,a.y);ctx.lineTo(a.x+14,a.y);ctx.moveTo(a.x,a.y-14);ctx.lineTo(a.x,a.y+14);ctx.stroke();continue;}
    if(a.type==='hacker'){shapePath(ctx,'diamond',a.x,a.y,7);ctx.fillStyle='#4fe0c0';ctx.fill();if(a.hacking)circle(ctx,a.x,a.y,60,null,'#4fe0c055');continue;}
    if(a.type==='gundrone'){const t=game.time*6;shapePath(ctx,'diamond',a.x,a.y,10);ctx.fillStyle='#ffd36a55';ctx.fill();ctx.strokeStyle='#ffd36a';ctx.lineWidth=2;ctx.stroke();ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(a.x+Math.cos(a.angle||0)*20,a.y+Math.sin(a.angle||0)*20);ctx.stroke();ctx.lineWidth=1;circle(ctx,a.x,a.y,14+Math.sin(t)*2,null,'#ffd36a66');ctx.fillStyle='#ffd36a';ctx.fillRect(a.x-12,a.y+16,24*clamp(a.life/15,0,1),2);continue;}
    if(a.type==='jacked'||a.type==='recruit'||a.type==='converted'){shapePath(ctx,a.shape,a.x,a.y,a.r);ctx.fillStyle=(a.color||'#71d9d6')+'55';ctx.fill();circle(ctx,a.x,a.y,a.r+4,null,a.hired?'#ffd36a':'#71d9d6',2);continue;}
    circle(ctx,a.x,a.y,a.r,'#71d9d688','#71d9d6');ctx.strokeStyle='#71d9d6';ctx.beginPath();ctx.moveTo(a.x-10,a.y);ctx.lineTo(a.x+10,a.y);ctx.stroke();
  }
  for(const pickup of game.pickups)if(!pickup.used){ctx.strokeStyle='#d6ef68';ctx.strokeRect(pickup.x-8,pickup.y-8,16,16);ctx.fillStyle='#d6ef68';ctx.fillRect(pickup.x-1.5,pickup.y-5,3,10);ctx.fillRect(pickup.x-5,pickup.y-1.5,10,3);}
  if(game.anchor)circle(ctx,game.anchor.x,game.anchor.y,16,'#71d9d620','#71d9d6');
  for(const b of game.bullets) {
    if(!inView(b,10))continue;
    if(b.team==='enemy'&&!game.visible(b)&&dist(p,b)>150)continue;
    const color=b.team==='enemy'?(b.napalm?'#ff8a3d':b.empShot?'#5fb8ff':b.phantom?'#ffffff':'#f08270'):b.emp?'#71d9d6':b.acid?'#a4dd65':b.charge?'#eab6ff':b.returning?'#ffcf5a':b.nonlethal?'#71d9d6':'#d6ef68';
    if(o.predict&&b.team==='enemy'){ctx.strokeStyle='#f0827040';ctx.beginPath();ctx.moveTo(b.x,b.y);ctx.lineTo(b.x+b.vx*.6,b.y+b.vy*.6);ctx.stroke();}
    if(b.returning){ctx.save();ctx.translate(b.x,b.y);ctx.rotate(game.time*25);ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-8,0);ctx.lineTo(8,0);ctx.moveTo(0,-8);ctx.lineTo(0,8);ctx.stroke();ctx.restore();continue;}
    if(b.napalm){circle(ctx,b.x,b.y,4+Math.random()*2,'#ff8a3d99');continue;}
    if(b.hung){const pulse=1+Math.sin(game.time*8+b.x*.1)*.3;circle(ctx,b.x,b.y,Math.max(2,b.r)*pulse+1,color+'55','#ffd36a');continue;}
    ctx.strokeStyle=color;ctx.lineWidth=b.r;ctx.beginPath();ctx.moveTo(b.x,b.y);ctx.lineTo(b.x-b.vx*.018,b.y-b.vy*.018);ctx.stroke();ctx.lineWidth=1;
    if(b.charge)circle(ctx,b.x,b.y,b.r,color+'88',color);
  }
  for(const g of game.thrown) {
    const gx=g.x,gy=g.y-g.height,enemy=g.team==='enemy';
    if(enemy||g.lob){const k=clamp(g.elapsed/g.flight,0,1),r=g.stats.r||90;circle(ctx,g.targetX,g.targetY,r,enemy?'#ff3c3c14':'#e4ad6b10',enemy?'#ff5a4a':'#e4ad6b88',1.5);circle(ctx,g.targetX,g.targetY,r*k,enemy?'#ff3c3c22':null);}
    circle(ctx,g.x,g.y,4+g.height*.035,'#00000080');
    if(g.impact){ctx.strokeStyle='#e4ad6b';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(gx,gy);ctx.lineTo(gx-(g.targetX-g.startX)*.05,gy-(g.targetY-g.startY)*.05);ctx.stroke();ctx.lineWidth=1;}
    circle(ctx,gx,gy,g.stats.bomblet?3:5,enemy?'#ff5a4a':g.stats.emp||g.stats.tesla||g.stats.camera?'#5fb8ff':g.stats.sticky?'#ff5f8f':'#e4ad6b','#f2e8d1');
    if(g.elapsed>=g.flight&&g.fuse>g.flight){ctx.strokeStyle='#e4ad6b';ctx.beginPath();ctx.arc(gx,gy,9,-Math.PI/2,-Math.PI/2+(g.elapsed-g.flight)/(g.fuse-g.flight)*TAU);ctx.stroke();}
  }
  for(const q of game.particles){if(!inView(q,10))continue;ctx.globalAlpha=Math.min(1,q.life*3);ctx.strokeStyle=q.color;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(q.x,q.y);ctx.lineTo(q.x-q.vx*.025,q.y-q.vy*.025);ctx.stroke();}
  ctx.globalAlpha=1;ctx.lineWidth=1;
  for(const e of game.effects) {
    const k=e.life/e.maxLife;ctx.globalAlpha=k;
    if(e.beam){ctx.strokeStyle=e.color;ctx.lineWidth=(e.width||2)*2.5;ctx.globalAlpha=k*.3;ctx.beginPath();ctx.moveTo(e.x,e.y);ctx.lineTo(e.x2,e.y2);ctx.stroke();ctx.globalAlpha=k;ctx.lineWidth=e.width||2;ctx.strokeStyle='#ffffff';ctx.stroke();ctx.lineWidth=1;}
    else if(e.bolt){ctx.strokeStyle=e.color;ctx.lineWidth=2;bolt(ctx,e.x,e.y,e.x2,e.y2,Math.floor(game.time*30));ctx.lineWidth=1;}
    else if(e.x2!==undefined){ctx.strokeStyle=e.color;ctx.beginPath();ctx.moveTo(e.x,e.y);ctx.lineTo(e.x2,e.y2);ctx.stroke();}
    else if(e.ring)circle(ctx,e.x,e.y,e.r*(1-k),null,e.color,2);
    else if(e.pod){circle(ctx,e.x,e.y,e.r*(1-k*.8),null,e.color,4);circle(ctx,e.x,e.y,24,'#e4ad6b55','#f2e8d1',2);}
    else circle(ctx,e.x,e.y,e.r*(1-k*.7),null,e.color);
  }
  ctx.globalAlpha=1;
  drawFog(ctx,game,x0,y0,x1,y1);
  if(game.gear.cap.panopticon)for(const e of game.enemies) {
    if(e.dead||!inView(e,400))continue;
    if(!e.minion){ctx.setLineDash([3,9]);circle(ctx,e.x,e.y,game.sightOf(e),e.seesPlayer?'#ff5a4a0c':null,e.seesPlayer?'#ff5a4acc':'#ffd36a30',e.seesPlayer?1.5:1);ctx.setLineDash([]);}
    shapePath(ctx,e.shape,e.x,e.y,e.r,e.shape==='tri'?e.angle:0);ctx.strokeStyle=e.elite?'#ffd36a':e.color;ctx.lineWidth=1.5;ctx.stroke();ctx.lineWidth=1;
  }
  const echo=game.gear.cap.afterimage&&game.ghostAt(1);
  if(echo){ctx.globalAlpha=.45;ctx.setLineDash([3,3]);circle(ctx,echo.x,echo.y,p.r,'#9fe8ff33','#9fe8ff',1.5);ctx.setLineDash([]);ctx.strokeStyle='#9fe8ff';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(echo.x,echo.y);ctx.lineTo(echo.x+Math.cos(echo.aim)*(p.r+10),echo.y+Math.sin(echo.aim)*(p.r+10));ctx.stroke();ctx.lineWidth=1;ctx.globalAlpha=1;}
  if(o.sight&&!p.jump){const ex=p.x+Math.cos(p.aim)*900,ey=p.y+Math.sin(p.aim)*900,hit=game.rayWall(p.x,p.y,ex,ey),t=hit?hit.t:1;
    ctx.strokeStyle='#ff3c3cbb';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(p.x+Math.cos(p.aim)*(p.r+4),p.y+Math.sin(p.aim)*(p.r+4));ctx.lineTo(p.x+(ex-p.x)*t,p.y+(ey-p.y)*t);ctx.stroke();circle(ctx,p.x+(ex-p.x)*t,p.y+(ey-p.y)*t,3,'#ff3c3c');ctx.lineWidth=1;}
  const py=p.y-(p.height||0);
  if(p.jump){circle(ctx,p.x,p.y,p.r*(1-p.height/80),'#00000088');ctx.setLineDash([4,4]);circle(ctx,p.jump.tx,p.jump.ty,110,null,'#e4ad6b88');ctx.setLineDash([]);}
  const fade=p.cloak>0||p.hidden?.35:1;ctx.globalAlpha=fade;
  ctx.fillStyle='#d6ef681c';ctx.beginPath();ctx.moveTo(p.x,py);ctx.arc(p.x,py,80,p.aim-.5,p.aim+.5);ctx.closePath();ctx.fill();
  if(p.armor>0)circle(ctx,p.x,py,p.r+5,null,'#71d9d6');
  if(game.innerFrame){ctx.setLineDash([6,4]);circle(ctx,p.x,py,p.r+9,null,'#ffd36a',2.5);ctx.setLineDash([]);}
  if(p.maxShield&&p.shield>0){const f=p.shield/p.maxShield;ctx.globalAlpha=.35+.65*f;ctx.strokeStyle='#71d9d644';ctx.lineWidth=9;ctx.beginPath();ctx.arc(p.x,py,p.r+9,p.aim-Math.PI/3,p.aim+Math.PI/3);ctx.stroke();ctx.strokeStyle='#9ff0ec';ctx.lineWidth=1+2*f;ctx.stroke();ctx.lineWidth=1;ctx.globalAlpha=1;}
  if(game.shieldDeployed){ctx.strokeStyle='#c7b58c';ctx.lineWidth=4;ctx.beginPath();ctx.arc(p.x,py,p.r+11,p.aim-.9,p.aim+.9);ctx.stroke();ctx.lineWidth=1;}
  circle(ctx,p.x,py,p.r,p.disguise>0?'#e88d78':p.cloak>0?'#d6ef6830':'#d6ef68',p.invuln>0?'#ffffff':'#f2ffd0');
  if(p.disguise>0){ctx.fillStyle='#111';ctx.font=`700 10px ${FONT}`;ctx.textAlign='center';ctx.fillText('G',p.x,py+4);ctx.textAlign='left';}
  ctx.strokeStyle='#efffc4';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(p.x,py);ctx.lineTo(p.x+Math.cos(p.aim)*(p.r+12),py+Math.sin(p.aim)*(p.r+12));ctx.stroke();ctx.lineWidth=1;
  ctx.globalAlpha=1;
  if(game.swing)drawSwing(ctx,game.swing,p.x,py,p.r,'#ffffff');
  if(game.charge>0)circle(ctx,p.x,py,p.r+10+game.charge*10,null,'#eab6ff');
  if(o.compass)for(const e of game.enemies)if(!e.dead&&e.seesPlayer) {
    const a=angle(p,e),r=p.r+30;ctx.fillStyle='#ff5a4a';ctx.beginPath();
    ctx.moveTo(p.x+Math.cos(a)*(r+10),py+Math.sin(a)*(r+10));ctx.lineTo(p.x+Math.cos(a+.18)*r,py+Math.sin(a+.18)*r);ctx.lineTo(p.x+Math.cos(a-.18)*r,py+Math.sin(a-.18)*r);ctx.fill();
  }
  ctx.setTransform(1,0,0,1,0,0);
  if(game.contract.time==='RAIN'){ctx.strokeStyle='#71d9d622';ctx.lineWidth=s;ctx.beginPath();for(let i=0;i<140;i++){const x=(i*137+game.time*80)%width,y=(i*197+game.time*300)%height;ctx.moveTo(x,y);ctx.lineTo(x-8*s,y+17*s);}ctx.stroke();ctx.lineWidth=1;}
  if(p.blind>0){ctx.fillStyle=`rgba(10,25,25,${Math.min(.55,p.blind*.2)})`;ctx.fillRect(0,0,width,height);ctx.fillStyle='#4fe0c022';for(let i=0;i<40;i++)ctx.fillRect(Math.random()*width,Math.random()*height,60*s,2*s);}
  const keyTargets=[];
  if(game.objectiveComplete)keyTargets.push([m.exit,'#e4ad6b','Exit']);
  else {
    for(const obj of game.objectives)if(!obj.done)keyTargets.push([obj,'#71d9d6',labels[obj.type]||'Objective']);
    if(game.vip&&!game.vip.dead)keyTargets.push([game.vip,'#faf09d','Target']);
    if(game.hostage&&!game.hostage.dead&&!game.hostage.following)keyTargets.push([game.hostage,'#71d9d6','Asset']);
  }
  for(const [t,color,label] of keyTargets)edgeArrow(ctx,c,t,color,label,s);
  drawMinimap(ctx,game,c,s);
  if(game.paused){ctx.fillStyle='#03090bbb';ctx.fillRect(0,0,width,height);ctx.fillStyle='#d6ef68';ctx.font=`700 ${40*s}px ${FONT}`;ctx.textAlign='center';ctx.fillText('Paused',width/2,height/2);ctx.font=`${16*s}px ${FONT}`;ctx.fillStyle='#c9d0cc';ctx.fillText('Press Esc to resume',width/2,height/2+34*s);ctx.textAlign='left';}
}
