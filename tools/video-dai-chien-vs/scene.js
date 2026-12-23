// Trang dựng của khuôn "Đại chiến VS": window.render(t) vẽ khung tại giây t (không đồng hồ, không ngẫu nhiên), render.mjs chụp lại.
// Hai phe chia đôi khung bằng một đường sét; phe đang nói đẩy đường sét sang phe kia. Dữ liệu: schema.json.
import * as THREE from 'three';
import { cues, scenesOf } from './config.js';
const Q=+(new URLSearchParams(location.search).get('q')||1); // độ phân giải các lớp vẽ so với 1080×1920 (bản nháp: 0,5); chữ luôn đủ nét
const DATA=await (await fetch('/__data.json')).json(),PAL=await (await fetch('/palettes.json')).json();
const esc=v=>Array.isArray(v)?v.map(esc):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,k==='front'||k==='back'?x:esc(x)])):typeof v==='string'?v.normalize('NFC').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/≈/g,'~'):v; // Anton không có ký tự ≈
const D={teams:esc(DATA.teams),scenes:scenesOf(esc(DATA))};
const TA=D.teams.a,TB=D.teams.b,PA=PAL[TA.color],PB=PAL[TB.color];
const W=1080,H=1920,A=PA.main,B=PB.main,$=s=>document.querySelector(s);
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t;
const out=t=>1-Math.pow(1-cl(t),4), back=t=>{t=cl(t);const c=1.9;return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2)};
const spring=t=>t<=0?0:1-Math.exp(-7*t)*Math.cos(15*t);
const rnd=i=>{const x=Math.sin(i*127.1+3.7)*43758.5453;return x-Math.floor(x)};
let acc=0;for(const s of D.scenes){s.t0=acc;acc+=s.d}
window.TOTAL=+acc.toFixed(3);window.SCENES=D.scenes.map(s=>({key:s.id,start:+s.t0.toFixed(3),dur:+s.d.toFixed(3)}));window.CUES=cues(D.scenes);
const DUR=acc;
// ---------- 3D
const R=new THREE.WebGLRenderer({canvas:$('#gl'),alpha:true,antialias:true,preserveDrawingBuffer:true});
R.setSize(W*Q,H*Q,false);R.outputColorSpace=THREE.SRGBColorSpace;
const S=new THREE.Scene(),fov=26,cz=H/2/Math.tan(fov/2*Math.PI/180),C=new THREE.PerspectiveCamera(fov,W/H,100,9000);C.position.z=cz;
for(const id of ['#bg','#fx']){const c=$(id);c.width=W*Q;c.height=H*Q;c.getContext('2d').scale(Q,Q)}
const L=new THREE.TextureLoader(),tex=async u=>{const t=await L.loadAsync(u);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;t.generateMipmaps=true;return t};
async function card(k,fans){const cy=0; // ảnh đã được đưa về giữa khung 800×800 (api: dai_chien_vs.normalized)
  const g=new THREE.Group(),f=await tex((k=='a'?TA:TB).front),b=await tex((k=='a'?TA:TB).back||(k=='a'?TA:TB).front),T=104,geo=new THREE.PlaneGeometry(800,800);
  const mats=[];const mk=(o)=>{const m=new THREE.MeshBasicMaterial({alphaTest:.5,side:THREE.DoubleSide,...o});mats.push(m);return m};
  const inner=new THREE.Group();inner.position.set(0,cy,0);g.add(inner);
  const uS={value:-1};const fmt0=mk({map:f,side:THREE.FrontSide});fmt0.onBeforeCompile=s=>{s.uniforms.uS=uS;s.fragmentShader='uniform float uS;\n'+s.fragmentShader.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
 float sw=vMapUv.x+vMapUv.y*.45-uS;diffuseColor.rgb+=vec3(.85)*exp(-sw*sw*260.)*(.25+diffuseColor.rgb);`)};const fr=new THREE.Mesh(geo,fmt0);fr.position.z=T/2;inner.add(fr);
  const bk=new THREE.Mesh(geo,mk({map:b,side:THREE.FrontSide}));bk.rotation.x=Math.PI;bk.position.z=-T/2;bk.position.y=-cy*0.3;inner.add(bk);
  const N=26;for(let i=1;i<N;i++){const z=lerp(-T/2,T/2,i/N),v=[.05,.10,.07,.13][i%4],led=i>=N-7&&i<N-4;
    const m=mk({alphaMap:null,map:f});m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>\n diffuseColor.rgb=${led?`vec3(${(k=='a'?PA:PB).led})`:`vec3(${v.toFixed(3)})`};`)};m.customProgramCacheKey=()=>'l'+k+led+v.toFixed(3);
    const p=new THREE.Mesh(geo,m);p.position.z=z;p.scale.set(.994,.994,1);inner.add(p)}
  const fm=[];for(const {x,y,r} of fans||[]){const c=new THREE.CircleGeometry(r,64),uv=c.attributes.uv,ps=c.attributes.position;
    for(let i=0;i<uv.count;i++)uv.setXY(i,(x+ps.getX(i))/800,1-(y-ps.getY(i))/800);
    const m=new THREE.Mesh(c,mk({map:f,side:THREE.FrontSide,alphaTest:.05}));m.position.set(x-400,400-y,T/2+1.5);inner.add(m);fm.push(m)}
  const hm=new THREE.MeshBasicMaterial({map:f,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});hm.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`float al=0.;for(int i=0;i<24;i++){float an=float(i)*2.399,rr=sqrt(float(i)/24.)*.075;al+=texture2D(map,(vMapUv-.5)*1.2+.5+vec2(cos(an),sin(an))*rr).a;}
 diffuseColor=vec4(${(k=='a'?PA:PB).halo},al/24.*.95);`)};const hl=new THREE.Mesh(new THREE.PlaneGeometry(960,960),hm);hl.position.z=-T/2-6;inner.add(hl);
  g.userData={mats,fm,uS};S.add(g);return g}
const cA=await card('a',TA.fans),cB=await card('b',TB.fans);
const shT=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d'),g=x.createRadialGradient(128,128,10,128,128,126);g.addColorStop(0,'rgba(0,0,0,.8)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,256,256);return new THREE.CanvasTexture(c)})();
for(const g of [cA,cB]){const s=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:shT,transparent:true,depthWrite:false}));s.renderOrder=-1;S.add(s);g.userData.sh=s}
function put(g,x,y,w,ry,rx,rz,fan,vis=1){g.userData.uS.value=((fan/7+g.id*.7)%2.3)*1.6-.4;g.visible=vis>0;const k=w/745;g.position.set(x-W/2,H/2-y,0);g.scale.setScalar(k);g.rotation.set(rx,ry,rz);
  g.userData.fm.forEach((m,i)=>m.rotation.z=-fan*(i?1:1));const b=1+.10*Math.sin(ry*2+.6);g.userData.mats.forEach(m=>m.color.setScalar(b));
  const s=g.userData.sh;s.visible=vis>0;s.position.set(x-W/2,H/2-y-w*.36,-300);s.scale.set(w*1.15*(.35+.65*Math.abs(Math.cos(ry))),w*.24,1)}
// ---------- nền phát sáng
const bg=$('#bg').getContext('2d'),fx=$('#fx').getContext('2d');
const SL=70, yAt=(d,x)=>d+SL/2-SL*x/W;
const glow=(c,x,y,r,col,al)=>{const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,`rgba(${col},${al})`);g.addColorStop(.35,`rgba(${col},${al*.45})`);g.addColorStop(1,`rgba(${col},0)`);c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)};
const mkS=col=>{const c=document.createElement('canvas');c.width=c.height=64;glow(c.getContext('2d'),32,32,32,col,1);return c};const spA=mkS(PA.hot),spB=mkS(PB.hot),spW=mkS('255,255,255');
function zone(c,base,col,hot,x,y,w,t,dir){
  c.fillStyle=base;c.fillRect(0,0,W,H);c.globalCompositeOperation='lighter';
  glow(c,x,y,1150,col,.62);
  const n=14;for(let i=0;i<n;i++){const a=i/n*Math.PI*2+t*.13*dir,wd=.10+.09*rnd(i+(dir>0?0:40)),al=.10+.10*Math.sin(t*1.7+i*2.1);const g=c.createRadialGradient(x,y,60,x,y,1500);g.addColorStop(0,`rgba(${hot},${al+.12})`);g.addColorStop(1,`rgba(${col},0)`);c.fillStyle=g;c.beginPath();c.moveTo(x,y);c.lineTo(x+1700*Math.cos(a-wd),y+1700*Math.sin(a-wd));c.lineTo(x+1700*Math.cos(a+wd),y+1700*Math.sin(a+wd));c.fill()}
  glow(c,x,y,w*.85,hot,.55);
  // bệ sáng
  const ey=y+w*.36;for(const [k,al,lw] of [[.62,.95,5],[.74,.45,3],[.88,.22,2]]){c.strokeStyle=`rgba(${hot},${al})`;c.lineWidth=lw;c.beginPath();c.ellipse(x,ey,w*k,w*k*.17,0,0,7);c.stroke()}
  c.strokeStyle='rgba(255,255,255,.9)';c.lineWidth=7;for(let i=0;i<3;i++){const a=t*1.6*dir+i*2.09;c.beginPath();c.ellipse(x,ey,w*.62,w*.62*.17,0,a,a+.45);c.stroke()}
  // bụi sáng
  for(let i=0;i<60;i++){const sp=30+rnd(i)*90,py=(rnd(i+200)*H-sp*t*1.0%H+H*3)%H,px=rnd(i+90)*W+Math.sin(t*.8+i)*30,r=3+rnd(i+5)*9,tw=.35+.65*Math.abs(Math.sin(t*(1+rnd(i)*2)+i));c.globalAlpha=.8*tw;c.drawImage(dir>0?spA:spB,px-r*2.6,py-r*2.6,r*5.2,r*5.2);c.globalAlpha=1}
  c.globalCompositeOperation='source-over'}
function territory(d,pA,pB,t,wA=600,wB=600){
  zone(bg,PB.base,PB.beam,PB.hot,pB[0],pB[1],pB[2]||wB,t,-1);
  bg.save();bg.beginPath();bg.moveTo(0,-10);bg.lineTo(W,-10);bg.lineTo(W,yAt(d,W));bg.lineTo(0,yAt(d,0));bg.closePath();bg.clip();
  zone(bg,PA.base,PA.beam,PA.hot,pA[0],pA[1],pA[2]||wA,t,1);bg.restore();
  if(d<-50)return;
  // tia điện ở đường ranh
  const path=(amp,seed)=>{bg.beginPath();for(let i=0;i<=40;i++){const x=W*i/40;const y=yAt(d,x)+amp*(rnd(i*13+Math.floor(t*20)*7+seed)-.5);i?bg.lineTo(x,y):bg.moveTo(-10,y)}};
  bg.globalCompositeOperation='lighter';
  for(const [lw,col,amp] of [[60,'rgba(255,255,255,.07)',0],[30,'rgba(200,220,255,.16)',6],[12,'rgba(255,240,210,.55)',14]]){bg.strokeStyle=col;bg.lineWidth=lw;path(amp,1);bg.stroke()}
  bg.strokeStyle=`rgba(${PB.hot},.95)`;bg.lineWidth=3;path(70,5);bg.stroke();bg.strokeStyle=`rgba(${PA.hot},.95)`;path(70,9);bg.stroke();
  bg.globalCompositeOperation='source-over';bg.strokeStyle='#fff';bg.lineWidth=6;path(12,1);bg.stroke()}
function sparks(d,t,seed,amt=1){if(t<0||t>.75)return;const n=90;for(let i=0;i<n;i++){const x=rnd(i+seed)*W,vy=(rnd(i*3+seed)-.5)*1700,vx=(rnd(i*7+seed)-.5)*700,k=1-t/.75;const px=x+vx*t,py=yAt(d,x)+vy*t+900*t*t;const s=(10+rnd(i+9)*22)*k*amt;fx.globalCompositeOperation='lighter';const a1=s*1.6,b1=s*.5;fx.drawImage(i%2?spA:spB,px-a1,py-a1,a1*2,a1*2);fx.drawImage(spW,px-b1,py-b1,b1*2,b1*2);fx.globalCompositeOperation='source-over'}}
// ---------- chữ
const tx=$('#tx');const el=(cls,html,st)=>`<div class="k ${cls}" style="${st}">${html}</div>`;
const fmt=(n,d)=>{const [i,f]=n.toFixed(d).split('.');return i.replace(/\B(?=(\d{3})+$)/g,'.')+(f?','+f:'')};
const mc=document.createElement('canvas').getContext('2d');
const tw=(s,px,font='400 PXpx Anton')=>{mc.font=font.replace('PX',px);return mc.measureText(s).width};
const fit=(txt,px,room)=>Math.floor(Math.min(px,px*room/(tw(plain(txt).toUpperCase(),px)+1)));
function claimHTML(s,t,x,y,ink,hi){const isAA=s.side=='A';const all=s.claim.join(' ').split(' ').length,span=s.d*.42;let n=0;
  const px=Math.min(...s.claim.map(l=>fit(l,118,930)));
  return `<div class="k claim" style="left:${x}px;top:${y}px;font-size:${px}px;color:${ink}">`+s.claim.map((l,li)=>`<span class="ln">`+l.split(' ').map(w=>{const u=(t-.28-n/all*span)/.2;n++;const k=back(u);return `<span class="wd" style="text-shadow:${li==1?`0 0 2px #000,0 0 40px ${isAA?PA.shade:PB.shade}`:'0 0 24px rgba(255,255,255,.35)'},0 4px 10px rgba(0,0,0,.7);opacity:${cl(u*3)};transform:translateY(${(1-k)*46}px) scale(${lerp(1.5,1,cl(k,0,1.2))});${li==1?`color:${hi}`:''}">${w}</span>`}).join('')+`</span>`).join('')+`</div>`}
const BVP='800 PXpx "Be Vietnam Pro"',plain=t=>t.replace(/&amp;/g,'&').replace(/&lt;/g,'<');
function barsHTML(s,t,d){let h='';const n=s.bars.length,RH=74;
  s.bars.forEach((b,i)=>{for(const w of ['a','b']){const isA=w=='a',y=isA?d-52-RH*(n-i):d+48+RH*i,col=isA?A:B,c2=isA?PA.deep:PB.deep,T0=.55+i*.16,o=out((t-T0)/.3);if(t<T0)continue;
    const x0=290,FW=560;let body='';
    {const full=b[w]/b.m*560,room=1030-290-full-20,need=tw(fmt(b[w],b.dec||0),58)+8+tw(plain(b.u),28,BVP),z=Math.min(1,room/need),val=b[w],win=b.a!=b.b&&((b.a>b.b)!==Boolean(b.low_wins))==isA,k=out((t-T0-.08)/1.1),len=val/b.m*FW*1.0*k,pul=.75+.25*Math.sin(t*7);
      const fill=b.seg?`repeating-linear-gradient(90deg,transparent 0 ${FW/b.m-6}px,#050505 ${FW/b.m-6}px ${FW/b.m}px),linear-gradient(90deg,${c2},${col})`:`linear-gradient(90deg,${c2},${col})`;
      const sx=((t*1.1+i*.3)%1.6-.3)*100;
      body=`<div style="position:absolute;left:0;top:0;width:${FW}px;height:50px;background:rgba(255,255,255,.10);border:2px solid rgba(255,255,255,.22)"></div>
      <div style="position:absolute;left:0;top:0;width:${len}px;height:50px;background:${fill};box-shadow:0 0 ${win?34*pul:12}px ${col};overflow:hidden"><div style="position:absolute;left:0;right:0;top:0;height:18px;background:linear-gradient(rgba(255,255,255,.55),rgba(255,255,255,.05))"></div><div style="position:absolute;top:0;bottom:0;left:${sx}%;width:70px;background:linear-gradient(90deg,transparent,rgba(255,255,255,.85),transparent)"></div></div>
      <div style="position:absolute;left:${len-5}px;top:-7px;width:8px;height:64px;background:#fff;box-shadow:0 0 22px 6px ${col}"></div>
      <div class="k" style="left:${len+20}px;top:-10px;font:400 ${58*z}px/70px Anton;color:#fff;text-shadow:0 0 18px ${col},0 2px 8px #000">${fmt(val*k,b.dec||0)}<span style="font:800 ${28*z}px 'Be Vietnam Pro';margin-left:8px">${b.u}</span></div>`}
    h+=`<div class="k" style="left:0;top:${y}px;opacity:${o};transform:translateX(${(1-o)*(isA?-200:200)}px)"><div class="k" style="left:70px;top:6px;font:800 ${Math.min(b.l.length>9?29:32,32*208/tw(plain(b.l),32,BVP))}px/38px 'Be Vietnam Pro';color:#fff;text-shadow:0 2px 6px #000">${b.l}</div><div style="position:absolute;left:${x0}px;top:0">${body}</div></div>`}});return h}
function badgeHTML(s,t,x,y,col,c2){const u=(t-1.15)/.26;if(u<0)return'';const k=back(u),px=fit(s.badge[1],104,300);
  return `<div class="k" style="left:${x}px;top:${y}px;text-align:center;transform:translate(-50%,-50%) scale(${lerp(2,1,k)}) rotate(-5deg);opacity:${cl(u*4)};color:#fff"><div style="font:800 34px/1.1 'Be Vietnam Pro';text-shadow:0 2px 8px #000">${s.badge[0]}</div><div style="font:400 ${px}px/1.25 Anton;color:${col};text-shadow:0 0 14px ${c2},0 0 46px ${c2},0 3px 0 #000">${s.badge[1]}</div></div>`}
// ---------- bố cục theo phe đang nói
const LY={A:{d:1190,A:[335,826,480],B:[540,1486,320]},B:{d:690,A:[540,352,340],B:[345,1428,500]},N:{d:960,A:[540,560,600],B:[540,1290,600]}};
const mix=(a,b,k)=>a.map((v,i)=>lerp(v,b[i],k));
window.render=t=>{
  t=cl(t,0,DUR-1e-4);let i=D.scenes.findIndex(s=>t<s.t0+s.d);const s=D.scenes[i],u=t-s.t0,pr=D.scenes[i-1];fx.clearRect(0,0,W,H);let html='',shake=0;
  const fan=t*7;let d,pa,pb;
  if(s.id=='hook'){d=960;const k=cl((u+.14)/.44),e=k*k*k,h=u-.30,imp=h>0?Math.exp(-6*h):0;shake=h>0?Math.exp(-7*h)*34*Math.sin(h*75):0;
    pa=[540,lerp(130,610,e)-imp*0+(h>0?-70*Math.sin(Math.min(h*5,Math.PI))*imp:0),700];pb=[540,lerp(1830,1330,e)+(h>0?70*Math.sin(Math.min(h*5,Math.PI))*imp:0),700];
    territory(d,pa,pb,t);sparks(d,h,7,1.5);sparks(d,u-1.55,99,1.4);
    const sp=out(u/1.3);put(cA,...pa,-Math.PI*2*(1-sp)+Math.sin(t*1.3)*.3,.10,-.05,fan);put(cB,...pb,Math.PI*2*(1-sp)+Math.sin(t*1.3+2)*.3,.10,.05,fan);
    const tg=(txt,y,bgc,c,t0)=>{const q=back((u-t0)/.25);return u<t0?'':`<div class="k claim" style="left:540px;top:${y}px;font-size:${fit(txt,112,900)}px;line-height:1.1;background:${bgc};color:${c};padding:8px 38px 20px;transform:translateX(-50%) scale(${q})">${txt}</div>`};
    html+=tg(TA.name,240,A+';box-shadow:0 0 70px '+PA.glow,PA.ink,-1)+tg(TB.name,1530,B+';box-shadow:0 0 70px '+PB.glow,PB.ink,-1);
    if(u>1.45){const v=(u-1.45)/.22;html+=`<div class="k claim" style="left:540px;top:960px;text-align:center;background:rgba(4,4,8,.95);border:6px solid #fff;box-shadow:0 0 70px rgba(255,255,255,.7);color:#fff;padding:8px 44px 26px;font-size:${fit(s.lines[0],104,820)}px;line-height:1.24;transform:translate(-50%,-50%) rotate(-4deg) scale(${lerp(1.9,1,back(v))});opacity:${cl(v*4)}">${s.lines[0]}<br><span style="color:#FFD84A;font-size:${fit(s.lines[1],132,820)}px">${s.lines[1]}</span></div>`;const q=u-1.6;if(q>0)shake+=Math.exp(-10*q)*20*Math.sin(q*80)}
  }else{
    const L1=LY[s.side],L0=pr.id=='hook'?{d:960,A:[540,610,700],B:[540,1330,700]}:LY[pr.side],k=spring(u*1.25),ks=cl(k,-.2,1.25);
    d=lerp(L0.d,L1.d,k);pa=mix(L0.A,L1.A,ks);pb=mix(L0.B,L1.B,ks);
    const h=u-.13;shake=h>0?Math.exp(-8*h)*22*Math.sin(h*75):0;
    territory(d,pa,pb,t);sparks(d,u-.1,i*50);
    const sp=u<1.1?out(u/1.1):1,act=s.side;
    const idle=(ph)=>Math.sin(t*1.25+ph)*.34;
    const jab=(who)=>act==who?1:0;
    let ra=idle(0)+(act=='A'?-Math.PI*2*(1-sp):0),rb=idle(2.2)+(act=='B'?Math.PI*2*(1-sp):0);
    const kn=(who)=>act!=who&&act!='N'?Math.exp(-5*cl(u-.12,0,9))*(u>.12?1:0)*.35:0;
    if(s.id=='end'){const c=u%1.15,hit=Math.exp(-7*c);pa=[540+Math.sin(u*2)*14,pa[1]+hit*52,600];pb=[540-Math.sin(u*2)*14,pb[1]-hit*52,600];shake+=hit*7*Math.sin(c*80);}
    put(cA,...pa,ra,.10+kn('A'),-.05-kn('A')*.6,fan);put(cB,...pb,rb,.10+kn('B'),.05+kn('B')*.6,fan);
    if(s.id=='end'){
      const v=(u-.3)/.25,kk=back(v);
      const tg=(txt,x,y,bgc,c,t0)=>{const q=back((u-t0)/.25);return u<t0?'':`<div class="k claim" style="left:${x}px;top:${y}px;font-size:${fit(txt,92,900)}px;line-height:1.1;background:${bgc};color:${c};padding:8px 34px 18px;transform:translateX(-50%) scale(${q})">${txt}</div>`};
      html+=tg(TA.camp,540,262,A+';box-shadow:0 0 60px '+PA.glow,PA.ink,.15)+tg(TB.camp,540,1452,B+';box-shadow:0 0 60px '+PB.glow,PB.ink,.3);
      if(u>.7){const q=back((u-.7)/.28);html+=`<div class="k claim" style="left:540px;top:930px;text-align:center;background:rgba(4,4,10,.94);border:5px solid #fff;box-shadow:0 0 50px rgba(255,255,255,.55);color:#fff;padding:14px 46px 26px;font-size:${Math.min(fit(s.lines[0],98,820),fit(s.lines[1],98,820))}px;line-height:1.24;transform:translate(-50%,-50%) rotate(-4deg) scale(${lerp(1.7,1,q)});opacity:${cl((u-.7)*12)}">${s.lines[0]}<br><span style="color:#FFD84A">${s.lines[1]}</span></div>`}
    }else{
      const isA=act=='A',y0=isA?258:884,ink='#fff',hi=isA?PA.hi:PB.hi,x0=isA?70:70;
      const q=out(u/.35);
      html+=el('tag',isA?TA.tag:TB.tag,`left:${x0-(1-q)*700}px;top:${y0}px;background:${isA?A:B};color:${isA?PA.ink:PB.ink};box-shadow:0 0 30px ${isA?PA.glow:PB.glow}`);
      html+=claimHTML(s,u,x0,y0+82,ink,hi);
      if(s.src)html+=el('src',s.src,`left:${x0}px;top:${isA?622:1236}px;color:${ink};opacity:${out((u-.8)/.4)}`);
      html+=barsHTML(s,u,L1.d)+badgeHTML(s,u,850,isA?828:1420,hi,isA?PA.glow:PB.glow);
    }}
  R.render(S,C);tx.innerHTML=html;$('#w').style.transform=`translate(${shake}px,${shake*.7}px) scale(${1.012+Math.abs(shake)*.0022})`;
};
if(DATA.brand_logo){const l=$('#logo');l.src=DATA.brand_logo;await l.decode();l.style.display='block'}
await document.fonts.load('100px Anton','ĐỘệ Ưă AZaz09');await document.fonts.load('800 30px "Be Vietnam Pro"','Độệ Ưă AZaz09');await document.fonts.load('700 30px "Be Vietnam Pro"','Độệ Ưă AZaz09');
// ---------- kiểm bố cục: chữ ra ngoài lề an toàn, phông thiếu ký tự
window.checkLayout=async()=>{const bad=[],SAFE=[24,1056],rng=document.createRange(),cv=document.createElement('canvas').getContext('2d');
  for(const s of D.scenes){render(s.t0+s.d-.3);
    for(const e of tx.querySelectorAll('*')){const nodes=[...e.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim());if(!nodes.length)continue;
      const text=nodes.map(n=>n.textContent).join('').trim(),cs=getComputedStyle(e),shown=cs.textTransform==='uppercase'?text.toUpperCase():text;
      for(const n of nodes){rng.selectNodeContents(n);for(const r of rng.getClientRects())if(r.width&&(r.left<SAFE[0]||r.right>SAFE[1])){bad.push({scene:s.id,level:'blocking',issue:'Chữ tràn khung',text});break}}
      const fam=cs.fontFamily.split(',')[0].replace(/["']/g,'').trim(),wide=(ch,fb)=>{cv.font=`${cs.fontWeight} 40px "${fam}", ${fb}`;return cv.measureText(ch).width};
      await document.fonts.load(`${cs.fontWeight} 40px "${fam}"`,shown);
      const miss=[...new Set([...shown])].filter(ch=>ch.trim()&&Math.abs(wide(ch,'monospace')-wide(ch,'serif'))>.01);
      if(miss.length)bad.push({scene:s.id,level:'blocking',issue:'Phông thiếu ký tự '+miss.join(' '),text})}}
  render(0);return bad};
render(0);window.ready=true;
