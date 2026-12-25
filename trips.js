// 점으로 그린 지구본 위에 이동 경로를 띄운다. 외부 도구나 통신 없이 이 파일만으로 그린다
(() => {
const T=JSON.parse(document.getElementById("trips-data").textContent),box=document.getElementById("map"),cv=box.querySelector("canvas"),g=cv.getContext("2d"),svg=box.querySelector("svg"),NS=svg.namespaceURI,$=i=>document.getElementById(i);
const gDot=svg.querySelector(".dots"),me=svg.querySelector(".me"),when=$("when"),where=$("where"),btn=$("play"),bar=$("bar"),ticks=document.querySelector(".ticks"),years=document.querySelector(".years");
const calm=matchMedia("(prefers-reduced-motion: reduce)").matches,D=Math.PI/180,{sin,cos,hypot,min,max,abs,PI}=Math;
const vec=(lo,la)=>[cos(la*D)*cos(lo*D),cos(la*D)*sin(lo*D),sin(la*D)],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],unit=v=>{const n=hypot(...v);return v.map(x=>x/n)};

// 땅: 해안선을 읽고, 0.2도 칸마다 땅인지 미리 표시해 둔다
const rings=$("land").textContent.trim().slice(1).split("M").map(r=>r.split("L").map(p=>p.split(" ").map(Number)));
const GW=1800,GH=900,land=new Uint8Array(GW*GH),cross=Array.from({length:GH},()=>[]);
for(const r of rings)for(let i=0;i<r.length;i++){const [x1,y1]=r[i],[x2,y2]=r[(i+1)%r.length],a=(90-max(y1,y2))*5-.5,b=(90-min(y1,y2))*5-.5;for(let k=max(0,Math.ceil(a));k<b&&k<GH;k++){const la=90-(k+.5)/5;cross[k].push(x1+(x2-x1)*(la-y1)/(y2-y1))}}
cross.forEach((c,k)=>{c.sort((a,b)=>a-b);for(let i=0;i+1<c.length;i+=2)for(let j=Math.ceil(c[i]*5-.5);j<c[i+1]*5-.5;j++)land[k*GW+((j%GW)+GW)%GW]=1});
const isLand=(lo,la)=>land[min(GH-1,((90-la)*5)|0)*GW+((((lo*5)|0)%GW)+GW)%GW];
const coast=rings.map(r=>{const o=new Float32Array((r.length+1)*3);[...r,r[0]].forEach(([x,y],i)=>o.set(vec(x,y),i*3));return o});

// 여행
const P={},el=(n,c,p)=>{const e=document.createElementNS(NS,n);if(c)e.setAttribute("class",c);p.append(e);return e};
for(const [k,[lo,la,side]] of Object.entries(T.places))P[k]={k,v:vec(lo,la),side,n:0};
const home=P[T.home],legs=[],N=56;
const every=T.trips.map(([m,kind,...s])=>{const own=s[0][0]==="=";if(own)s[0]=s[0].slice(1);const path=own?s:[T.home,...s,T.home],a=legs.length,t={m,kind,s,path,i:0,from:a,home:own&&s.at(-1)===T.home};
  for(let j=1;j<path.length;j++){const A=P[path[j-1]],B=P[path[j]],w=Math.acos(max(-1,min(1,dot(A.v,B.v)))),h=min(.34,w*.3),pts=[],low=[],mid=[];
    for(let q=0;q<=N;q++){const u=q/N,f1=sin((1-u)*w)/sin(w),f2=sin(u*w)/sin(w),v=A.v.map((x,i)=>x*f1+B.v[i]*f2),r=1+h*4*u*(1-u);low.push(v);pts.push(v.map(x=>x*r));mid.push(v.map(x=>x*(1+(r-1)*.22)))}
    legs.push({a:A,b:B,t,w,back:j===path.length-1,pts,low,mid,twice:legs.slice(a).some(o=>o.a===B&&o.b===A)})}
  t.to=legs.length;return t});
let kind="all",trips=[];
const pick=k=>{kind=k;every.forEach(t=>t.i=-1);trips=every.filter(t=>k==="all"||t.kind===k);trips.forEach((t,i)=>t.i=i);for(const p of Object.values(P)){const v=trips.filter(t=>t.s.includes(p.k));p.n=v.length;p.first=v.length?v[0].i:Infinity;p.kinds=new Set(v.map(t=>t.kind))}
  ticks.replaceChildren(...trips.map(t=>{const e=document.createElement("i");e.className=t.kind;e.style.left=pos(t.i);return e}))};
const pos=i=>`calc(8px + (100% - 16px)*${i/trips.length})`;
for(const p of Object.values(P)){p.c=el("circle","dot",gDot);p.t=el("text","name",svg);p.t.textContent=p.k}
const month=m=>m.split("/").map(x=>new Date(x+"-15T00:00").toLocaleDateString("en-US",{month:"short",year:"numeric"})).join(" – ");

// 시점: 여행지는 비스듬히 내려다봐서 경로가 솟아 보이게 하고, 전체 보기는 지구 한 바퀴를 담는다
let W=0,H=0,cam=null,goal=null,cur=0,leg=0,f=0,raw=0,playing=false,last=0,hold=0,live=false,manual=false,touched=false,paused=false,col={};
const axes=c=>{const a=c.lo*D,b=c.la*D;return{r:[-sin(a),cos(a),0],u:[-sin(b)*cos(a),-sin(b)*sin(a),cos(b)],f:[cos(b)*cos(a),cos(b)*sin(a),sin(b)]}};
const see=c=>{const m=axes(c);return v=>{const x=dot(m.r,v),y=dot(m.u,v),z=dot(m.f,v);return[W/2+(x-c.x)*c.R,H/2-(y-c.y)*c.R,z,z>0||x*x+y*y>1]}};
function aim(){
  if(cur>=trips.length)return{lo:128,la:29,x:0,y:0,R:min(W*.43,H*.45)};
  const t=trips[cur],vs=t.path.map(k=>P[k].v),c=unit(vs.reduce((a,v)=>a.map((x,i)=>x+v[i]),[0,0,0])),A=T.places[t.path[0]],far=t.path.map(k=>T.places[k]).reduce((a,b)=>dot(vec(...a),vec(...A))<dot(vec(...b),vec(...A))?a:b),span=Math.acos(dot(vec(...far),vec(...A)))/D,
    // 경로가 휘어 보이는 쪽에서 내려다본다
    turn=16*max(0,1-span/70)*(((far[0]-A[0]+540)%360-180)*(far[1]-A[1])<0?-1:1),v={lo:Math.atan2(c[1],c[0])/D+turn,la:max(-55,Math.asin(c[2])/D-27)},m=axes(v),xs=[],ys=[];
  for(const p of [...vs,...legs.slice(t.from,t.to).flatMap(l=>[l.pts[N/4],l.pts[N/2],l.pts[N*3/4]])]){xs.push(dot(m.r,p));ys.push(dot(m.u,p))}
  const x0=min(...xs),x1=max(...xs),y0=min(...ys),y1=max(...ys);
  return{...v,x:(x0+x1)/2,y:(y0+y1)/2,R:min((W-min(230,W*.34))/max(x1-x0,.2),(H-120)/max(y1-y0,.14))};
}
const mode=()=>cur>=trips.length;
// 이름표: 서로 겹치면 다른 쪽에 놓고, 전체 보기에서 자리가 없으면 생략한다
function layout(c){
  const all=mode()||manual,s=see(c),used=[],q=p=>p.q;
  for(const p of Object.values(P)){p.show=false;p.q=s(p.v)}
  const vis=Object.values(P).filter(p=>(p===home||p.n&&(mode()||p.first<=cur))&&p.q[2]>.03),on=mode()?[]:trips[cur].path.map(k=>P[k]);
  const want=(all?vis:on).slice().sort((a,b)=>on.includes(b)-on.includes(a)||(b===home)-(a===home)||b.n-a.n);
  for(const p of new Set(want)){const w=p.k.length*7.4+4,[x,y]=p.q,o={r:[x+9,y-8],l:[x-9-w,y-8],t:[x-w/2,y-26],b:[x-w/2,y+10]};
    const ok=d=>{const [a,b]=o[d];return a>10&&b>8&&a+w<W-10&&b+16<H-8&&!used.some(u=>a<u[0]+u[2]&&u[0]<a+w&&b<u[1]+16&&u[1]<b+16)&&!vis.some(z=>z!==p&&q(z)[0]>a-5&&q(z)[0]<a+w+5&&q(z)[1]>b-4&&q(z)[1]<b+20)};
    const sides=[p.side,"r","l","t","b"],free=(a,b,w)=>!used.some(u=>a<u[0]+u[2]&&u[0]<a+w&&b<u[1]+16&&u[1]<b+16)&&!on.some(z=>z!==p&&q(z)[0]>a-5&&q(z)[0]<a+w+5&&q(z)[1]>b-4&&q(z)[1]<b+20);
    const d=sides.find(ok)||(on.includes(p)?sides.find(d=>free(...o[d],w)):undefined);if(!d&&all&&p!==home)continue;p.show=true;p.s=d||(p===home?"t":p.side);used.push([...o[p.s],w])}
}
const smooth=t=>t<.5?2*t*t:1-(-2*t+2)**2/2;
const paint=()=>{const s=getComputedStyle(document.documentElement);for(const k of ["land","sea","air","biz","per","ink"])col[k]=s.getPropertyValue("--"+k).trim()};
function dots(c,step,alpha){ // 화면에 보이는 범위의 땅만 점으로 찍는다
  if(alpha<.02)return;const m=axes(c),ox=c.x,oy=c.y,rr=ox*ox+oy*oy,zz=Math.sqrt(max(0,1-min(1,rr))),mid=unit([0,1,2].map(i=>m.r[i]*ox+m.u[i]*oy+m.f[i]*zz)),la0=Math.asin(mid[2])/D,lo0=Math.atan2(mid[1],mid[0])/D;
  const half=hypot(W,H)/2/c.R,rad=half>.62?181:min(181,half/max(.35,zz)/D*1.25),lev=[new Path2D,new Path2D,new Path2D],r=min(1.75,max(.8,c.R*step*D*.2));
  for(let k=Math.ceil(max(-58,la0-rad)/step);k*step<=min(84,la0+rad);k++){const la=k*step,cl=cos(la*D),sl=sin(la*D),n=max(1,Math.round(360*cl/step)),d=360/n,wide=min(180,rad/max(.05,cl));
    for(let i=Math.ceil((lo0-wide)/d),e=wide>=180?i+n-1:(lo0+wide)/d;i<=e;i++){const lo=i*d;if(!isLand(lo+720,la))continue;const x=cl*cos(lo*D),y=cl*sin(lo*D),z=m.f[0]*x+m.f[1]*y+m.f[2]*sl;if(z<.02)continue;
      const X=W/2+(m.r[0]*x+m.r[1]*y-ox)*c.R,Y=H/2-(m.u[0]*x+m.u[1]*y+m.u[2]*sl-oy)*c.R;if(X<-3||Y<-3||X>W+3||Y>H+3)continue;const p=lev[z>.5?2:z>.22?1:0];p.moveTo(X,Y);p.lineTo(X+.02,Y)}}
  g.setLineDash([]);g.lineCap="round";g.strokeStyle=col.land;g.lineWidth=r*2;lev.forEach((p,i)=>{g.globalAlpha=alpha*[.3,.6,.9][i];g.stroke(p)});
}
function trace(pts,s,to){g.beginPath();let pen=false,end=null;const n=to*N;for(let q=0;q<=n+.999&&q<=N;q++){let v=pts[q];if(q>n){const u=n-q+1,o=pts[q-1];v=v.map((x,i)=>o[i]+(x-o[i])*u)}const [x,y,,ok]=s(v);if(ok){pen?g.lineTo(x,y):g.moveTo(x,y);end=[x,y]}pen=ok}return end}
// 점 간격은 확대할수록 촘촘해지고, 바뀔 때만 잠깐 섞인다
let lv=-1,was=0,mix=1;const fine=R=>max(0,Math.round(Math.log2(R*1.6*D/7.4)));
function draw(){
  const all=mode(),s=see(cam),cx=W/2-cam.x*cam.R,cy=H/2+cam.y*cam.R,R=cam.R;g.clearRect(0,0,W,H);g.lineCap=g.lineJoin="round";
  // 대기와 바다
  const air=g.createRadialGradient(cx,cy,R*.98,cx,cy,R*1.13);air.addColorStop(0,col.air+"38");air.addColorStop(.35,col.air+"14");air.addColorStop(1,col.air+"00");g.globalAlpha=1;g.fillStyle=air;g.fillRect(0,0,W,H);
  g.beginPath();g.arc(cx,cy,R,0,7);g.fillStyle=col.sea;g.fill();g.strokeStyle=col.air;g.globalAlpha=.22;g.lineWidth=1;g.stroke();
  // 땅
  const n=fine(R);if(lv<0||calm)lv=n,mix=1;if(mix<1)dots(cam,1.6/2**was,1-mix);dots(cam,1.6/2**lv,mix);
  const ca=max(0,min(1,(R-260)/500));
  if(ca>0){const m=axes(cam);g.beginPath();for(const o of coast){let pen=false;for(let i=0;i<o.length;i+=3){const x=o[i],y=o[i+1],z=o[i+2];if(m.f[0]*x+m.f[1]*y+m.f[2]*z<.01){pen=false;continue}const X=W/2+(m.r[0]*x+m.r[1]*y-cam.x)*R,Y=H/2-(m.u[0]*x+m.u[1]*y+m.u[2]*z-cam.y)*R;if(X<-60||Y<-60||X>W+60||Y>H+60){pen=false;continue}pen?g.lineTo(X,Y):g.moveTo(X,Y);pen=true}}g.globalAlpha=ca*.6;g.strokeStyle=col.land;g.lineWidth=.9;g.stroke()}
  // 지난 경로, 지금 경로
  let tip=null;const seen=new Set();
  legs.forEach((l,i)=>{const k=l.t.i;if(k<0||!(all||k<cur))return;const id=[l.a.k,l.b.k].sort()+l.t.kind;if(seen.has(id))return;seen.add(id);g.strokeStyle=l.t.kind==="personal"?col.per:col.biz;g.setLineDash(l.t.kind==="personal"?[4,4]:[]);g.globalAlpha=all?.62:.2;g.lineWidth=all?1.3:1;trace(all?l.mid:l.pts,s,1);g.stroke()});
  if(!all)for(let i=trips[cur].from;i<=leg;i++){const l=legs[i],to=i===leg?f:1,c=l.t.kind==="personal"?col.per:col.biz;
    if(l.twice){if(i===leg)tip=trace(l.pts,s,to)||s(l.a.v);continue}
    g.setLineDash([]);g.strokeStyle=col.ink;g.globalAlpha=.13;g.lineWidth=1.6;trace(l.low,s,to);g.stroke();
    g.strokeStyle=c;g.globalAlpha=.14;g.lineWidth=8;const e=trace(l.pts,s,to);g.stroke();g.globalAlpha=1;g.lineWidth=2.4;g.setLineDash(l.t.kind==="personal"?[6,5]:[]);
    if(i===leg&&f<1&&e){const a=s(l.pts[0]),gr=g.createLinearGradient(a[0],a[1],e[0],e[1]+.01);gr.addColorStop(0,c+"55");gr.addColorStop(1,c);g.strokeStyle=gr}g.stroke();if(i===leg)tip=e||s(l.a.v)}
  g.setLineDash([]);g.globalAlpha=1;
  for(const p of Object.values(P)){const [x,y,z]=s(p.v),ok=z>.03&&(p===home||p.n&&(all||p.first<=cur)),r=p===home?5:3.4+min(2.6,Math.sqrt(p.n)*.6);p.c.style.display=ok?"":"none";p.t.style.display=ok&&p.show?"":"none";if(!ok)continue;
    p.c.setAttribute("class","dot "+(p===home?"home":p.kinds.size===2?"both":[...p.kinds][0]));p.c.style.opacity=all||p===home||trips[cur].path.includes(p.k)?1:.38;p.c.setAttribute("cx",x);p.c.setAttribute("cy",y);p.c.setAttribute("r",r);if(!p.show)continue;
    const d=r+5,o=p.s;p.t.setAttribute("text-anchor",o==="l"?"end":o==="r"?"start":"middle");p.t.setAttribute("x",x+(o==="l"?-d:o==="r"?d:0));p.t.setAttribute("y",y+(o==="t"?-d-1:o==="b"?d+11:4.5))}
  me.style.display=tip?"":"none";if(tip)me.setAttribute("transform",`translate(${tip[0]} ${tip[1]})`);
}
function say(){const all=mode(),t=trips[cur];when.textContent=all?{all:"All trips",business:"Business trips",personal:"Personal trips"}[kind]:month(t.m);
  where.textContent=all?`${trips.filter(t=>!t.home).length} trips to ${Object.values(P).filter(p=>p.n&&p!==home).length} places`:t.s.join(" → ")+(kind==="all"?` · ${t.kind==="business"?"Business":"Personal"}`:"");
  bar.value=all?trips.length:cur;bar.setAttribute("aria-valuetext",`${when.textContent}, ${where.textContent}`);btn.textContent=playing?"Pause":"Play";[...ticks.children].forEach((e,i)=>e.className=trips[i].kind+(all||i<=cur?" on":"")+(!all&&i===cur?" now":""))}
function go(i,end){cur=i;manual=false;if(i<trips.length){leg=end?trips[i].to-1:trips[i].from;f=raw=end?1:0}hold=0;goal=aim();layout(goal);say()}
function tick(t){const dt=min(50,t-last);last=t;let far=0;if(mix<1)mix=min(1,mix+dt/280);else if(fine(cam.R)!==lv){was=lv;lv=fine(cam.R);mix=.01}
  if(!manual){const q=calm?1:1-Math.exp(-dt/300),dl=((goal.lo-cam.lo+540)%360+360)%360-180;cam.lo+=dl*q;cam.la+=(goal.la-cam.la)*q;cam.x+=(goal.x-cam.x)*q;cam.y+=(goal.y-cam.y)*q;cam.R*=(goal.R/cam.R)**q;far=abs(dl*D)*cam.R+abs(goal.la-cam.la)*D*cam.R+hypot(goal.x-cam.x,goal.y-cam.y)*cam.R+abs(goal.R/cam.R-1)*300}
  if(playing){if(hold>0)hold-=dt;else if(raw<1){const l=legs[leg];raw=min(1,raw+dt/((l.back?.72:1)*(420+min(420,l.w*330))));f=smooth(raw);if(raw===1)hold=l.back?140:300}
    else if(leg+1<trips[cur].to){leg++;raw=f=0}else if(cur+1<trips.length){go(cur+1);hold=260}else{playing=false;go(trips.length)}}
  draw();if(playing||far>.4||mix<1||fine(cam.R)!==lv)requestAnimationFrame(tick);else live=false}
const wake=()=>{if(!live){live=true;last=performance.now();requestAnimationFrame(tick)}};
function size(){W=box.clientWidth;H=box.clientHeight;const r=min(2,devicePixelRatio||1);cv.width=W*r;cv.height=H*r;g.setTransform(r,0,0,r,0,0);svg.setAttribute("viewBox",`0 0 ${W} ${H}`);manual=false;goal=aim();cam={...goal};lv=-1;layout(goal);draw();label()}
function label(){let y="",x=-99;years.replaceChildren(...trips.flatMap((t,i)=>{const n=t.m.slice(0,4),at=8+(W-16)*i/trips.length;if(n===y||(y=n,at-x<38)||at>W-30)return[];x=at;const e=document.createElement("span");e.textContent=n;e.style.left=pos(i);return[e]}))}
const start=()=>{if(mode())go(0);manual=false;playing=true;say();wake()};
btn.onclick=()=>{touched=true;paused=false;if(playing){playing=false;say()}else start()};
bar.oninput=()=>{touched=true;paused=false;playing=false;go(+bar.value,true);wake()};
const tabs=[...document.querySelectorAll("#kinds button")];
tabs.forEach(b=>b.onclick=()=>{touched=true;paused=false;playing=false;pick(b.dataset.k);tabs.forEach(x=>x.setAttribute("aria-pressed",x===b));for(const r of document.querySelectorAll("#trips tr[data-k]"))r.hidden=kind!=="all"&&r.dataset.k!==kind;bar.max=trips.length;go(trips.length);label();wake()});
// 끌어서 돌리기. 휴대폰에서 위아래로 밀면 페이지가 그대로 움직인다
let grab=null;
box.onpointerdown=e=>{if(e.button)return;grab=[e.clientX,e.clientY,cam.lo,cam.la];box.setPointerCapture(e.pointerId)};
box.onpointermove=e=>{if(!grab)return;const dx=e.clientX-grab[0],dy=e.clientY-grab[1];if(!manual&&hypot(dx,dy)<4)return;touched=manual=true;paused=false;if(playing){playing=false;say()}box.classList.add("drag");const k=1/D/cam.R;cam.lo=grab[2]-dx*k;cam.la=max(-75,min(75,grab[3]+dy*k));layout(cam);if(!live)requestAnimationFrame(()=>live||draw())};
box.onpointerup=box.onpointercancel=()=>{grab=null;box.classList.remove("drag")};
$("trips").hidden=false;paint();pick("all");cur=trips.length;bar.max=trips.length;size();say();new ResizeObserver(()=>{if(box.clientWidth!==W||box.clientHeight!==H)size()}).observe(box);
matchMedia("(prefers-color-scheme: dark)").addEventListener("change",()=>{paint();draw()});
// 지도가 절반쯤 보이면 재생하고, 거의 안 보이면 멈췄다가 다시 보일 때 이어서 재생한다
let begin=0,began=false;
new IntersectionObserver(es=>{const v=es.at(-1).intersectionRatio;clearTimeout(begin);
  if(v>=.5){if(paused){paused=false;playing=true;say();wake()}else if(!calm&&!began&&!touched)begin=setTimeout(()=>{if(!touched){began=true;start()}},600)}
  else if(v<.2&&playing){playing=false;paused=true;say()}},{threshold:[0,.2,.5]}).observe(box);
})();
