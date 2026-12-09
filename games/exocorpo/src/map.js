import { rng } from './data.js';

export const CELL=30;
export const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const rectContains=(r,x,y,pad=0)=>x>r.x-pad&&x<r.x+r.w+pad&&y>r.y-pad&&y<r.y+r.h+pad;
export function segmentCircle(ax,ay,bx,by,cx,cy,r) {
  const dx=bx-ax,dy=by-ay,l=dx*dx+dy*dy;
  const t=l?clamp(((cx-ax)*dx+(cy-ay)*dy)/l,0,1):0;
  return Math.hypot(ax+dx*t-cx,ay+dy*t-cy)<=r;
}
// Returns the entry parameter (0..1) of the segment into the rect, or -1 when it misses.
export function segmentRectT(ax,ay,bx,by,r) {
  let lo=0,hi=1;
  for(const [a,d,min,max] of [[ax,bx-ax,r.x,r.x+r.w],[ay,by-ay,r.y,r.y+r.h]]) {
    if(Math.abs(d)<1e-8){if(a<min||a>max)return -1;}
    else {const t1=(min-a)/d,t2=(max-a)/d;lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));if(lo>hi)return -1;}
  }
  return lo;
}
export const segmentRect=(ax,ay,bx,by,r)=>segmentRectT(ax,ay,bx,by,r)>=0;

export const THEMES={
  blocks:{name:'City blocks',floor:'#0d1719',grid:'#16252a',zone:'#12272c',wall:'#1b2c31',top:'#2a4248',edge:'#5d8580',accent:'#d6ef68',kinds:['block','L','U','T','plus','block']},
  warehouse:{name:'Warehouse',floor:'#16140f',grid:'#221f16',zone:'#2a2414',wall:'#2b2618',top:'#40371f',edge:'#9a8248',accent:'#e4ad6b',kinds:['crates','containers','bar','pillars','containers']},
  compound:{name:'Walled compound',floor:'#0f1711',grid:'#18251b',zone:'#173020',wall:'#1f3024',top:'#2e4834',edge:'#5f9468',accent:'#a4dd65',kinds:['block','L','ring','containers','crates']},
  hall:{name:'Atrium',floor:'#11151a',grid:'#1a2129',zone:'#182333',wall:'#222c37',top:'#33445a',edge:'#6c8aa8',accent:'#8fc4ff',kinds:['pillars','round','bar','T','round']},
  yard:{name:'Scrapyard',floor:'#171210',grid:'#241b16',zone:'#301e16',wall:'#2e221c',top:'#4a352b',edge:'#a06a4f',accent:'#f08270',kinds:['containers','crates','zig','round','zig']},
  lab:{name:'Laboratory',floor:'#0b1617',grid:'#132426',zone:'#0f2e2d',wall:'#192f31',top:'#25494a',edge:'#4fb3aa',accent:'#71d9d6',kinds:['ring','U','plus','round','pillars']},
};

function shapeRects(kind,x,y,s,random) {
  const t=26+Math.floor(random()*14),R=[];
  const add=(rx,ry,rw,rh)=>R.push({x:rx,y:ry,w:rw,h:rh});
  if(kind==='block'){const bw=s*(.5+random()*.45),bh=s*(.4+random()*.5);add(x+(s-bw)*random(),y+(s-bh)*random(),bw,bh);}
  else if(kind==='L'){add(x,y,s,t);add(x,y,t,s*(.6+random()*.4));}
  else if(kind==='U'){add(x,y,t,s);add(x,y+s-t,s,t);add(x+s-t,y,t,s);}
  else if(kind==='T'){add(x,y,s,t);add(x+s/2-t/2,y,t,s*(.65+random()*.35));}
  else if(kind==='plus'){add(x,y+s/2-t/2,s,t);add(x+s/2-t/2,y,t,s);}
  else if(kind==='ring') {
    const gap=74,side=Math.floor(random()*4),half=(s-gap)/2;
    const sides=[[x,y,s,t],[x,y+s-t,s,t],[x,y,t,s],[x+s-t,y,t,s]];
    sides.forEach(([rx,ry,rw,rh],i)=>{
      if(i!==side)return add(rx,ry,rw,rh);
      if(rw>rh){add(rx,ry,half,rh);add(rx+half+gap,ry,half,rh);}else{add(rx,ry,rw,half);add(rx,ry+half+gap,rw,half);}
    });
  } else if(kind==='pillars') {
    const p=26+Math.floor(random()*16),step=p+78;
    for(let px=x;px+p<=x+s;px+=step)for(let py=y;py+p<=y+s;py+=step)add(px,py,p,p);
  } else if(kind==='round') {
    const d=s*(.45+random()*.45),cx=x+s/2,cy=y+s/2;
    for(const [rw,rh] of [[d,d*.7],[d*.7,d]])R.push({x:cx-rw/2,y:cy-rh/2,w:rw,h:rh,round:{x:cx,y:cy,r:d/2}});
  } else if(kind==='bar'){const len=s*(.6+random()*.4);add(x+(s-len)*random(),y+(s-t)*random(),len,t);}
  else if(kind==='crates') {
    const n=3+Math.floor(random()*4);
    for(let i=0;i<n;i++){const c=30+Math.floor(random()*18);add(x+random()*(s-c),y+random()*(s-c),c,c);}
  } else if(kind==='containers') {
    const n=2+Math.floor(random()*2),len=s*(.6+random()*.4),off=(s-len)*random();
    for(let i=0;i<n;i++)add(x+off,y+i*40,len,40);
  } else if(kind==='zig'){const a=s*.55;add(x,y,a,t);add(x+a-t,y,t,a);add(x+a-t,y+a-t,s-a+t,t);}
  return R;
}
function transform(rects,x,y,s,random) {
  const flipX=random()<.5,flipY=random()<.5,transpose=random()<.5;
  return rects.map(r=>{
    let o={...r};
    if(transpose)o={...o,x:x+(r.y-y),y:y+(r.x-x),w:r.h,h:r.w};
    if(flipX)o.x=2*x+s-o.x-o.w;
    if(flipY)o.y=2*y+s-o.y-o.h;
    if(r.round)o.round={x:transpose?x+(r.round.y-y):r.round.x,y:transpose?y+(r.round.x-x):r.round.y,r:r.round.r};
    if(o.round){if(flipX)o.round.x=2*x+s-o.round.x;if(flipY)o.round.y=2*y+s-o.round.y;}
    return o;
  });
}
export function buildNav(walls,w,h,pad=20) {
  const cols=Math.ceil(w/CELL),rows=Math.ceil(h/CELL),blocked=new Uint8Array(cols*rows);
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    const cx=x*CELL+15,cy=y*CELL+15;
    if(cx<pad||cy<pad||cx>w-pad||cy>h-pad)blocked[y*cols+x]=1;
  }
  for(const wall of walls) {
    if(wall.hp<=0)continue;
    const x0=Math.max(0,Math.floor((wall.x-pad-15)/CELL)),x1=Math.min(cols-1,Math.ceil((wall.x+wall.w+pad-15)/CELL));
    const y0=Math.max(0,Math.floor((wall.y-pad-15)/CELL)),y1=Math.min(rows-1,Math.ceil((wall.y+wall.h+pad-15)/CELL));
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(rectContains(wall,x*CELL+15,y*CELL+15,pad))blocked[y*cols+x]=1;
  }
  return {cols,rows,blocked,w,h};
}
export const cellOf=(nav,p)=>clamp(Math.floor(p.y/CELL),0,nav.rows-1)*nav.cols+clamp(Math.floor(p.x/CELL),0,nav.cols-1);
export function floodReach(nav,from) {
  const reached=new Uint8Array(nav.cols*nav.rows),queue=new Int32Array(nav.cols*nav.rows);
  const start=cellOf(nav,from);reached[start]=1;queue[0]=start;let tail=1;
  for(let i=0;i<tail;i++) {
    const k=queue[i],x=k%nav.cols,y=(k-x)/nav.cols;
    for(const [nx,ny] of [[x+1,y],[x-1,y],[x,y+1],[x,y-1]]) {
      if(nx<0||ny<0||nx>=nav.cols||ny>=nav.rows)continue;
      const n=ny*nav.cols+nx;
      if(reached[n]||nav.blocked[n])continue;
      reached[n]=1;queue[tail++]=n;
    }
  }
  return reached;
}
export function generateMap(seed,difficulty=1) {
  const random=rng((seed^0x9e3779b9)>>>0),snap=v=>Math.round(v/CELL)*CELL;
  const themeId=Object.keys(THEMES)[Math.floor(random()*6)],theme=THEMES[themeId];
  const w=snap(1800+random()*1300+difficulty*170),h=snap(1320+random()*900+difficulty*120);
  const sx=random()<.5?0:1,sy=random()<.5?0:1;
  const X=f=>sx?w-90-f*(w-180):90+f*(w-180),Y=f=>sy?h-90-f*(h-180):90+f*(h-180);
  const P=(fx,fy)=>({x:Math.round(X(fx)),y:Math.round(Y(fy))}),between=(a,b)=>a+random()*(b-a);
  const start=P(0,0);
  const objectives=[P(between(.78,.98),between(.7,.98)),random()<.5?P(between(.15,.35),between(.6,.9)):P(between(.6,.9),between(.12,.35))];
  const uplink=P(between(.45,.55),between(.45,.55));
  const vipEscape=random()<.5?P(1,0):P(0,1);
  const exits=[{...start},P(.5,0),P(0,.5)];
  const waveSpawns=[P(1,0),P(0,1),P(1,1)];
  let walls=[];let group=0;
  const cs=280+Math.floor(random()*100),pad=55,empty=.12+random()*.14;
  for(let gy=70;gy+cs<=h-70;gy+=cs)for(let gx=70;gx+cs<=w-70;gx+=cs) {
    if(random()<empty)continue;
    const kind=theme.kinds[Math.floor(random()*theme.kinds.length)],s=cs-pad*2;
    const rects=transform(shapeRects(kind,gx+pad,gy+pad,s,random),gx+pad,gy+pad,s,random);
    const breakable=kind==='crates'||(!['pillars','round','ring'].includes(kind)&&random()<.42);
    group++;
    for(const r of rects)walls.push({x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.w),h:Math.round(r.h),hp:180,breakable,group,kind,round:r.round||null,tint:Math.floor(random()*3)});
  }
  if(themeId==='compound') {
    const m=230,t=24,gate=130;group++;
    const segs=[[m,m,w-2*m,t],[m,h-m-t,w-2*m,t],[m,m,t,h-2*m],[w-m-t,m,t,h-2*m]];
    for(const [x,y,ww,hh] of segs) {
      const horizontal=ww>hh,len=horizontal?ww:hh,half=(len-gate)/2;
      if(horizontal){walls.push({x,y,w:half,h:hh},{x:x+half+gate,y,w:half,h:hh});}
      else {walls.push({x,y,w:ww,h:half},{x,y:y+half+gate,w:ww,h:half});}
    }
    walls=walls.map(wl=>wl.hp?wl:{...wl,hp:180,breakable:false,group,kind:'perimeter',round:null,tint:0});
  }
  const clearings=[[start,280],...exits.map(e=>[e,110]),...objectives.map(o=>[o,120]),[uplink,170],[vipEscape,100],...waveSpawns.map(s=>[s,100])];
  walls=walls.filter(wl=>!clearings.some(([p,r])=>rectContains(wl,p.x,p.y,r)&&nearestRectDistance(wl,p)<r));
  // Carve until every key point is reachable from the start for a 20-unit body.
  const keys=[...objectives,uplink,vipEscape,...exits,...waveSpawns];
  for(let pass=0;pass<24;pass++) {
    const nav=buildNav(walls,w,h,20),reached=floodReach(nav,start);
    const missing=keys.find(k=>!reached[cellOf(nav,k)]);
    if(!missing)break;
    if(nav.blocked[cellOf(nav,missing)]){walls=walls.filter(wl=>!rectContains(wl,missing.x,missing.y,40));continue;}
    let best=-1,bestD=Infinity;
    for(let i=0;i<reached.length;i++)if(reached[i]){const d=Math.hypot((i%nav.cols)*CELL+15-missing.x,Math.floor(i/nav.cols)*CELL+15-missing.y);if(d<bestD){bestD=d;best=i;}}
    const from={x:(best%nav.cols)*CELL+15,y:Math.floor(best/nav.cols)*CELL+15};
    walls=walls.filter(wl=>!segmentRect(from.x,from.y,missing.x,missing.y,{x:wl.x-24,y:wl.y-24,w:wl.w+48,h:wl.h+48}));
  }
  walls.forEach((wl,i)=>wl.id=i);
  const nav=buildNav(walls,w,h,20),reached=floodReach(nav,start),open=[];
  for(let i=0;i<reached.length;i++)if(reached[i]){const p={x:(i%nav.cols)*CELL+15,y:Math.floor(i/nav.cols)*CELL+15};if(dist(p,start)>480)open.push(p);}
  const patrol=[];
  for(let i=0;i<80&&open.length;i++)patrol.push(open.splice(Math.floor(random()*open.length),1)[0]);
  const zones=Array.from({length:4+Math.floor(random()*4)},()=>({x:snap(random()*(w-500)),y:snap(random()*(h-400)),w:snap(180+random()*320),h:snap(150+random()*250)}));
  const lines=[...Array.from({length:2},()=>({x1:0,y1:snap(between(200,h-200)),x2:w,y2:0})).map(l=>({...l,y2:l.y1})),
    ...Array.from({length:2},()=>({y1:0,x1:snap(between(200,w-200)),y2:h,x2:0})).map(l=>({...l,x2:l.x1}))];
  return {w,h,theme:themeId,walls,start,exit:{...start,r:43},exits,objectives,uplink,vipEscape,waveSpawns,patrol,zones,lines,roverStart:{...objectives[0]}};
}
function nearestRectDistance(r,p){return Math.hypot(Math.max(r.x-p.x,0,p.x-r.x-r.w),Math.max(r.y-p.y,0,p.y-r.y-r.h));}
export function podAllowed(map,p,objectives=map.objectives) {
  if(p.x<60||p.y<60||p.x>map.w-60||p.y>map.h-60)return false;
  if(map.walls.some(wl=>wl.hp>0&&rectContains(wl,p.x,p.y,16)))return false;
  return objectives.every(o=>dist(o,p)>=350);
}
