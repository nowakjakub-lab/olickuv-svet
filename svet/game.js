'use strict';
/* Olíčkův svět – nekonečný svět strážce Olivera.
   DŮLEŽITÉ PRAVIDLO: uložený svět se nesmí nikdy ztratit ani rozbít.
   - Každá změna formátu uložení zvýší SAVE_VERSION a přidá migraci do MIGRATIONS.
   - Terén se generuje ze semínka (seed) stejně pořád; nové věci v terénu přidávej
     novou vrstvou šumu, nikdy neměň stávající vzorce (jinak by se posunuly lesy a jezera
     pod už postavenými stavbami).                                                         */
{
const SAVE_KEY='olicek-svet',SAVE_VERSION=1,PHOTO_KEY='olicek-foto';
const $=id=>document.getElementById(id);
const cv=$('cv');let g=cv.getContext('2d');
let W=innerWidth,H=innerHeight,DPR=1,TW=64,LP=false;
const cam={x:0,y:0};
const DAY=480,SAP=150;
const rand=Math.random;

/* ---------------- šum a terén ---------------- */
let SEED=1;
function hash(x,y,s){let h=(Math.imul(x|0,374761393)+Math.imul(y|0,668265263)+Math.imul((SEED+s*7919)|0,1442695041))|0;h=Math.imul(h^(h>>>13),1274126177);h^=h>>>16;return(h>>>0)/4294967296}
function vn(x,y,s){const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf);
 const a=hash(xi,yi,s),b=hash(xi+1,yi,s),c=hash(xi,yi+1,s),d=hash(xi+1,yi+1,s);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v}
function fbm(x,y,s){let t=0,a=.5,f=1;for(let o=0;o<4;o++){t+=a*vn(x*f,y*f,s+o*13);a*=.5;f*=2}return t/.9375}
const CH=32,chunks=new Map();
const GR=[],WA=[],SA=[],RO=[];
for(let k=0;k<16;k++){GR.push(`hsl(${86+k*1.4},${38+(k%2)*2}%,${30+k*.9}%)`);WA.push(`hsl(${206-k*.6},58%,${34+k*1.1}%)`);SA.push(`hsl(42,${40+k%3*3}%,${62+k*.7}%)`);RO.push(`hsl(35,${4+k%3*2}%,${42+k}%)`)}
// terén: 0 tráva, 1 voda, 2 písek, 3 skála ; stromy: 0 nic, 1 listnatý, 2 jehličnatý, 3 stromek
function chunk(cx,cy){const key=(cx+50000)*100000+(cy+50000);let c=chunks.get(key);if(c)return c;
 const n=CH*CH;c={t:new Uint8Array(n),tr:new Uint8Array(n),v:new Uint8Array(n),sh:new Uint8Array(n),h:new Uint8Array(n)};
 for(let j=0;j<CH;j++)for(let i=0;i<CH;i++){const x=cx*CH+i,y=cy*CH+j,d2=x*x+y*y,k=j*CH+i;
  let h=fbm(x/56,y/56,1);h+=(.56-h)*Math.exp(-d2/420);
  const m=fbm(x/26,y/26,2);let t=0,tr=0;
  if(h<.33)t=1;else if(h<.36)t=2;else if(h>.73)t=3;
  else if(d2>45){if(m>.54){if(hash(x,y,3)<.82)tr=(m>.6||hash(x,y,4)<.35)?2:1}else if(hash(x,y,5)<.025)tr=1}
  c.t[k]=t;c.tr[k]=tr;c.h[k]=Math.max(0,Math.min(255,h*255|0));c.v[k]=hash(x,y,6)*256|0;c.sh[k]=Math.max(0,Math.min(15,(fbm(x/9,y/9,7)-.2)*28|0))}
 chunks.set(key,c);return c}
const K=(x,y)=>(x+1e6)*2e6+(y+1e6);
const KX=k=>Math.floor(k/2e6)-1e6,KY=k=>k%2e6-1e6;
let roads=new Set(),tov=new Map(),rk=new Map(),tt=new Map(),occ=new Map(),bmap=new Map(),veh=[];
let S=null;
function base(x,y){const cx=Math.floor(x/CH),cy=Math.floor(y/CH);return[chunk(cx,cy),(y-cy*CH)*CH+(x-cx*CH)]}
function terr(x,y){const k=K(x,y);if(tt.has(k))return tt.get(k);const[c,n]=base(x,y);return c.t[n]}
function tree(x,y){const k=K(x,y);if(tov.has(k)){const o=tov.get(k);if(!o)return 0;return S.time-o.p>SAP?o.k:3}
 if(tt.has(k))return 0;const[c,n]=base(x,y);return c.tr[n]}

/* ---------------- stavby a suroviny ---------------- */
const RES={wood:['Dřevo','#9a6236'],stone:['Kámen','#a3a3a3'],food:['Jídlo','#e9b949'],plank:['Prkna','#e0a86a'],goods:['Zboží','#5a9be0']};
const B={
 hq:{n:'Strážní věž',sz:2,cost:{},jobs:0,store:1,d:'Domov strážce Olivera a hlavní sklad celého světa.'},
 house:{n:'Dům',sz:1,cost:{m:100,wood:4},jobs:0,need:{food:4},d:'Bydlí tu až 5 lidí. Potřebují jídlo z farmy.'},
 farm:{n:'Farma',sz:2,cost:{m:300,wood:8},jobs:2,out:'food',d:'Pěstuje obilí a vozí jídlo lidem.'},
 lumber:{n:'Dřevorubec',sz:1,cost:{m:150,wood:2},jobs:2,out:'wood',r:5,d:'Kácí stromy v okolí a vozí dřevo.'},
 forester:{n:'Lesník',sz:1,cost:{m:120,wood:2},jobs:1,r:4,d:'Sází nové stromky, aby les nezmizel.'},
 quarry:{n:'Lom',sz:1,cost:{m:250,wood:6},jobs:2,out:'stone',r:4,d:'Láme kámen ze šedých skal v okolí.'},
 saw:{n:'Pila',sz:1,cost:{m:400,wood:10,stone:4},jobs:2,out:'plank',need:{wood:6},d:'Z dřeva řeže prkna.'},
 factory:{n:'Továrna',sz:2,cost:{m:800,plank:10,stone:10},jobs:3,out:'goods',need:{plank:6,stone:6},d:'Z prken a kamene vyrábí zboží.'},
 shop:{n:'Obchod',sz:1,cost:{m:300,plank:6},jobs:1,need:{goods:6},d:'Prodává lidem zboží a vydělává peníze.'},
 store:{n:'Sklad',sz:1,cost:{m:400,plank:10,stone:6},jobs:1,store:1,d:'Schová suroviny a rozváží je dál. Hodí se daleko od věže.'},
};
const GROUPS=[['Mapa a cesty',['look','road','bull']],['Bydlení a jídlo',['house','farm']],['Les a dřevo',['lumber','forester','saw']],['Kámen',['quarry']],['Výroba a obchod',['factory','shop','store']]];
const TOOLS=GROUPS.flatMap(x=>x[1]);
const TN={look:'Prohlížet',road:'Silnice',bull:'Bourat'};
const RCOST=5;
const costText=c=>Object.entries(c).map(([r,v])=>r==='m'?v+' Kč':v+' '+RES[r][0].toLowerCase()).join(' · ');

/* ---------------- úkoly od Olivera ---------------- */
const cnt=t=>S.b.reduce((n,b)=>n+(b.t===t),0);
const popu=()=>S.b.reduce((n,b)=>n+(b.pop||0),0);
const Q=[
 {t:'Postav 3 domy u silnice',h:'Vyber vlevo Dům a ťukni na zelenou louku hned vedle silnice.',f:()=>cnt('house'),n:3,r:{m:300,wood:10}},
 {t:'Postav farmu, lidé mají hlad',h:'Farma je velká, potřebuje volné místo 2×2 u silnice. Náklaďák pak rozveze jídlo do domů.',f:()=>cnt('farm'),n:1,r:{m:200,food:10}},
 {t:'Postav dřevorubce u lesa',h:'Dřevorubec kácí stromy kolem sebe. Postav ho na kraj lesa a spoj silnicí.',f:()=>cnt('lumber'),n:1,r:{m:200}},
 {t:'Měj 15 obyvatel',h:'Lidé přibývají, když mají v domě jídlo. Postav víc domů.',f:popu,n:15,r:{m:400,wood:10}},
 {t:'Postav lesníka',h:'Lesník sází stromky, aby les nikdy nezmizel. Dej ho k dřevorubci.',f:()=>cnt('forester'),n:1,r:{m:200}},
 {t:'Postav lom u skal',h:'Šedé skály najdeš, když posuneš mapu. Lom musí stát blízko nich.',f:()=>cnt('quarry'),n:1,r:{m:300}},
 {t:'Postav pilu',h:'Pila dostane dřevo od dřevorubce a udělá z něj prkna.',f:()=>cnt('saw'),n:1,r:{m:300}},
 {t:'Vyrob 30 prken',h:'Pila potřebuje dřevo a dělníky. Silnice musí vést k dřevorubci i k věži.',f:()=>S.made.plank||0,n:30,r:{m:500}},
 {t:'Postav továrnu',h:'Továrna potřebuje prkna a kámen a vyrábí zboží.',f:()=>cnt('factory'),n:1,r:{m:500}},
 {t:'Postav obchod',h:'V obchodě si lidé kupují zboží a ty dostáváš peníze.',f:()=>cnt('shop'),n:1,r:{m:500}},
 {t:'Měj 50 obyvatel',h:'Víc domů a víc farem. Pozor, aby měli všichni jídlo.',f:popu,n:50,r:{m:1000,plank:10}},
 {t:'Postav sklad daleko od věže',h:'Sklad pomáhá rozvážet suroviny ve velkém městě.',f:()=>cnt('store'),n:1,r:{m:500}},
 {t:'Vydělej celkem 10 000 Kč',h:'Peníze přinášejí daně, obchody a náklaďáky, které vozí suroviny.',f:()=>S.earned,n:10000,r:{m:2000}},
 {t:'Měj 150 obyvatel',h:'Velké město potřebuje hodně farem a lesů.',f:popu,n:150,r:{m:3000}},
];

/* ---------------- uložení, verze a migrace ---------------- */
const MIGRATIONS={ /* 1:(s)=>{...; s.v=2} – sem přidávej převody starých uložení */ };
function freshWorld(){
 SEED=(rand()*1e9)|0;
 S={v:SAVE_VERSION,seed:SEED,time:DAY*8/24,m:2500,earned:0,made:{},store:{wood:40,stone:12,food:24,plank:10,goods:0},
  b:[],nid:1,q:0,intro:0,snd:1,mus:0,speed:1,cam:{x:1,y:3,z:64},roads:[],tov:[],rk:[],tt:[],veh:[]};
 roads=new Set();tov=new Map();rk=new Map();tt=new Map();occ=new Map();bmap=new Map();veh=[];
 for(let y=-6;y<=8;y++)for(let x=-7;x<=8;x++){if(terr(x,y)!==0)tt.set(K(x,y),0);if(x*x+y*y<30)tov.set(K(x,y),0)}
 addB('hq',-1,-1);
 for(let x=-5;x<=6;x++)roads.add(K(x,1));
 for(let y=2;y<=5;y++)roads.add(K(1,y));
 const h=addB('house',2,2);h.pop=3;
 recompute();
}
function addB(t,x,y){const b={id:S.nid++,t,x,y,w:0,pop:t==='house'?1:0,st:{},inc:{},out:0,tm:0,busy:0,eat:0,gr:0,fed:1,ev:'',dt:rand()};
 S.b.push(b);bmap.set(b.id,b);const sz=B[t].sz;for(let j=0;j<sz;j++)for(let i=0;i<sz;i++){occ.set(K(x+i,y+j),b.id);tov.set(K(x+i,y+j),0)}return b}
function save(){if(!S)return;S.cam={x:cam.x,y:cam.y,z:TW};S.roads=[...roads];S.tov=[...tov];S.rk=[...rk];S.tt=[...tt];
 S.veh=veh.map(v=>({src:v.src,dst:v.dst,r:v.r,n:v.n,pts:v.pts,keys:v.keys,seg:v.seg,f:v.f,back:v.back}));
 try{localStorage.setItem(SAVE_KEY,JSON.stringify(S))}catch(e){}}
function migrate(s){while(s.v<SAVE_VERSION&&MIGRATIONS[s.v])MIGRATIONS[s.v](s);return s}
function loadFrom(s){
 s=migrate(s);if(!s||!Array.isArray(s.b))throw new Error('bad');
 S=s;SEED=S.seed;chunks.clear();
 roads=new Set(S.roads);tov=new Map(S.tov);rk=new Map(S.rk);tt=new Map(S.tt);occ=new Map();bmap=new Map();
 S.made=S.made||{};S.store=S.store||{};for(const r in RES)S.store[r]=S.store[r]||0;
 for(const b of S.b){bmap.set(b.id,b);const sz=B[b.t].sz;for(let j=0;j<sz;j++)for(let i=0;i<sz;i++)occ.set(K(b.x+i,b.y+j),b.id)}
 veh=(S.veh||[]).filter(v=>bmap.has(v.src)&&bmap.has(v.dst));
 cam.x=S.cam.x;cam.y=S.cam.y;TW=S.cam.z||64;recompute()}
function load(){try{const raw=localStorage.getItem(SAVE_KEY);if(!raw)return false;loadFrom(JSON.parse(raw));return true}catch(e){return false}}
const encode=s=>btoa(unescape(encodeURIComponent(s)));
const decode=s=>decodeURIComponent(escape(atob(s.trim())));

/* ---------------- logika ---------------- */
const DIRS=[[1,0],[-1,0],[0,1],[0,-1]];
const center=b=>{const s=B[b.t].sz;return[b.x+s/2,b.y+s/2]};
function aroundRoads(b){const s=B[b.t].sz,r=[];
 for(let i=0;i<s;i++){for(const[x,y]of[[b.x+i,b.y-1],[b.x+i,b.y+s],[b.x-1,b.y+i],[b.x+s,b.y+i]]){const k=K(x,y);if(roads.has(k))r.push(k)}}return r}
function bfs(b,visit){const prev=new Map(),q=aroundRoads(b);q.forEach(k=>prev.set(k,-1));const seen=new Set([b.id]);let fb=null;
 for(let h=0;h<q.length;h++){const k=q[h],x=KX(k),y=KY(k);
  for(const[dx,dy]of DIRS){const nk=K(x+dx,y+dy);
   if(roads.has(nk)){if(!prev.has(nk)){prev.set(nk,k);q.push(nk)}continue}
   const id=occ.get(nk);if(id===undefined||seen.has(id))continue;seen.add(id);const c=bmap.get(id),r=visit(c);
   if(r===1)return mk(b,k,prev,c);if(r===2&&!fb)fb=mk(b,k,prev,c)}}
 return fb}
function mk(b,k,prev,c){const keys=[];for(let t=k;t!==-1;t=prev.get(t))keys.push(t);keys.reverse();
 return{c,keys,pts:[center(b),...keys.map(t=>[KX(t)+.5,KY(t)+.5]),center(c)]}}
function send(b,p,r,n){const c=p.c;c.inc[r]=(c.inc[r]||0)+n;b.busy=(b.busy||0)+1;veh.push({src:b.id,dst:c.id,r,n,pts:p.pts,keys:p.keys,seg:0,f:0,back:0})}
function recompute(){for(const b of S.b)b.rd=aroundRoads(b).length>0;
 veh=veh.filter(v=>{const s=bmap.get(v.src),d=bmap.get(v.dst);if(s&&d&&v.keys.every(k=>roads.has(k)))return true;
  if(!v.back&&v.n){if(d)d.inc[v.r]=Math.max(0,(d.inc[v.r]||0)-v.n);if(s){if(B[s.t].store)S.store[v.r]+=v.n;else s.out+=v.n}}
  if(s)s.busy=Math.max(0,s.busy-1);return false})}
function nearest(b,R,ok){const[cx,cy]=center(b);let best=null,bd=1e9;
 for(let y=Math.floor(cy-R);y<=cy+R;y++)for(let x=Math.floor(cx-R);x<=cx+R;x++){const d=(x+.5-cx)**2+(y+.5-cy)**2;if(d<=R*R&&d<bd&&!occ.has(K(x,y))&&!roads.has(K(x,y))&&ok(x,y)){bd=d;best=[x,y]}}return best}
function made(r,n=1){S.made[r]=(S.made[r]||0)+n}
function earn(n,at){S.m+=n;S.earned+=n;if(at)flo.push({x:at[0],y:at[1],z:.8,t:0,s:'+'+n,c:'#ffd84a'})}
function assignWorkers(){let a=popu();for(const b of S.b){const j=B[b.t].jobs;if(!j)continue;b.w=Math.min(j,a);a-=b.w}}
function dispatch(dt){
 for(const b of S.b){b.dt-=dt;if(b.dt>0||!b.rd)continue;b.dt=1.2+rand()*.6;const d=B[b.t];
  if(d.out&&b.out>=1&&!b.busy){const r=d.out;
   const p=bfs(b,c=>{const cd=B[c.t];if(cd.need&&cd.need[r]!==undefined)return(c.st[r]||0)+(c.inc[r]||0)+1<=cd.need[r]?1:0;return cd.store?2:0});
   if(p){const n=Math.min(3,b.out);b.out-=n;send(b,p,r,n)}}
  if(d.store&&(b.busy||0)<3){let want=null;
   const p=bfs(b,c=>{const cd=B[c.t];if(!cd.need)return 0;for(const r in cd.need){if((S.store[r]||0)>=1&&(c.st[r]||0)+(c.inc[r]||0)<=cd.need[r]/2){want=r;return 1}}return 0});
   if(p&&want){const c=p.c,n=Math.min(3,Math.floor(S.store[want]),B[c.t].need[want]-(c.st[want]||0)-(c.inc[want]||0));if(n>0){S.store[want]-=n;send(b,p,want,n)}}}}}
function work(b,dt){const d=B[b.t];
 if(b.t==='house'){if(!b.rd){b.s='road';return}
  b.eat+=dt;if(b.eat>=40){b.eat=0;if((b.st.food||0)>=1){b.st.food--;b.fed=1}else b.fed=0}
  b.gr+=dt;if(b.gr>=18){b.gr=0;if(b.fed&&b.pop<5)b.pop++;else if(!b.fed&&b.pop>1)b.pop--}
  b.s=b.fed?'':'hungry';return}
 if(!d.jobs){b.s='';return}
 b.s=!b.rd?'road':!b.w?'work':b.ev;if(!b.w)return;
 b.tm+=dt*b.w/d.jobs;
 switch(b.t){
  case'lumber':if(b.tm>=8){b.tm=0;if(b.out>=6){b.ev='full';break}const t=nearest(b,d.r,(x,y)=>{const k=tree(x,y);return k===1||k===2});
   if(t){tov.set(K(t[0],t[1]),0);b.out++;made('wood');b.ev='';chips.push({x:t[0]+.5,y:t[1]+.5,t:0});if(onScreen(t[0],t[1]))sfx('chop')}else b.ev='trees'}break;
  case'forester':if(b.tm>=9){b.tm=0;const[cx,cy]=center(b);for(let k=0;k<14;k++){const x=Math.floor(cx+(rand()*2-1)*d.r),y=Math.floor(cy+(rand()*2-1)*d.r),kk=K(x,y);
   if(terr(x,y)===0&&!roads.has(kk)&&!occ.has(kk)&&!tree(x,y)){tov.set(kk,{p:S.time,k:rand()<.5?1:2});break}}}break;
  case'farm':if(b.tm>=9){b.tm=0;if(b.out<8){b.out++;made('food');b.ev=''}else b.ev='full'}break;
  case'quarry':if(b.tm>=10){b.tm=0;if(b.out>=6){b.ev='full';break}const t=nearest(b,d.r,(x,y)=>terr(x,y)===3);
   if(t){const k=K(t[0],t[1]),l=(rk.has(k)?rk.get(k):30)-1;if(l<=0){rk.delete(k);tt.set(k,0)}else rk.set(k,l);b.out++;made('stone');b.ev=''}else b.ev='rocks'}break;
  case'saw':if(b.tm>=6){if((b.st.wood||0)>=1&&b.out<8){b.tm=0;b.st.wood--;b.out++;made('plank');b.ev=''}else{b.tm=6;b.ev=b.out>=8?'full':'input'}}break;
  case'factory':if(b.tm>=10){if((b.st.plank||0)>=1&&(b.st.stone||0)>=1&&b.out<8){b.tm=0;b.st.plank--;b.st.stone--;b.out+=2;made('goods',2);b.ev=''}else{b.tm=10;b.ev=b.out>=8?'full':'input'}}
   if(b.ev===''&&rand()<dt*2.5)smoke.push({x:b.x+.45,y:b.y+.45,z:2.1,t:0});break;
  case'shop':if(b.tm>=6){if((b.st.goods||0)>=1){b.tm=0;b.st.goods--;earn(40,center(b));sfx('coin');b.ev=''}else{b.tm=6;b.ev='input'}}break;
 }}
function moveV(v,dt){let d=dt*1.7;while(d>0&&v.seg<v.pts.length-1){const a=v.pts[v.seg],c=v.pts[v.seg+1],L=Math.hypot(c[0]-a[0],c[1]-a[1])||.001,rem=(1-v.f)*L;
 if(d<rem){v.f+=d/L;d=0}else{d-=rem;v.seg++;v.f=0}}return v.seg>=v.pts.length-1}
function arrive(v){if(!v.back){const c=bmap.get(v.dst);
  if(c){c.inc[v.r]=Math.max(0,(c.inc[v.r]||0)-v.n);if(B[c.t].store)S.store[v.r]=(S.store[v.r]||0)+v.n;else c.st[v.r]=(c.st[v.r]||0)+v.n;
   earn(Math.round(v.n*(2+v.keys.length*.5)),center(c))}
  v.n=0;v.pts=v.pts.slice().reverse();v.keys=v.keys.slice().reverse();v.seg=0;v.f=0;v.back=1;return false}
 const s=bmap.get(v.src);if(s)s.busy=Math.max(0,s.busy-1);return true}
let taxT=0,secT=0;
function sim(dt){S.time+=dt;
 secT+=dt;if(secT>=1){secT=0;assignWorkers()}
 taxT+=dt;if(taxT>=10){taxT=0;const p=popu();if(p){S.m+=p;S.earned+=p}}
 for(const b of S.b)work(b,dt);
 dispatch(dt);
 veh=veh.filter(v=>!(moveV(v,dt)&&arrive(v)));
}

/* ---------------- kamera a kreslení ---------------- */
function P(x,y,z=0){return[W/2+(x-y-(cam.x-cam.y))*TW/2,H/2+(x+y-(cam.x+cam.y))*TW/4-z*TW/2]}
function S2W(sx,sy){const a=(sx-W/2)/(TW/2)+(cam.x-cam.y),b=(sy-H/2)/(TW/4)+(cam.x+cam.y);return[(a+b)/2,(b-a)/2]}
function onScreen(x,y){const[a,b]=P(x,y);return a>-50&&a<W+50&&b>-50&&b<H+50}
function poly(pts,col){if(LP)return;g.fillStyle=col;g.beginPath();g.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)g.lineTo(pts[i][0],pts[i][1]);g.closePath();g.fill()}
function rectW(x0,y0,x1,y1,col,z=0){poly([P(x0,y0,z),P(x1,y0,z),P(x1,y1,z),P(x0,y1,z)],col)}
function prism(x,y,w,d,h,cl,cr,ct,z=0){if(LP)return;const a=P(x,y+d,z),b=P(x+w,y+d,z),c=P(x+w,y,z),A=P(x,y+d,z+h),Bq=P(x+w,y+d,z+h),C=P(x+w,y,z+h),D=P(x,y,z+h);
 poly([a,b,Bq,A],cl);poly([b,c,C,Bq],cr);if(ct)poly([D,C,Bq,A],ct)}
function gable(x,y,w,d,z,rh,front,back,end,ax){if(LP)return;
 if(ax==='x'){const m=y+d/2;poly([P(x,y,z),P(x+w,y,z),P(x+w,m,z+rh),P(x,m,z+rh)],back);poly([P(x+w,y,z),P(x+w,y+d,z),P(x+w,m,z+rh)],end);poly([P(x,y+d,z),P(x+w,y+d,z),P(x+w,m,z+rh),P(x,m,z+rh)],front)}
 else{const m=x+w/2;poly([P(x,y,z),P(x,y+d,z),P(m,y+d,z+rh),P(m,y,z+rh)],back);poly([P(x,y+d,z),P(x+w,y+d,z),P(m,y+d,z+rh)],end);poly([P(x+w,y,z),P(x+w,y+d,z),P(m,y+d,z+rh),P(m,y,z+rh)],front)}}
let dark=0;
function win(f,x,y,w,d,h,u,v,uw,vh,z=0){let q;
 if(f==='L')q=[P(x+u*w,y+d,z+v*h),P(x+(u+uw)*w,y+d,z+v*h),P(x+(u+uw)*w,y+d,z+(v+vh)*h),P(x+u*w,y+d,z+(v+vh)*h)];
 else q=[P(x+w,y+u*d,z+v*h),P(x+w,y+(u+uw)*d,z+v*h),P(x+w,y+(u+uw)*d,z+(v+vh)*h),P(x+w,y+u*d,z+(v+vh)*h)];
 g.fillStyle=LP?`rgba(255,212,120,${Math.min(1,dark*1.4)})`:(f==='L'?'#4f6f86':'#6d8fa6');g.beginPath();g.moveTo(q[0][0],q[0][1]);for(let i=1;i<4;i++)g.lineTo(q[i][0],q[i][1]);g.closePath();g.fill()}
function circ(sx,sy,r,col){if(LP)return;g.fillStyle=col;g.beginPath();g.arc(sx,sy,Math.max(.5,r),0,7);g.fill()}
function ell(sx,sy,rx,ry,col){if(LP)return;g.fillStyle=col;g.beginPath();g.ellipse(sx,sy,Math.max(.5,rx),Math.max(.5,ry),0,0,7);g.fill()}
let SV=[.5,.5],SHA=.25;
function hull(p){p.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]),lo=[],up=[];
 for(const q of p){while(lo.length>=2&&cr(lo[lo.length-2],lo[lo.length-1],q)<=0)lo.pop();lo.push(q)}
 for(let i=p.length-1;i>=0;i--){const q=p[i];while(up.length>=2&&cr(up[up.length-2],up[up.length-1],q)<=0)up.pop();up.push(q)}up.pop();lo.pop();return lo.concat(up)}
function shadow(x,y,w,d,h=.5){if(LP||SHA<=0)return;const vx=SV[0]*h,vy=SV[1]*h;
 poly(hull([[x,y],[x+w,y],[x+w,y+d],[x,y+d],[x+vx,y+vy],[x+w+vx,y+vy],[x+w+vx,y+d+vy],[x+vx,y+d+vy]]).map(q=>P(q[0],q[1])),`rgba(12,30,14,${SHA})`)}

function drawRoad(i,j,a){const e=.16,c=.24;
 const arms=(m,col)=>{rectW(i+m,j+m,i+1-m,j+1-m,col);if(a[0])rectW(i+m,j+m,i+1,j+1-m,col);if(a[1])rectW(i,j+m,i+1-m,j+1-m,col);if(a[2])rectW(i+m,j+m,i+1-m,j+1,col);if(a[3])rectW(i+m,j,i+1-m,j+1-m,col)};
 arms(e,'#8c8a80');arms(c,'#4c5157');
 if(TW>=44){const w=.025;if(a[0])rectW(i+.62,j+.5-w,i+.86,j+.5+w,'#e8e2c4');if(a[1])rectW(i+.14,j+.5-w,i+.38,j+.5+w,'#e8e2c4');if(a[2])rectW(i+.5-w,j+.62,i+.5+w,j+.86,'#e8e2c4');if(a[3])rectW(i+.5-w,j+.14,i+.5+w,j+.38,'#e8e2c4')}}
function drawTree(i,j,k,v){if(LP)return;const ox=((v&15)/15-.5)*.36,oy=((v>>4)/15-.5)*.36,[sx,sy]=P(i+.5+ox,j+.5+oy),s=TW*(.82+(v%9)/30);
 if(k===3){ell(sx,sy,s*.08,s*.03,'rgba(15,35,10,.3)');g.fillStyle='#6a4a2a';g.fillRect(sx-1,sy-s*.12,2,s*.12);circ(sx,sy-s*.14,s*.07,'#5aa04a');return}
 if(SHA>0){const[qx,qy]=P(i+.5+ox+SV[0]*.45,j+.5+oy+SV[1]*.45);ell(qx,qy,s*.22,s*.1,`rgba(12,30,14,${SHA*1.1})`)}
 if(TW<36){if(k===2){poly([[sx,sy-s*.6],[sx+s*.16,sy-s*.05],[sx-s*.16,sy-s*.05]],'#2d5a34')}else circ(sx,sy-s*.3,s*.2,'#3b7a33');return}
 if(k===1){g.fillStyle='#5e4026';g.fillRect(sx-s*.025,sy-s*.25,s*.05,s*.25);
  const tn=v%3;const D=['#2a5e26','#33652a','#2f5a22'][tn],M=['#3a7d32','#467f30','#3f7a2c'][tn],L=['#5aa244','#68a63f','#5e9c3a'][tn];circ(sx-s*.12,sy-s*.31,s*.15,D);circ(sx+s*.12,sy-s*.33,s*.15,D);circ(sx,sy-s*.3,s*.14,D);circ(sx-s*.06,sy-s*.45,s*.16,M);circ(sx+s*.08,sy-s*.43,s*.14,M);circ(sx-s*.09,sy-s*.5,s*.09,L);circ(sx+s*.03,sy-s*.55,s*.07,L);circ(sx-s*.15,sy-s*.38,s*.06,L)}
 else{g.fillStyle='#5e4026';g.fillRect(sx-s*.02,sy-s*.12,s*.04,s*.12);
  for(let l=0;l<3;l++){const yb=sy-s*(.08+l*.17),w=s*(.2-l*.045),ht=s*.3;poly([[sx,yb-ht],[sx+w,yb],[sx-w,yb]],'#234a2b');poly([[sx,yb-ht],[sx,yb],[sx-w,yb]],'#2f6238')}}}
function drawRocks(i,j,v,left){if(LP)return;const n=left>20?3:left>8?2:1;
 for(let r=0;r<n;r++){const ox=.3+((v>>(r*2))&3)*.13,oy=.3+((v>>(r*2+1))&3)*.12,[sx,sy]=P(i+ox,j+oy),s=TW*(.12+r*.03);
  poly([[sx-s,sy],[sx-s*.7,sy-s*.9],[sx+s*.2,sy-s*1.1],[sx+s,sy-s*.3],[sx+s*.8,sy+s*.2]],'#8b8b86');poly([[sx-s*.7,sy-s*.9],[sx+s*.2,sy-s*1.1],[sx+s*.1,sy-s*.4],[sx-s*.5,sy-s*.3]],'#b0afa8')}}

const BODY=[['#e9dcc0','#f6ead0'],['#d7b9a1','#e6cbb4'],['#c9d3d8','#dde5e9'],['#e4c88f','#f0d8a5']],ROOF=[['#9c3b2a','#b84a36'],['#5b4a42','#6e5a50'],['#3f5d6e','#4f7386'],['#8a4f2a','#a3613a']];
const DRAW={
 hq(b){const{x,y}=b;shadow(x+.1,y+.1,1.8,1.8,.4);shadow(x+.6,y+.6,.8,.8,2.4);prism(x+.1,y+.1,1.8,1.8,.35,'#7d7a72','#959188','#a9a59a');
  for(let k=0;k<4;k++){prism(x+.1+k*.45,y+1.75,.15,.15,.15,'#7d7a72','#959188','#b3afa4',.35);prism(x+1.75,y+.1+k*.45,.15,.15,.15,'#7d7a72','#959188','#b3afa4',.35)}
  prism(x+.6,y+.6,.8,.8,2,'#8e8a80','#aaa699','#bdb8aa',.35);win('L',x+.6,y+.6,.8,.8,2,.38,.55,.24,.18,.35);win('R',x+.6,y+.6,.8,.8,2,.38,.55,.24,.18,.35);win('R',x+.6,y+.6,.8,.8,2,.38,.2,.24,.18,.35);
  for(const[a,c]of[[0,0],[.6,0],[0,.6],[.6,.6]])prism(x+.6+a,y+.6+c,.2,.2,.2,'#8e8a80','#aaa699','#c8c3b4',2.35);
  if(!LP){const[px,py]=P(x+1,y+1,2.35);g.strokeStyle='#4a3a2a';g.lineWidth=Math.max(1,TW*.025);g.beginPath();g.moveTo(px,py);g.lineTo(px,py-TW*.45);g.stroke();
   const wv=Math.sin(S.time*4)*TW*.03;poly([[px,py-TW*.45],[px+TW*.28,py-TW*.38+wv],[px,py-TW*.3]],'#2f9e5c')}},
 house(b){const{x,y}=b,v=b.id%4,r=(b.id>>2)%4,ax=b.id%2?'x':'y',c=BODY[v],rf=ROOF[r];shadow(x+.18,y+.18,.64,.64,.72);
  prism(x+.18,y+.18,.64,.64,.42,c[0],c[1]);win('L',x+.18,y+.18,.64,.64,.42,.15,.35,.2,.3);win('R',x+.18,y+.18,.64,.64,.42,.2,.35,.2,.3);win('R',x+.18,y+.18,.64,.64,.42,.6,.35,.2,.3);
  prism(x+.55,y+.75,.12,.07,.25,'#5a3a22','#6a4a2a');
  prism(x+.3,y+.3,.1,.1,.35,'#7a5a4a','#8a6a5a','#5a4a40',.5);
  gable(x+.12,y+.12,.76,.76,.42,.32,rf[0],rf[1],c[0],ax)},
 farm(b){const{x,y}=b,ripe=.5+.5*Math.sin(S.time/60);rectW(x+.05,y+.05,x+1.95,y+1.95,'#7a5a32');
  const col=`hsl(${48-ripe*20},${55+ripe*15}%,${42+ripe*10}%)`;for(let k=0;k<6;k++)rectW(x+.1,y+.95+k*.16,x+1.9,y+1.05+k*.16,col);
  for(let k=0;k<4;k++)rectW(x+1+k*.23,y+.1,x+1.15+k*.23,y+.9,'#5f9a3a');
  shadow(x+.1,y+.1,.8,.7,.8);shadow(x+.75,y+.08,.22,.22,1);prism(x+.1,y+.1,.8,.7,.45,'#9a3324','#b23e2c');win('L',x+.1,y+.1,.8,.7,.45,.38,.0,.24,.6);
  gable(x+.05,y+.05,.9,.8,.45,.35,'#4b3a33','#5a4840','#9a3324','x');
  prism(x+.75,y+.08,.22,.22,1,'#a9b0b4','#c6ccd0','#d7dde0');},
 lumber(b){const{x,y}=b;shadow(x+.2,y+.2,.55,.45,.6);prism(x+.2,y+.2,.55,.45,.35,'#7a4f2c','#8f5f36');win('R',x+.2,y+.2,.55,.45,.35,.3,.4,.3,.3);
  gable(x+.15,y+.15,.65,.55,.35,.25,'#3e4a35','#4b5a40','#7a4f2c','x');
  const n=Math.min(6,b.out);for(let k=0;k<n;k++){const[sx,sy]=P(x+.3+(k%3)*.15,y+.85,.06+Math.floor(k/3)*.1);ell(sx,sy,TW*.05,TW*.05,'#8a5a30');circ(sx,sy,TW*.03,'#d8b07a')}},
 forester(b){const{x,y}=b;shadow(x+.25,y+.25,.5,.45,.54);prism(x+.25,y+.25,.5,.45,.32,'#6d8a4c','#7fa05a');win('L',x+.25,y+.25,.5,.45,.32,.4,.0,.25,.65);
  gable(x+.2,y+.2,.6,.55,.32,.22,'#2f5a30','#3a6a3a','#6d8a4c','y');
  for(let k=0;k<3;k++){const[sx,sy]=P(x+.2+k*.25,y+.9);circ(sx,sy-TW*.05,TW*.05,'#5aa04a')}},
 quarry(b){const{x,y}=b;rectW(x+.05,y+.05,x+.95,y+.95,'#8f8a7e');rectW(x+.2,y+.2,x+.8,y+.8,'#6e6a62');
  prism(x+.25,y+.25,.2,.2,.12,'#a5a39c','#c2c0b8','#d4d2ca');prism(x+.5,y+.3,.18,.18,.1,'#a5a39c','#c2c0b8','#d4d2ca');
  const n=Math.min(6,b.out);for(let k=0;k<n;k++)prism(x+.55+(k%2)*.16,y+.55+Math.floor(k/2)*.12,.12,.1,.1,'#9a9890','#b5b3ab','#cfcdc5');
  prism(x+.7,y+.1,.22,.18,.3,'#7a5a3a','#8a6a48','#5a4030')},
 saw(b){const{x,y}=b;shadow(x+.1,y+.25,.8,.5,.58);prism(x+.1,y+.25,.8,.5,.36,'#86603a','#9a7046');win('L',x+.1,y+.25,.8,.5,.36,.1,.0,.3,.7);win('L',x+.1,y+.25,.8,.5,.36,.55,.4,.2,.3);
  gable(x+.05,y+.2,.9,.6,.36,.22,'#55493f','#655850','#86603a','x');
  const n=Math.min(8,b.out);for(let k=0;k<Math.ceil(n/2);k++)prism(x+.15,y+.85,.7,.1,.03,'#d9a66a','#e8bb82','#f2cc98',k*.03)},
 factory(b){const{x,y}=b;shadow(x+.15,y+.25,1.7,1.5,.95);shadow(x+.35,y+.35,.2,.2,2.1);prism(x+.15,y+.25,1.7,1.5,.75,'#8f4430','#a8513a','#6e6a66');
  for(let k=0;k<4;k++)win('L',x+.15,y+.25,1.7,1.5,.75,.06+k*.24,.35,.14,.35);for(let k=0;k<3;k++)win('R',x+.15,y+.25,1.7,1.5,.75,.1+k*.3,.35,.16,.35);
  for(let k=0;k<4;k++)gable(x+.15+k*.425,y+.25,.425,1.5,.75,.22,'#7b8794','#9aa6b2','#8f4430','y');
  prism(x+.35,y+.35,.2,.2,2.1,'#7a3a2a','#8f4834','#3a3a3a');prism(x+.35,y+.35,.2,.2,.08,'#e8e8e8','#f8f8f8',null,1.7)},
 shop(b){const{x,y}=b;shadow(x+.15,y+.15,.7,.7,.55);prism(x+.15,y+.15,.7,.7,.48,'#f1ece2','#fbf7ee','#cfc8ba');
  win('L',x+.15,y+.15,.7,.7,.48,.1,.1,.5,.45);win('R',x+.15,y+.15,.7,.7,.48,.1,.1,.8,.45);
  for(let k=0;k<6;k++){const u0=k/6,u1=(k+1)/6,col=k%2?'#fff':'#d8433b';poly([P(x+.15+u0*.7,y+.85,.42),P(x+.15+u1*.7,y+.85,.42),P(x+.15+u1*.7,y+.98,.3),P(x+.15+u0*.7,y+.98,.3)],col)}
  prism(x+.3,y+.45,.4,.06,.15,'#e0a820','#f2bd34',null,.48)},
 store(b){const{x,y}=b;shadow(x+.1,y+.1,.8,.8,.78);prism(x+.1,y+.1,.8,.8,.5,'#6b7a86','#7f8f9c');prism(x+.3,y+.85,.4,.06,.32,'#3f4a54','#4b5864');
  win('R',x+.1,y+.1,.8,.8,.5,.3,.55,.4,.2);gable(x+.05,y+.05,.9,.9,.5,.28,'#46525c','#56636e','#6b7a86','y')},
};
function drawOliver(x,y,s){const bob=Math.sin(S.time*3)*TW*.01,[px,py0]=P(x,y),py=py0+bob,k=TW*s;
 if(LP){g.fillStyle=`rgba(150,220,255,${dark})`;g.beginPath();g.arc(px+k*.22,py-k*1.05,k*.12,0,7);g.fill();return}
 ell(px,py,k*.22,k*.08,'rgba(15,35,10,.35)');
 g.fillStyle='#3a2f28';g.fillRect(px-k*.1,py-k*.35,k*.08,k*.35);g.fillRect(px+k*.02,py-k*.35,k*.08,k*.35);
 poly([[px-k*.2,py-k*.3],[px+k*.2,py-k*.3],[px+k*.14,py-k*.78],[px-k*.14,py-k*.78]],'#2f7d4f');
 g.fillStyle='#c9a227';g.fillRect(px-k*.16,py-k*.48,k*.32,k*.05);
 circ(px,py-k*.9,k*.15,'#f1c9a5');poly([[px-k*.16,py-k*.92],[px,py-k*1.1],[px+k*.16,py-k*.92],[px+k*.12,py-k*.98],[px-k*.12,py-k*.98]],'#e3c065');
 g.strokeStyle='#7a5530';g.lineWidth=Math.max(1,k*.05);g.beginPath();g.moveTo(px+k*.24,py);g.lineTo(px+k*.22,py-k*1.0);g.stroke();
 circ(px+k*.22,py-k*1.05,k*.07,'#8fe3ff')}
function drawVeh(v){const a=v.pts[Math.min(v.seg,v.pts.length-2)],c=v.pts[Math.min(v.seg+1,v.pts.length-1)],L=Math.hypot(c[0]-a[0],c[1]-a[1])||1,dx=(c[0]-a[0])/L,dy=(c[1]-a[1])/L;
 const x=a[0]+(c[0]-a[0])*v.f-dy*.17,y=a[1]+(c[1]-a[1])*v.f+dx*.17,ax=Math.abs(dx)>=Math.abs(dy),sg=ax?Math.sign(dx)||1:Math.sign(dy)||1;
 if(LP){const[hx,hy]=P(x+(ax?sg*.26:0),y+(ax?0:sg*.26),.08);g.fillStyle=`rgba(255,240,180,${dark*.8})`;g.beginPath();g.arc(hx,hy,TW*.05,0,7);g.fill();return}
 const box=(a0,a1,w,h,cl,cr,ct,z=0)=>{const lo=Math.min(a0*sg,a1*sg),hi=Math.max(a0*sg,a1*sg);if(ax)prism(x+lo,y-w/2,hi-lo,w,h,cl,cr,ct,z);else prism(x-w/2,y+lo,w,hi-lo,h,cl,cr,ct,z)};
 const col=v.n?RES[v.r][1]:'#8a949c';
 box(-.22,.08,.2,.05,'#2a2a2a','#2a2a2a',null);box(-.22,.08,.2,.18,shade(col,-.25),col,shade(col,.2),.04);box(.08,.22,.18,.16,'#c85a24','#e46a2c','#f08a4c',.04)}
const shadeC={};function shade(h,f){const k=h+f;if(shadeC[k])return shadeC[k];const n=parseInt(h.slice(1),16);let r=n>>16,gg=n>>8&255,b=n&255;
 const m=f<0?0:255,a=Math.abs(f);r=Math.round(r+(m-r)*a);gg=Math.round(gg+(m-gg)*a);b=Math.round(b+(m-b)*a);return shadeC[k]=`rgb(${r},${gg},${b})`}
let smoke=[],flo=[],chips=[];
function bubble(b,kind,col){const s=B[b.t].sz,[sx,sy]=P(b.x+s/2,b.y+s/2,s===2?2.5:1.45),r=Math.max(12,TW*.2),bob=Math.sin(S.time*4+b.id)*2;
 g.fillStyle='rgba(0,0,0,.25)';g.beginPath();g.arc(sx+1,sy+bob+2,r,0,7);g.fill();
 g.fillStyle='#fff';g.strokeStyle=col;g.lineWidth=3;g.beginPath();g.arc(sx,sy+bob,r,0,7);g.fill();g.stroke();
 g.beginPath();g.moveTo(sx-r*.3,sy+bob+r*.9);g.lineTo(sx,sy+bob+r*1.35);g.lineTo(sx+r*.3,sy+bob+r*.9);g.fillStyle=col;g.fill();pict(kind,sx,sy+bob,r*.72)}
function pict(k,x,y,r){const G=g,C=(a,b,rr,c)=>{G.fillStyle=c;G.beginPath();G.arc(x+a*r,y+b*r,rr*r,0,7);G.fill()},E=(a,b,rx,ry,c,rot=0)=>{G.fillStyle=c;G.beginPath();G.ellipse(x+a*r,y+b*r,rx*r,ry*r,rot,0,7);G.fill()},
 Rr=(a,b,w,h,c)=>{G.fillStyle=c;G.fillRect(x+a*r,y+b*r,w*r,h*r)},Pl=(pts,c)=>{G.fillStyle=c;G.beginPath();pts.forEach(([a,b],i)=>i?G.lineTo(x+a*r,y+b*r):G.moveTo(x+a*r,y+b*r));G.closePath();G.fill()},
 X=()=>{G.strokeStyle='#d63c3c';G.lineWidth=Math.max(2,r*.22);G.lineCap='round';G.beginPath();G.moveTo(x+.2*r,y+.2*r);G.lineTo(x+.85*r,y+.85*r);G.moveTo(x+.85*r,y+.2*r);G.lineTo(x+.2*r,y+.85*r);G.stroke()};
 switch(k){
  case'wood':E(-.15,.15,.75,.36,'#8a5a30',-.45);E(.45,-.15,.3,.33,'#e2bb84',-.45);E(.45,-.15,.14,.16,'#b98a55',-.45);break;
  case'stone':Pl([[-.8,.5],[-.6,-.3],[0,-.7],[.7,-.3],[.8,.5]],'#8f8f8a');Pl([[-.6,-.3],[0,-.7],[.1,-.1],[-.4,0]],'#c4c3bc');break;
  case'food':G.strokeStyle='#b8862a';G.lineWidth=Math.max(1.5,r*.12);G.beginPath();G.moveTo(x,y+.9*r);G.lineTo(x,y-.5*r);G.stroke();for(let q=0;q<4;q++){E(-.22,-.6+q*.32,.2,.11,'#e9b949',-.6);E(.22,-.6+q*.32,.2,.11,'#e9b949',.6)}E(0,-.85,.12,.18,'#f0c860');break;
  case'plank':for(let q=0;q<3;q++){Rr(-.85,-.45+q*.35,1.7,.28,q%2?'#e0a86a':'#d0955a');Rr(-.85,-.45+q*.35,1.7,.05,'#f2cc98')}break;
  case'goods':Rr(-.7,-.6,1.4,1.2,'#5a9be0');Rr(-.7,-.6,1.4,.3,'#7fb6ee');Rr(-.1,-.6,.2,1.2,'#f2e6c8');break;
  case'money':C(0,0,.85,'#e2a514');C(0,0,.68,'#ffcf3c');G.fillStyle='#b07c0a';G.font=`800 ${r*.95}px "Baloo 2",sans-serif`;G.textAlign='center';G.textBaseline='middle';G.fillText('Kč',x,y+r*.08);break;
  case'people':case'work':{const c=k==='work'?'#2b7bd6':'#3a4a5a';C(0,-.45,.32,c);Pl([[-.6,.85],[-.5,.05],[0,-.1],[.5,.05],[.6,.85]],c);break}
  case'road':Rr(-.9,-.45,1.8,.9,'#555b62');for(let q=0;q<3;q++)Rr(-.75+q*.55,-.06,.35,.12,'#f2eccc');break;
  case'trees':Pl([[0,-.9],[.55,.35],[-.55,.35]],'#2f6a30');Rr(-.1,.35,.2,.45,'#6b4a2b');X();break;
  case'rocks':Pl([[-.8,.5],[-.6,-.3],[0,-.7],[.7,-.3],[.8,.5]],'#8f8f8a');X();break;
  case'hungry':E(0,.1,.8,.5,'#d99a4a');E(0,-.05,.75,.42,'#efb866');for(let q=0;q<3;q++)Rr(-.45+q*.35,-.25,.08,.3,'#c98a3a');break;
  case'input':for(let q=0;q<3;q++)C(-.55+q*.55,0,.2,'#7a8590');break;
  case'full':for(let q=0;q<3;q++)Rr(-.75+(q%2)*.5,.1-Math.floor(q/2)*.65,.6,.55,'#b5824a');break;
 }}
const STAT={road:['road','#d63c3c','Chybí silnice. Postav silnici hned vedle.'],work:['work','#2b7bd6','Nikdo tu nepracuje. Postav víc domů, ať je víc lidí.'],
 trees:['trees','#e08a1e','V okolí už nejsou stromy. Postav sem lesníka nebo dřevorubce přesuň.'],rocks:['rocks','#e08a1e','V okolí nejsou žádné skály.'],
 input:['input','#7a7a7a','Čeká na suroviny. Zkontroluj silnice ke skladu.'],hungry:['hungry','#e0a01e','Lidé mají hlad! Potřebují farmu spojenou silnicí.'],full:['full','#7a7a7a','Sklad budovy je plný. Chybí silnice k věži nebo odběrateli.']};
let hover=null,sel=null,pend=null;
function render(){
 g.setTransform(DPR,0,0,DPR,0,0);g.fillStyle='#244e78';g.fillRect(0,0,W,H);
 const c=[S2W(0,0),S2W(W,0),S2W(0,H),S2W(W,H)],x0=Math.floor(Math.min(...c.map(p=>p[0])))-2,x1=Math.ceil(Math.max(...c.map(p=>p[0])))+1,y0=Math.floor(Math.min(...c.map(p=>p[1])))-2,y1=Math.ceil(Math.max(...c.map(p=>p[1])))+1;
 const df=(S.time%DAY)/DAY,sun=-Math.cos(df*Math.PI*2),sunH=Math.max(0,sun),ang=(df-.25)*2*Math.PI,L=Math.min(1.6,.38/Math.max(.24,sunH));
 SV=[L*(.5-.6*Math.cos(ang)),L*(.5+.6*Math.cos(ang))];SHA=.3*Math.min(1,sunH*3);
 const objs=[],hw=TW/2+.6,hh=TW/4+.4,wt=Math.floor(S.time*1.5),det=TW>=46,grid=B[tool]||tool==='road';
 for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){const[sx,sy]=P(i,j);if(sx<-TW||sx>W+TW||sy<-TW*2||sy>H+TW)continue;
  const cx=Math.floor(i/CH),cy=Math.floor(j/CH),ch=chunk(cx,cy),n=(j-cy*CH)*CH+(i-cx*CH),k=K(i,j),t=tt.has(k)?tt.get(k):ch.t[n],sh=ch.sh[n],v=ch.v[n];
  const isR=roads.has(k),tr=occ.has(k)||isR?0:tree(i,j);
  if(t===0){let gi=sh;if(tr===1||tr===2)gi=Math.max(0,gi-6);g.fillStyle=GR[gi]}
  else if(t===1){const dep=Math.max(0,Math.min(13,(84-ch.h[n])/2|0));g.fillStyle=WA[Math.max(0,15-dep-(((wt+v)>>4)&1))]}
  else g.fillStyle=t===2?SA[sh]:RO[sh];
  g.beginPath();g.moveTo(sx,sy-.6);g.lineTo(sx+hw,sy+hh);g.lineTo(sx,sy+TW/2+.6);g.lineTo(sx-hw,sy+hh);g.closePath();g.fill();
  if(det&&!isR){if(t===0){g.fillStyle='rgba(255,255,200,.045)';g.fillRect(sx+((v%5)-2.5)*TW*.08,sy+TW*(.14+(v%3)*.06),TW*.09,TW*.025);g.fillStyle='rgba(10,40,0,.06)';g.fillRect(sx+(((v>>3)%5)-2)*TW*.07,sy+TW*(.24+((v>>2)%3)*.04),TW*.11,TW*.03);
    if((v&31)===3){g.fillStyle='#e8e070';g.fillRect(sx-TW*.05,sy+TW*.2,2,2);g.fillStyle='#f4f4f4';g.fillRect(sx+TW*.08,sy+TW*.3,2,2)}}
   else if(t===1&&((wt+v)%23)<2){g.fillStyle='rgba(255,255,255,.35)';g.fillRect(sx-TW*.1,sy+TW*.22,TW*.18,1.5)}}
  if(grid){g.strokeStyle='rgba(255,255,255,.09)';g.lineWidth=1;g.stroke()}
  if(isR)drawRoad(i,j,[roads.has(K(i+1,j)),roads.has(K(i-1,j)),roads.has(K(i,j+1)),roads.has(K(i,j-1))]);
  else if(t===3)objs.push([i+j+1,()=>drawRocks(i,j,v,rk.has(k)?rk.get(k):30)]);
  if(tr)objs.push([i+j+1,()=>drawTree(i,j,tr,v)])}
 // dosah vybrané stavby
 const showR=(b)=>{const d=B[b.t];if(!d.r)return;const[cx,cy]=center(b);g.globalAlpha=.18;for(let j=Math.floor(cy-d.r);j<=cy+d.r;j++)for(let i=Math.floor(cx-d.r);i<=cx+d.r;i++)if((i+.5-cx)**2+(j+.5-cy)**2<=d.r*d.r)rectW(i,j,i+1,j+1,'#fff6a0');g.globalAlpha=1};
 if(sel&&bmap.has(sel))showR(bmap.get(sel));
 if(hover&&B[tool]&&B[tool].r)showR({t:tool,x:hover[0],y:hover[1]});
 for(const b of S.b){const s=B[b.t].sz;if(!onScreen(b.x+s/2,b.y+s/2)&&!onScreen(b.x,b.y+s))continue;objs.push([b.x+b.y+s,()=>DRAW[b.t](b),b])}
 const hq=S.b.find(b=>b.t==='hq');if(hq)objs.push([hq.x+hq.y+3.2,()=>drawOliver(hq.x+2.25,hq.y+1.5,.55)]);
 for(const v of veh){const a=v.pts[Math.min(v.seg,v.pts.length-1)];objs.push([a[0]+a[1]+.6,()=>drawVeh(v)])}
 objs.sort((a,b)=>a[0]-b[0]);for(const o of objs)o[1]();
 for(const p of smoke){const[sx,sy]=P(p.x+p.t*.2,p.y,p.z+p.t*.7);g.fillStyle=`rgba(235,235,240,${.55*(1-p.t/3)})`;g.beginPath();g.arc(sx,sy,TW*(.06+p.t*.06),0,7);g.fill()}
 for(const p of chips){const[sx,sy]=P(p.x,p.y,.3+p.t);g.fillStyle=`rgba(210,170,110,${1-p.t})`;for(let k=0;k<4;k++)g.fillRect(sx+(k-2)*TW*.05*p.t*3,sy+k*2,3,3)}
 const gh=pend?[pend.x,pend.y]:hover;if(gh&&tool!=='look'){const sz=B[tool]?B[tool].sz:1,ok=tool==='bull'||canPlace(tool,gh[0],gh[1])==='';g.globalAlpha=pend?.6:.45;
  for(let j=0;j<sz;j++)for(let i=0;i<sz;i++)rectW(gh[0]+i,gh[1]+j,gh[0]+i+1,gh[1]+j+1,ok?'#b8ff9a':'#ff6a6a');g.globalAlpha=1;
  if(pend&&ok&&B[tool]){g.globalAlpha=.75;DRAW[tool]({id:7,t:tool,x:gh[0],y:gh[1],out:0,st:{},pop:0});g.globalAlpha=1}}
 if(sel&&bmap.has(sel)){const b=bmap.get(sel),s=B[b.t].sz;g.strokeStyle='#ffd84a';g.lineWidth=3;const q=[P(b.x,b.y),P(b.x+s,b.y),P(b.x+s,b.y+s),P(b.x,b.y+s)];g.beginPath();q.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.closePath();g.stroke()}
 // den a noc
 dark=Math.max(0,Math.min(.7,(.12-sun)/.55));
 if(dark>0){g.fillStyle=`rgba(10,18,52,${dark*.7})`;g.fillRect(0,0,W,H)}
 const dusk=Math.max(0,.35-Math.abs(sun))*1.2;if(dusk>0){g.fillStyle=`rgba(255,120,40,${dusk*.25})`;g.fillRect(0,0,W,H)}
 if(dark>.05){LP=true;g.globalCompositeOperation='lighter';
  for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){const k=K(i,j);if(roads.has(k)&&((i*7+j*13)&3)===0){const[sx,sy]=P(i+.5,j+.5);g.fillStyle=`rgba(255,200,120,${dark*.22})`;g.beginPath();g.ellipse(sx,sy,TW*.45,TW*.22,0,0,7);g.fill()}}
  for(const o of objs)if(o[2]||o[1].length===0)o[1]();LP=false;g.globalCompositeOperation='source-over'}
 for(const b of S.b){if(b.s&&STAT[b.s]&&onScreen(b.x,b.y))bubble(b,STAT[b.s][0],STAT[b.s][1])}
 g.textAlign='center';g.textBaseline='middle';g.font=`800 ${Math.max(14,TW*.32)}px "Baloo 2",sans-serif`;g.lineWidth=4;g.strokeStyle='rgba(20,30,40,.9)';
 for(const f of flo){const[sx,sy]=P(f.x,f.y,f.z+f.t*.8);g.globalAlpha=Math.max(0,1-f.t/1.6);g.strokeText(f.s,sx,sy);g.fillStyle=f.c;g.fillText(f.s,sx,sy)}g.globalAlpha=1}

/* ---------------- stavění ---------------- */
function canPlace(t,x,y){if(t==='road'){const k=K(x,y),tr=terr(x,y);if(tr===1)return'Přes vodu zatím silnici postavit neumíme. Mosty přijdou později.';if(tr===3)return'Do skály se silnice postavit nedá.';if(occ.has(k)||roads.has(k))return'Tady už něco je.';return''}
 if(!B[t])return'';const sz=B[t].sz;for(let j=0;j<sz;j++)for(let i=0;i<sz;i++){const k=K(x+i,y+j),tr=terr(x+i,y+j);if(tr===1)return'Do vody se stavět nedá.';if(tr===3)return'Na skále se stavět nedá.';if(occ.has(k)||roads.has(k))return'Tady už něco stojí.'}return''}
function afford(c){for(const r in c){if(r==='m'){if(S.m<c.m)return false}else if((S.store[r]||0)<c[r])return false}return true}
function payC(c,f=1){for(const r in c){if(r==='m')S.m-=Math.round(c.m*f);else S.store[r]-=Math.round(c[r]*f)}}
function clearTree(x,y){const tr=tree(x,y);if(tr===1||tr===2){S.store.wood++;flo.push({x:x+.5,y:y+.5,z:.5,t:0,s:'+1 dřevo',c:'#e8c39a'})}tov.set(K(x,y),0)}
function place(t,x,y,quiet){
 if(t==='road'){const e=canPlace('road',x,y);if(e){if(!quiet)toast(e);return false}if(S.m<RCOST){toast('Na silnici nemáš peníze.');sfx('err');return false}
  clearTree(x,y);S.m-=RCOST;roads.add(K(x,y));recompute();sfx('road');return true}
 if(t==='bull'){const k=K(x,y),id=occ.get(k);
  if(id!==undefined){const b=bmap.get(id);if(b.t==='hq'){toast('Strážní věž je Oliverův domov, tu zbourat nejde.');return false}
   removeB(b);payC(B[b.t].cost,-.5);toast(B[b.t].n+' zbourán. Vrátila se půlka ceny.');sfx('boom');return true}
  if(roads.has(k)){roads.delete(k);S.m+=Math.floor(RCOST/2);recompute();sfx('boom');return true}
  const tr=tree(x,y);if(tr){clearTree(x,y);sfx('chop');return true}return false}
 const d=B[t],e=canPlace(t,x,y);if(e){toast(e);sfx('err');return false}
 if(!afford(d.cost)){toast('Na '+d.n.toLowerCase()+' ještě nemáš dost: '+costText(d.cost)+'.');sfx('err');return false}
 for(let j=0;j<d.sz;j++)for(let i=0;i<d.sz;i++)clearTree(x+i,y+j);
 payC(d.cost);const b=addB(t,x,y);recompute();sfx('build');sel=b.id;showInfo();
 if(!b.rd)toast('Hotovo! Teď k tomu postav silnici.');
 else if(t==='quarry'&&!nearest(b,d.r,(a,c)=>terr(a,c)===3))toast('Pozor, v okolí lomu nejsou skály.');
 else if(t==='lumber'&&!nearest(b,d.r,(a,c)=>{const k=tree(a,c);return k===1||k===2}))toast('Pozor, v okolí nejsou stromy.');
 return true}
function removeB(b){S.b=S.b.filter(o=>o!==b);bmap.delete(b.id);const sz=B[b.t].sz;for(let j=0;j<sz;j++)for(let i=0;i<sz;i++)occ.delete(K(b.x+i,b.y+j));if(sel===b.id){sel=null;showInfo()}recompute()}

/* ---------------- zvuk a hudba ---------------- */
let AC=null,MG=null,nextBeat=0,mstep=0,mnote=4;
function ac(){if(!AC){try{AC=new(window.AudioContext||window.webkitAudioContext)();MG=AC.createGain();MG.gain.value=.6;MG.connect(AC.destination)}catch(e){return null}}
 if(AC.state==='suspended')AC.resume();return AC}
function tone(f,d,type,vol,when=0){if(!AC)return;const t=AC.currentTime+when,o=AC.createOscillator(),gn=AC.createGain();o.type=type;o.frequency.value=f;
 gn.gain.setValueAtTime(0,t);gn.gain.linearRampToValueAtTime(vol,t+.015);gn.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(gn);gn.connect(MG);o.start(t);o.stop(t+d+.05)}
function noiseB(d,vol,freq){if(!AC)return;const n=AC.sampleRate*d|0,buf=AC.createBuffer(1,n,AC.sampleRate),a=buf.getChannelData(0);for(let i=0;i<n;i++)a[i]=(rand()*2-1)*(1-i/n);
 const s=AC.createBufferSource(),f=AC.createBiquadFilter(),gn=AC.createGain();s.buffer=buf;f.type='bandpass';f.frequency.value=freq;gn.gain.value=vol;s.connect(f);f.connect(gn);gn.connect(MG);s.start()}
let lastChop=0;
function sfx(k){if(!S||!S.snd||!AC)return;
 if(k==='build'){tone(392,.18,'triangle',.14);tone(587,.25,'triangle',.12,.09)}
 else if(k==='road')tone(220,.06,'triangle',.06);
 else if(k==='coin'){tone(1046,.08,'square',.03);tone(1568,.18,'square',.03,.06)}
 else if(k==='quest')[523,659,784,1046].forEach((f,i)=>tone(f,.35,'triangle',.12,i*.11));
 else if(k==='err')tone(150,.22,'sawtooth',.05);
 else if(k==='boom')noiseB(.35,.5,300);
 else if(k==='chop'){const n=performance.now();if(n-lastChop<700)return;lastChop=n;noiseB(.07,.6,1800);noiseB(.07,.4,1500)}}
const SCALE=[196,220,262,294,330,392,440,523,587,659];
function music(){if(!S.mus||!AC)return;if(nextBeat<AC.currentTime)nextBeat=AC.currentTime+.05;
 while(nextBeat<AC.currentTime+.3){const night=dark>.3,beat=night?.6:.45;
  if(mstep%8===0)tone(SCALE[night?0:mstep%16?2:0]/2,beat*7,'sine',.05,nextBeat-AC.currentTime);
  if(rand()<(night?.45:.7)){mnote=Math.max(0,Math.min(SCALE.length-1,mnote+[-2,-1,-1,0,1,1,2][rand()*7|0]));tone(SCALE[mnote]*(night?.5:1),beat*3,'sine',.045,nextBeat-AC.currentTime);
   tone(SCALE[mnote]*2*(night?.5:1),beat*1.5,'triangle',.012,nextBeat-AC.currentTime)}
  mstep++;nextBeat+=beat}}

/* ---------------- ovládání ---------------- */
let tool='look';
const ptrs=new Map();let gest=null;
function tileAt(cx,cy){const[x,y]=S2W(cx,cy);return[Math.floor(x),Math.floor(y)]}
function btile(t,cx,cy){const[x,y]=S2W(cx,cy),s=B[t]?B[t].sz:1;return[Math.floor(x-(s-1)/2),Math.floor(y-(s-1)/2)]}
function paintTo(t){if(!gest.last){gest.last=t;place(tool,t[0],t[1]);return}let[x,y]=gest.last;
 while(x!==t[0]||y!==t[1]){if(x!==t[0])x+=Math.sign(t[0]-x);else y+=Math.sign(t[1]-y);place(tool,x,y,true)}gest.last=t}
cv.addEventListener('pointerdown',e=>{e.preventDefault();ac();try{cv.setPointerCapture(e.pointerId)}catch(_){}
 ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(ptrs.size===2){const[a,b]=[...ptrs.values()];gest={pinch:1,d0:Math.hypot(a.x-b.x,a.y-b.y),z0:TW,m:S2W((a.x+b.x)/2,(a.y+b.y)/2)};return}
 if(ptrs.size>2)return;
 const pan=e.button===1||e.button===2;
 gest={sx:e.clientX,sy:e.clientY,cx:cam.x,cy:cam.y,moved:false,paint:!pan&&(tool==='road'||tool==='bull'),last:null};
 if(gest.paint)paintTo(tileAt(e.clientX,e.clientY))});
cv.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')hover=tool!=='look'?btile(tool,e.clientX,e.clientY):null;
 if(!ptrs.has(e.pointerId))return;ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});if(!gest)return;
 if(gest.pinch&&ptrs.size>=2){const[a,b]=[...ptrs.values()],d=Math.hypot(a.x-b.x,a.y-b.y);TW=Math.max(30,Math.min(200,gest.z0*d/gest.d0));
  const now=S2W((a.x+b.x)/2,(a.y+b.y)/2);cam.x+=gest.m[0]-now[0];cam.y+=gest.m[1]-now[1];return}
 if(gest.pinch)return;
 const dx=e.clientX-gest.sx,dy=e.clientY-gest.sy;if(Math.hypot(dx,dy)>10)gest.moved=true;
 if(gest.paint){paintTo(tileAt(e.clientX,e.clientY));return}
 if(gest.moved){const a=dx/(TW/2),b=dy/(TW/4);cam.x=gest.cx-(a+b)/2;cam.y=gest.cy-(b-a)/2}});
function endP(e){const had=ptrs.has(e.pointerId);ptrs.delete(e.pointerId);if(!had||!gest)return;
 if(gest.pinch){if(ptrs.size===0)gest=null;else gest={pinch:1,dead:1};return}
 if(!gest.moved&&!gest.paint&&e.type==='pointerup')tap(e.clientX,e.clientY,e.pointerType==='mouse');gest=null}
cv.addEventListener('pointerup',endP);cv.addEventListener('pointercancel',endP);
cv.addEventListener('pointerleave',()=>{hover=null});
cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('wheel',e=>{e.preventDefault();const m=S2W(e.clientX,e.clientY);TW=Math.max(30,Math.min(200,TW*Math.exp(-e.deltaY*.0015)));const n=S2W(e.clientX,e.clientY);cam.x+=m[0]-n[0];cam.y+=m[1]-n[1]},{passive:false});
document.addEventListener('gesturestart',e=>e.preventDefault());
function tap(cx,cy,mouse){const t=tileAt(cx,cy),id=occ.get(K(t[0],t[1]));
 if(tool==='look'||(id!==undefined&&B[tool])){pend=null;sel=id===undefined?null:id;showInfo();if(sel)sfx('road');return}
 if(B[tool]){const p=btile(tool,cx,cy);if(mouse)place(tool,p[0],p[1]);else{pend={x:p[0],y:p[1]};const e=canPlace(tool,p[0],p[1]);
  $('cOk').disabled=!!e||!afford(B[tool].cost);$('cMsg').textContent=e||(afford(B[tool].cost)?B[tool].n+': '+costText(B[tool].cost):'Ještě nemáš dost: '+costText(B[tool].cost));sfx('road')}}}
$('cOk').onclick=()=>{if(pend&&place(tool,pend.x,pend.y))pend=null};$('cNo').onclick=()=>{pend=null};
function confirmUI(){const el=$('confirm');if(!pend||!B[tool]){el.hidden=true;return}el.hidden=false;const s=B[tool].sz,[sx,sy]=P(pend.x+s/2,pend.y+s);
 el.style.left=Math.max(8,Math.min(W-el.offsetWidth-8,sx-el.offsetWidth/2))+'px';el.style.top=Math.max(80,Math.min(H-el.offsetHeight-80,sy+14))+'px'}
addEventListener('keydown',e=>{const st=2/Math.max(.5,TW/64);
 if(e.key==='ArrowUp'){cam.x-=st;cam.y-=st}else if(e.key==='ArrowDown'){cam.x+=st;cam.y+=st}else if(e.key==='ArrowLeft'){cam.x-=st;cam.y+=st}else if(e.key==='ArrowRight'){cam.x+=st;cam.y-=st}
 else if(e.key==='+')zoom(1.25);else if(e.key==='-')zoom(.8);else if(e.key==='Escape'){pick('look');sel=null;showInfo()}});
function zoom(f){TW=Math.max(30,Math.min(200,TW*f))}

/* ---------------- rozhraní ---------------- */
let toastT=0;function toast(t){const el=$('toast');el.textContent=t;el.style.opacity=1;toastT=3.5}
function iconCanvas(t,cvs){const ctx=cvs.getContext('2d'),save=[g,W,H,TW,cam.x,cam.y,DPR];g=ctx;W=cvs.width;H=cvs.height;DPR=1;
 const sz=B[t]?B[t].sz:1;TW=sz===2?52:80;cam.x=sz/2+(t==='hq'?0:.15);cam.y=sz/2+(sz===2?.2:.35);g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W,H);
 const fake={id:t==='house'?5:3,t,x:0,y:0,out:4,st:{},pop:3};const tm=S.time;
 if(t==='road'){for(let i=-1;i<2;i++){poly([P(i,0),P(i+1,0),P(i+1,1),P(i,1)],GR[8]);drawRoad(i,0,[1,1,0,0])}}
 else if(t==='look'){cam.x=0;cam.y=-.6;drawOliver(0,0,1.25)}
 else if(t==='bull'){cam.x=.5;cam.y=.7;prism(.2,.25,.6,.45,.3,'#d9a521','#f0bb2c','#ffd24a',.05);prism(.35,.3,.3,.3,.3,'#3a4a55','#4c5c68','#ffd24a',.35);prism(.82,.15,.08,.65,.3,'#6a6a6a','#8a8a8a','#9a9a9a');prism(.2,.15,.6,.1,.08,'#222','#333',null);prism(.2,.68,.6,.1,.08,'#222','#333',null)}
 else{poly([P(0,0),P(sz,0),P(sz,sz),P(0,sz)],GR[8]);DRAW[t](fake)}
 S.time=tm;[g,W,H,TW,cam.x,cam.y,DPR]=save}
function buildTools(){$('tools').innerHTML=GROUPS.map(([gn,ts])=>`<div class="tg">${gn}</div>`+ts.map(t=>`<button class="tb" data-t="${t}"><canvas width="112" height="92"></canvas><span>${B[t]?B[t].n:TN[t]}</span><small>${t==='road'?RCOST+' Kč':t==='look'?'mapa':t==='bull'?'vrátí půlku':costText(B[t].cost)}</small></button>`).join('')).join('');
 document.querySelectorAll('.tb').forEach(b=>{iconCanvas(b.dataset.t,b.querySelector('canvas'));b.onclick=()=>{ac();pick(b.dataset.t)}})}
const TIPS={look:'Jedním prstem posouváš mapu, dvěma prsty přibližuješ. Ťukni na stavbu a uvidíš, co dělá.',road:'Tahej prstem a stav silnice. Mapu posuneš dvěma prsty.',bull:'Ťukni nebo táhni přes věci, které chceš zbourat.'};
function pick(t){tool=t;hover=null;pend=null;document.querySelectorAll('.tb').forEach(b=>b.classList.toggle('on',b.dataset.t===t));toast(TIPS[t]||B[t].d+' Ťukni na mapu.')}
function picCanvas(k,c){const save=g;g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);pict(k,c.width/2,c.height/2,c.width*.42);g=save}
function buildChips(){const items=[['money','Kč','m'],['people','lidí','pop'],...Object.keys(RES).map(r=>[r,RES[r][0].toLowerCase(),r])];
 $('res').innerHTML=items.map(([k,n,id])=>`<div class="chip${k==='money'?' money':''}" title="${n}"><canvas width="44" height="44"></canvas><b id="c-${id}">0</b><span id="s-${id}">${n}</span></div>`).join('');
 $('res').querySelectorAll('canvas').forEach((c,i)=>picCanvas(items[i][0],c))}
function chipsUI(){const p=popu(),jobs=S.b.reduce((n,b)=>n+B[b.t].jobs,0),work=S.b.reduce((n,b)=>n+(b.w||0),0);
 $('c-m').textContent=Math.floor(S.m).toLocaleString('cs');$('c-pop').textContent=p;$('s-pop').textContent=`lidí · práce ${work}/${jobs}`;
 for(const r in RES)$('c-'+r).textContent=Math.floor(S.store[r]||0);
 const df=(S.time%DAY)/DAY,h=Math.floor(df*24),mi=Math.floor(df*24*60%60/10)*10;$('clock').textContent=`Den ${Math.floor(S.time/DAY)+1} · ${h}:${String(mi).padStart(2,'0')}`;
 document.querySelectorAll('.tb').forEach(b=>{const d=B[b.dataset.t];b.classList.toggle('poor',!!d&&!afford(d.cost))})}
function questUI(){const q=Q[S.q];if(!q){$('qt').textContent='Všechny úkoly hotové! Brzy přijedou vlaky.';$('qb').style.width='100%';return}
 const have=Math.min(q.f(),q.n);$('qt').textContent=`${q.t} (${Math.floor(have).toLocaleString('cs')} z ${q.n.toLocaleString('cs')})`;$('qb').style.width=have/q.n*100+'%';
 if(have>=q.n){for(const r in q.r){if(r==='m'){S.m+=q.r.m}else S.store[r]+=q.r[r]}S.q++;sfx('quest');
  const hq=S.b.find(b=>b.t==='hq');for(let k=0;k<14;k++)flo.push({x:hq.x+1+rand()*3-1.5,y:hq.y+1+rand()*3-1.5,z:2,t:-rand(),s:'★',c:['#ffd84a','#ff7a5a','#7ad0ff','#a6f07a'][k%4]});
  card(`<h2>Úkol splněn!</h2><p>Výborně, stavitelko nebo staviteli! Odměna: <b>${costText(q.r)}</b>.</p>${Q[S.q]?`<p>Další úkol: <b>${Q[S.q].t}</b>. ${Q[S.q].h}</p>`:'<p>Splnil jsi všechno. Brzy postavíme koleje a vlaky!</p>'}<div class="btns"><button data-close>Jdeme dál</button></div>`)}}
function showInfo(){const el=$('info');const b=sel&&bmap.get(sel);if(!b){el.hidden=true;return}el.hidden=false;const d=B[b.t];let h=`<h3>${d.n}</h3><p>${d.d}</p><div class="row">`;
 if(b.t==='house')h+=`<span>Obyvatelé <b>${b.pop}/5</b></span><span>Jídlo v domě <b>${b.st.food||0}</b></span>`;
 else if(b.t==='hq')h+=`<span>Ve skladu: ${Object.entries(RES).map(([r,[n]])=>`${n.toLowerCase()} <b>${Math.floor(S.store[r])}</b>`).join(', ')}</span>`;
 else{if(d.jobs)h+=`<span>Dělníci <b>${b.w||0}/${d.jobs}</b></span>`;if(d.out)h+=`<span>Hotovo k odvozu <b>${b.out} ${RES[d.out][0].toLowerCase()}</b></span>`;
  if(d.need)h+=Object.keys(d.need).map(r=>`<span>${RES[r][0]} <b>${b.st[r]||0}</b></span>`).join('')}
 h+='</div>';const s=STAT[b.s];h+=s?`<p class="warn">${s[2]}</p>`:`<p class="ok">Všechno funguje.</p>`;
 h+=`<div class="btns">${b.t!=='hq'?'<button class="danger" id="del">Zbourat</button>':''}<button id="cls">Zavřít</button></div>`;el.innerHTML=h;
 $('cls').onclick=()=>{sel=null;showInfo()};const del=$('del');if(del){let sure=0;del.onclick=()=>{if(!sure){sure=1;del.textContent='Opravdu zbourat?';return}place('bull',b.x,b.y)}}}
function card(html,portrait=true){$('card').innerHTML=(portrait?'<canvas width="280" height="280" id="portrait"></canvas>':'')+`<div>${html}</div>`;$('card').style.gridTemplateColumns=portrait?'':'1fr';
 if(portrait)drawPortrait($('portrait'));$('modal').hidden=false;$('card').querySelectorAll('[data-close]').forEach(b=>b.onclick=closeCard)}
function closeCard(){$('modal').hidden=true}
let photo=null;try{const p=localStorage.getItem(PHOTO_KEY);if(p){photo=new Image();photo.onload=()=>{drawPortrait($('oliC'))};photo.src=p}}catch(e){}
function drawPortrait(c){const x=c.getContext('2d'),s=c.width;x.clearRect(0,0,s,s);x.save();x.beginPath();x.arc(s/2,s/2,s/2,0,7);x.clip();
 if(photo&&photo.complete&&photo.naturalWidth){const r=Math.max(s/photo.naturalWidth,s/photo.naturalHeight),w=photo.naturalWidth*r,h=photo.naturalHeight*r;x.drawImage(photo,(s-w)/2,(s-h)/2,w,h);x.restore();return}
 const gr=x.createLinearGradient(0,0,0,s);gr.addColorStop(0,'#9fdcff');gr.addColorStop(.7,'#d8f1ff');gr.addColorStop(1,'#6fb36a');x.fillStyle=gr;x.fillRect(0,0,s,s);
 const E=(cx,cy,rx,ry,c,a0=0,a1=7)=>{x.fillStyle=c;x.beginPath();x.ellipse(cx*s,cy*s,rx*s,ry*s,0,a0,a1);x.fill()};
 // plášť strážce
 E(.5,1.08,.46,.4,'#2f7d4f');x.fillStyle='#246340';x.beginPath();x.moveTo(.18*s,s);x.lineTo(.5*s,.74*s);x.lineTo(.82*s,s);x.fill();
 E(.5,.8,.09,.04,'#c9a227');E(.5,.8,.04,.025,'#8fe3ff');
 // krk, uši, hlava
 E(.5,.74,.1,.08,'#efc3a0');E(.24,.5,.055,.08,'#efc3a0');E(.76,.5,.055,.08,'#efc3a0');E(.24,.5,.025,.045,'#d9a283');E(.76,.5,.025,.045,'#d9a283');
 E(.5,.5,.25,.27,'#f6d2b2');
 // blond ježek
 x.fillStyle='#e9c86a';x.beginPath();x.moveTo(.24*s,.46*s);const sp=[[.22,.3],[.28,.33],[.27,.18],[.36,.25],[.38,.1],[.46,.2],[.52,.06],[.57,.19],[.66,.1],[.66,.24],[.77,.2],[.73,.31],[.8,.34],[.76,.46]];
 for(const[a,b]of sp)x.lineTo(a*s,b*s);x.quadraticCurveTo(.62*s,.3*s,.5*s,.32*s);x.quadraticCurveTo(.36*s,.3*s,.24*s,.46*s);x.fill();
 x.strokeStyle='#c9a24a';x.lineWidth=s*.012;x.lineCap='round';for(const[a,b,c,d]of[[.4,.27,.44,.17],[.55,.27,.58,.15],[.66,.3,.7,.21]]){x.beginPath();x.moveTo(a*s,b*s);x.lineTo(c*s,d*s);x.stroke()}
 // oči a obočí
 E(.4,.5,.045,.04,'#fff');E(.6,.5,.045,.04,'#fff');E(.405,.505,.025,.028,'#6a8fa8');E(.605,.505,.025,.028,'#6a8fa8');E(.41,.51,.012,.014,'#1f2a33');E(.61,.51,.012,.014,'#1f2a33');
 E(.395,.495,.008,.008,'#fff');E(.595,.495,.008,.008,'#fff');
 x.strokeStyle='#c9a24a';x.lineWidth=s*.016;x.beginPath();x.moveTo(.35*s,.44*s);x.quadraticCurveTo(.4*s,.42*s,.45*s,.44*s);x.moveTo(.55*s,.44*s);x.quadraticCurveTo(.6*s,.42*s,.65*s,.44*s);x.stroke();
 // nos, tváře
 x.strokeStyle='#d9a283';x.lineWidth=s*.012;x.beginPath();x.moveTo(.5*s,.53*s);x.quadraticCurveTo(.53*s,.59*s,.49*s,.6*s);x.stroke();
 E(.33,.6,.04,.025,'rgba(255,130,120,.35)');E(.67,.6,.04,.025,'rgba(255,130,120,.35)');
 // pusa s vyplazeným jazykem
 x.fillStyle='#5a1f1f';x.beginPath();x.moveTo(.39*s,.64*s);x.quadraticCurveTo(.5*s,.66*s,.61*s,.64*s);x.quadraticCurveTo(.5*s,.76*s,.39*s,.64*s);x.fill();
 x.fillStyle='#fff';x.beginPath();x.moveTo(.41*s,.645*s);x.quadraticCurveTo(.5*s,.665*s,.59*s,.645*s);x.lineTo(.585*s,.665*s);x.quadraticCurveTo(.5*s,.68*s,.415*s,.665*s);x.fill();
 E(.52,.72,.055,.06,'#f07f8c');x.strokeStyle='#d0606d';x.lineWidth=s*.008;x.beginPath();x.moveTo(.52*s,.69*s);x.lineTo(.52*s,.75*s);x.stroke();
 x.restore()}
function intro(){card(`<h2>Ahoj, já jsem Oliver!</h2><p>Jsem strážce nového, nekonečného světa. Je tu zatím jen divoká příroda: lesy, louky, skály a jezera. Uprostřed stojí moje strážní věž.</p>
 <p>Pomůžeš mi tu postavit město? Lidé budou bydlet v domech, kácet les, pěstovat jídlo a vyrábět. Náklaďáky budou všechno rozvážet po silnicích.</p>
 <p>Svět nikdy nekončí a nic se neztratí. Všechno si pamatuju, i když hru zavřeš.</p><p><b>Jak se hraje:</b> jedním prstem posouváš mapu, dvěma prsty přibližuješ. Vlevo vybereš stavbu a ťukneš na mapu.</p>
 <div class="btns"><button data-close>Jdeme na to!</button></div>`)}
function oliverCard(){const q=Q[S.q];card(`<h2>Oliver, strážce světa</h2>${q?`<p><b>Teď prosím:</b> ${q.t}.</p><p>${q.h}</p>`:'<p>Všechno je hotové. Brzy přijedou vlaky!</p>'}
 <p>Splněno úkolů: ${S.q} z ${Q.length}.</p><div class="btns"><button data-close>Rozumím</button><button class="sec" id="photoBtn">${photo?'Změnit fotku':'Dát sem fotku'}</button>${photo?'<button class="sec" id="photoDel">Smazat fotku</button>':''}</div>
 <p style="font-size:14px;color:#9fb0bf;margin-top:10px">Fotka zůstane jen v tomhle iPadu, nikam se neposílá.</p><input type="file" id="photoIn" accept="image/*" hidden>`);
 $('photoBtn').onclick=()=>$('photoIn').click();$('photoIn').onchange=e=>{const f=e.target.files[0];if(!f)return;const img=new Image();img.onload=()=>{const c=document.createElement('canvas');c.width=c.height=320;const x=c.getContext('2d'),r=Math.max(320/img.width,320/img.height);
  x.drawImage(img,(320-img.width*r)/2,(320-img.height*r)/2,img.width*r,img.height*r);const url=c.toDataURL('image/jpeg',.85);try{localStorage.setItem(PHOTO_KEY,url)}catch(_){}photo=new Image();photo.onload=()=>{drawPortrait($('oliC'));oliverCard()};photo.src=url;URL.revokeObjectURL(img.src)};img.src=URL.createObjectURL(f)};
 const pd=$('photoDel');if(pd)pd.onclick=()=>{try{localStorage.removeItem(PHOTO_KEY)}catch(_){}photo=null;drawPortrait($('oliC'));oliverCard()}}
function backupCard(){save();let code='';try{code=encode(localStorage.getItem(SAVE_KEY)||JSON.stringify(S))}catch(e){}
 card(`<h2>Záloha světa</h2><p>Svět se ukládá sám každých pár vteřin. Pro jistotu si můžeš zkopírovat zálohu a schovat ji třeba do poznámek.</p><textarea id="bk" readonly>${code}</textarea>
 <div class="btns"><button id="cp">Zkopírovat zálohu</button><button class="sec" id="ld">Nahrát zálohu</button><button class="sec" data-close>Zavřít</button></div><p id="bkm" style="font-size:14px;color:#9fb0bf"></p>`,false);
 $('cp').onclick=()=>{navigator.clipboard&&navigator.clipboard.writeText(code).then(()=>$('bkm').textContent='Zkopírováno.',()=>{$('bk').select();$('bkm').textContent='Označeno, zkopíruj si to.'})};
 $('ld').onclick=()=>{const t=$('bk');if(t.readOnly){t.readOnly=false;t.value='';t.placeholder='Sem vlož kód zálohy a klikni znovu na Nahrát zálohu.';t.focus();return}
  try{const s=JSON.parse(decode(t.value));const old=localStorage.getItem(SAVE_KEY);localStorage.setItem(SAVE_KEY+'-pred-nahranim',old||'');loadFrom(s);save();closeCard();toast('Záloha nahrána.')}catch(e){$('bkm').textContent='Tenhle kód nefunguje. Zkontroluj, že je celý.'}}}
$('oli').onclick=()=>{ac();oliverCard()};$('quest').onclick=()=>{ac();oliverCard()};$('menu').onclick=backupCard;
$('zin').onclick=()=>zoom(1.25);$('zout').onclick=()=>zoom(.8);
$('home').onclick=()=>{const h=S.b.find(b=>b.t==='hq');cam.x=h.x+1.5;cam.y=h.y+2.5};
const SPEEDS=[1,2,4,0];$('speed').onclick=()=>{S.speed=SPEEDS[(SPEEDS.indexOf(S.speed)+1)%4];speedUI()};
function speedUI(){$('speed').textContent=S.speed?S.speed+'×':'Pauza'}
function sndUI(){$('snd').classList.toggle('off',!S.snd);$('mus').classList.toggle('off',!S.mus)}
$('snd').onclick=()=>{ac();S.snd=S.snd?0:1;sndUI()};$('mus').onclick=()=>{ac();S.mus=S.mus?0:1;sndUI()};
$('modal').addEventListener('click',e=>{if(e.target.id==='modal')closeCard()});
function size(){DPR=Math.min(2,window.devicePixelRatio||1);W=innerWidth;H=innerHeight;cv.width=W*DPR;cv.height=H*DPR}
addEventListener('resize',size);

/* ---------------- malá mapa ---------------- */
const mini=$('mini'),mg=mini.getContext('2d'),MS=2;let miniT=0;
const MC={g:[92,134,60],f:[46,92,40],w:[52,108,166],s:[214,196,140],r:[140,138,130],road:[60,62,68],b:[255,214,74],hq:[230,70,60]};
function miniW(px,py){const a=(px-mini.width/2)/(MS/2),b=(py-mini.height/2)/(MS/4);return[cam.x+(a+b)/2,cam.y+(b-a)/2]}
function drawMini(){const w=mini.width,h=mini.height,img=mg.createImageData(w,h),d=img.data;
 for(let py=0;py<h;py++)for(let px=0;px<w;px++){const[fx,fy]=miniW(px+.5,py+.5),x=Math.floor(fx),y=Math.floor(fy),k=K(x,y);let c;
  const id=occ.get(k);if(id!==undefined)c=bmap.get(id).t==='hq'?MC.hq:MC.b;else if(roads.has(k))c=MC.road;else{const t=terr(x,y);c=t===1?MC.w:t===2?MC.s:t===3?MC.r:(tree(x,y)?MC.f:MC.g)}
  const o=(py*w+px)*4;d[o]=c[0];d[o+1]=c[1];d[o+2]=c[2];d[o+3]=255}
 mg.putImageData(img,0,0);
 const toM=(wx,wy)=>[mini.width/2+(wx-wy-(cam.x-cam.y))*MS/2,mini.height/2+(wx+wy-(cam.x+cam.y))*MS/4];
 const q=[S2W(0,0),S2W(W,0),S2W(W,H),S2W(0,H)].map(p=>toM(p[0],p[1]));mg.strokeStyle='#fff';mg.lineWidth=2;mg.beginPath();q.forEach((p,i)=>i?mg.lineTo(p[0],p[1]):mg.moveTo(p[0],p[1]));mg.closePath();mg.stroke()}
mini.addEventListener('pointerdown',e=>{e.preventDefault();const r=mini.getBoundingClientRect(),[x,y]=miniW((e.clientX-r.left)/r.width*mini.width,(e.clientY-r.top)/r.height*mini.height);cam.x=x;cam.y=y;miniT=9});

/* ---------------- start ---------------- */
if(!load())freshWorld();
try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
try{if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('../sw.js',{scope:'../'}).catch(()=>{})}catch(e){}
size();buildChips();buildTools();drawMini();pick('look');drawPortrait($('oliC'));speedUI();sndUI();chipsUI();questUI();
if(!S.intro){S.intro=1;intro()}
let last=-1,uiT=0,saveT=0;
function frame(t){const rdt=last<0?0:Math.min(.1,(t-last)/1000);last=t;const dt=rdt*S.speed;
 if(dt>0){let r=dt;while(r>0){const s=Math.min(r,.1);sim(s);r-=s}}
 smoke.forEach(p=>p.t+=rdt);smoke=smoke.filter(p=>p.t<3);flo.forEach(f=>f.t+=rdt);flo=flo.filter(f=>f.t<1.6);chips.forEach(p=>p.t+=rdt*2);chips=chips.filter(p=>p.t<1);
 uiT+=rdt;if(uiT>.4){uiT=0;chipsUI();questUI();if(sel)showInfo()}
 saveT+=rdt;if(saveT>5){saveT=0;save()}
 if(toastT>0){toastT-=rdt;if(toastT<=0)$('toast').style.opacity=0}
 render();confirmUI();miniT+=rdt;if(miniT>1.2){miniT=0;drawMini()}music();requestAnimationFrame(frame)}
requestAnimationFrame(frame);
addEventListener('pagehide',save);document.addEventListener('visibilitychange',()=>{if(document.hidden)save()});
window.__olicek={get S(){return S},sim,place,save,render};
}
