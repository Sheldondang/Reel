// Trang dựng của khuôn "Cấu hình bẩn": window.frame(t, scale) vẽ khung tại giây t (không đồng hồ, không ngẫu nhiên) và trả JPEG.
// Món có ảnh (parts[].image) thì hiện ảnh thật; không có thì hình 3D dựng sẵn theo "kind", chữ trên thân lấy từ "marks".
import * as THREE from 'three';
import { RoundedBoxGeometry as RB } from './node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from './node_modules/three/examples/jsm/environments/RoomEnvironment.js';
import { scenesOf, bundle, payments, cues, stampAt, rowTimes, LEAD } from './config.js';

const DATA=await (await fetch('/__data.json')).json();
const W=1080,H=1920,Q=+(new URLSearchParams(location.search).get('q')||.5);
const scenes=scenesOf(DATA),TOTAL=scenes.reduce((a,s)=>a+s.d,0),pays=payments(scenes);
window.TOTAL=+TOTAL.toFixed(3);
window.SCENES=scenes.map(s=>({key:s.id,start:+s.t0.toFixed(3),dur:+s.d.toFixed(3)}));
window.CUES=cues(DATA,scenes);
window.VOICE_AT=Object.fromEntries(scenes.map(s=>[s.id,+(s.t0+LEAD).toFixed(3)]));
const by=k=>scenes.find(s=>s.kind===k),HOOK=by('hook'),SUM=by('total'),GAMES=by('games'),ASK=by('ask'),FIRST=scenes[1];
const spent=pays.reduce((a,p)=>a+p.k,0),left=DATA.budget-spent;
const money=k=>(k>=1000?Math.floor(k/1000)+'.'+String(k%1000).padStart(3,'0'):k)+'K';
await Promise.all(['100px Anton','40px Hand','800 40px BVP'].map(f=>document.fonts.load(f,'Aậ ợ Đ0ế')));
const cl=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),P=(t,a,d)=>cl((t-a)/d),L=(a,b,p)=>a+(b-a)*p,eo=p=>1-(1-p)**4,io=p=>p<.5?4*p**3:1-(-2*p+2)**3/2;
const bk=p=>p<=0?0:p>=1?1:1+2.7*(p-1)**3+1.7*(p-1)**2;
const YE='#ffc21a',RE='#ff3b30',GR='#37e07b',WH='#fff',INK='#0b0a12',KR='#d9a866';
// ---------- 3D ----------
const gl=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});gl.setSize(W*Q,H*Q,false);
gl.toneMapping=THREE.ACESFilmicToneMapping;gl.toneMappingExposure=1.15;
const sc=new THREE.Scene();
sc.environment=new THREE.PMREMGenerator(gl).fromScene(new RoomEnvironment(),.04).texture;sc.environmentIntensity=.55;
const cam=new THREE.PerspectiveCamera(40,W/H,.1,120);
const key=new THREE.DirectionalLight('#fff1d6',2.6);key.position.set(5,9,9);const rim=new THREE.DirectionalLight('#ff7a1a',3.2);rim.position.set(-8,4,-6);const rim2=new THREE.DirectionalLight('#3aa0ff',2.2);rim2.position.set(9,2,-5);sc.add(key,rim,rim2);const lamp=new THREE.PointLight('#ffb066',160,24);lamp.position.set(0,5.5,5);sc.add(lamp);
const tex=(w,h,d)=>{const c=document.createElement('canvas');c.width=w;c.height=h;d(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t};
const M=(color,metalness=.2,roughness=.55,o={})=>new THREE.MeshStandardMaterial({color,metalness,roughness,...o});
const box=(w,h,d,m,x=0,y=0,z=0,r=0)=>{const b=new THREE.Mesh(r?new RB(w,h,d,3,r):new THREE.BoxGeometry(w,h,d),m);b.position.set(x,y,z);return b};
const cyl=(r,h,m,x,y,z,s=36)=>{const c=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,s),m);c.rotation.x=Math.PI/2;c.position.set(x,y,z);return c};
const plate=(w,h,t,x,y,z,o={})=>{const p=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:t,transparent:true,metalness:.1,roughness:.5,...o}));p.position.set(x,y,z);return p};
const label=(w,h,bg,rows)=>tex(w,h,(g)=>{if(bg){g.fillStyle=bg;g.beginPath();g.roundRect(0,0,w,h,14);g.fill()}for(const[s,x,y,z,c,f='BVP',a='left']of rows){g.font=(f==='BVP'?'800 ':'')+z+'px '+f;g.fillStyle=c;g.textAlign=a;g.textBaseline='middle';if(s)g.fillText(s,x,y,a==='center'?w-40:w-x-16)}});
const gold=M('#e2b04a',.95,.3),black=M('#17181d',.3,.5),dark=M('#24262d',.5,.45),steel=M('#b9bdc6',.9,.32);
function fan(r,color='#22242b',glow){const g=new THREE.Group(),b=new THREE.Group();const bl=M(color,.3,.45,glow?{emissive:glow,emissiveIntensity:.9}:{});for(let i=0;i<9;i++){const s=new THREE.Shape();s.moveTo(0,.24*r);s.quadraticCurveTo(.5*r,.55*r,.26*r,.93*r);s.lineTo(-.12*r,.93*r);s.quadraticCurveTo(.12*r,.55*r,-.12*r,.24*r);const m=new THREE.Mesh(new THREE.ExtrudeGeometry(s,{depth:.05*r,bevelEnabled:false}),bl);m.rotation.z=i/9*Math.PI*2;b.add(m)}
 g.add(b,cyl(.27*r,.16*r,M('#33363f',.6,.35),0,0,.06*r));const ring=new THREE.Mesh(new THREE.TorusGeometry(r,.055*r,10,48),glow?M(glow,.1,.4,{emissive:glow,emissiveIntensity:1.6}):black);g.add(ring);g.userData.spin=b;return g}
const spins=[];const addFan=(g,r,x,y,z,c,gw)=>{const f=fan(r,c,gw);f.position.set(x,y,z);g.add(f);spins.push(f.userData.spin)};
function cpu(k){const g=new THREE.Group();g.add(box(4.6,4.6,.16,M('#1d6b43',.15,.5),0,0,0,.05),box(3.9,3.9,.22,steel,0,0,.16,.1));
 g.add(box(3.3,4.1,.3,steel,0,0,.18,.12));const t=label(800,800,null,[[k[0],110,300,98,'#33363d'],[k[1],110,190,74,'#4a4d55'],[k[2],110,410,74,'#4a4d55']]);g.add(plate(3.3,3.3,t,0,0,.345));
 for(let i=0;i<6;i++)g.add(box(.18,.1,.06,gold,-2.05,-1.4+i*.3,.1),box(.18,.1,.06,gold,2.05,1.4-i*.3,.1));return g}
function ram(k){const g=new THREE.Group(),pcb=M('#0f7d43',.2,.45);g.add(box(8,1.9,.12,pcb,0,0,0,.04));for(let i=0;i<8;i++){const x=-3.35+i*.96+(i>3?0:0);g.add(box(.72,.95,.12,black,x,.22,.1,.03))}
 for(let i=0;i<48;i++){if(i===26)continue;g.add(box(.1,.26,.13,gold,-3.8+i*.162,-.82,0))}g.add(plate(2.5,.86,label(580,200,'#f4f4ee',[[k[0],30,68,78,'#15161b'],[k[1],30,148,50,'#c2261d']]),.05,.24,.17));return g}
function main(k){const g=new THREE.Group();g.add(box(6.8,6.8,.14,M('#3a2a1e',.2,.5),0,0,0,.06));const tr=tex(900,900,(c)=>{c.strokeStyle='rgba(226,176,90,.5)';c.lineWidth=2;for(let i=0;i<90;i++){const x=(i*137)%900,y=(i*211)%900;c.beginPath();c.moveTo(x,y);c.lineTo(x+60+(i*31)%160,y);c.lineTo(x+110+(i*31)%160,y+50);c.stroke()}c.font='800 40px BVP';c.fillStyle='#e8d9bf';c.fillText(k[0]||'',70,560,480)});g.add(plate(6.8,6.8,tr,0,0,.075));
 g.add(box(1.9,1.9,.2,steel,-.6,1.4,.15,.05),box(1.5,1.5,.26,M('#2a2b30',.2,.7),-.6,1.4,.15));for(const x of[1.6,2.05])g.add(box(.26,3.9,.34,M(x<2?'#2b5fd9':'#1b1c22',.1,.5),x,1.1,.2,.03));
 g.add(box(4.6,.3,.42,M('#2b5fd9',.1,.5),-.7,-1.1,.24,.04),box(1.5,.26,.36,black,-2.2,-1.8,.22),box(4,.26,.36,M('#e9e6da',.1,.6),-1,-2.5,.22));
 g.add(box(1.3,1.3,.5,M('#8e939e',.9,.35),1.9,-1.9,.3,.06));for(let i=0;i<5;i++)g.add(box(1.3,.06,.22,steel,1.9,-2.4+i*.25,.6));
 for(let i=0;i<4;i++)g.add(box(.85,.62,.95,steel,-3.05,2.7-i*.85,.5,.03));for(let i=0;i<9;i++)g.add(cyl(.15,.45,M(i%2?'#5a3fc0':'#20242e',.5,.4),-1.95+(i%3)*.38+(i>5?2.4:0),(i<6?2.95:.05)-(i%2)*.36,.3,20));
 g.add(box(.36,1.9,.42,M('#e9e6da',.1,.6),3,.7,.26,.03));return g}
function gpu(k){const g=new THREE.Group();g.add(box(8.2,3.5,.14,M('#11301f',.2,.5),0,0,-.45),box(8.2,3.3,1.05,M('#1b1c21',.45,.38),0,.05,.05,.16));
 g.add(box(8.24,.16,1.07,M('#8fd400',.1,.4,{emissive:'#6da300',emissiveIntensity:.5}),0,-1.2,.05));addFan(g,1.42,1.9,.1,.6);
 for(let i=0;i<9;i++)g.add(box(.09,2.5,.06,M('#33363f',.7,.3),-3.6+i*.36,.12,.6));g.add(plate(3.6,1.35,label(800,300,null,[[k[0],20,110,190,'#ffffff','Anton'],[k[1],26,250,70,'#a6ec2b']]),-1.95,.35,.66));
 g.add(box(.12,4.3,1.7,steel,-4.2,-.2,0,.02));for(const y of[.9,-.5])g.add(box(.1,1,.55,M('#e9e6da',.1,.6),-4.28,y,.1));for(let i=0;i<24;i++)g.add(box(.12,.42,.15,gold,-2.6+i*.165,-1.95,-.45));g.add(box(.7,.35,.5,black,3.6,1.85,0));return g}
function psu(k){const g=new THREE.Group();g.add(box(5.4,5.2,3.2,M('#1c1d22',.6,.42),0,0,0,.1));addFan(g,2,0,.25,1.63,'#2c2f38');for(let r=.5;r<2.1;r+=.38){const t=new THREE.Mesh(new THREE.TorusGeometry(r,.03,6,44),steel);t.position.set(0,.25,1.72);g.add(t)}
 g.add(plate(4.6,.72,label(900,140,YE,[[k[0],450,76,104,INK,'Anton','center']]),0,-2.2,1.62));for(let i=0;i<6;i++){const c=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(2.6,-.6+i*.24,-.4),new THREE.Vector3(3.8,-.9+i*.2,.2),new THREE.Vector3(4,-2.6+i*.1,.5+i*.08)]),16,.09,8),M(['#111','#d8a900','#c22','#111','#e07b00','#333'][i],.1,.6));g.add(c)}return g}
function hdd(k){const g=new THREE.Group();g.add(box(4.3,6,1,M('#8b9099',.85,.38),0,0,0,.12),box(4,5.7,.1,M('#c5c9d1',.95,.24),0,0,.52,.05));const d=new THREE.Mesh(new THREE.TorusGeometry(1.7,.035,8,60),M('#9da2ab',.9,.3));d.position.set(0,.85,.58);g.add(d,cyl(.34,.1,steel,0,.85,.6));
 g.add(plate(3.5,2,label(900,520,'#f5f4ee',[[k[0],40,110,140,'#15161b','Anton'],[k[1],44,240,64,'#444'],[k[2],44,335,58,'#c2261d'],['▌▌▎▌▎▎▌▌▎▌▎▌▌▎▎▌',44,440,66,'#111']]),0,-1.65,.585));for(const[x,y]of[[-1.8,2.6],[1.8,2.6],[-1.8,-2.75],[1.8,-2.75]])g.add(cyl(.12,.08,dark,x,y,.58,8));return g}
function pc(k){const g=new THREE.Group(),pn=M('#1a1b21',.5,.4);g.add(box(5.6,.16,5.4,pn,0,3.6,0),box(5.6,.16,5.4,pn,0,-3.6,0),box(5.6,7.2,.14,pn,0,0,-2.65),box(.14,7.2,5.4,pn,-2.75,0,0));
 for(const[x,z]of[[2.72,2.6],[-2.72,2.6],[2.72,-2.6]])g.add(box(.16,7.2,.16,dark,x,0,z));[2.3,0,-2.3].forEach((y,i)=>{const f=fan(1.02,'#1c1e26',['#ff3b30','#ffc21a','#ff7a1a'][i]);f.position.set(2.66,y,0);f.rotation.y=Math.PI/2;g.add(f);spins.push(f.userData.spin)});
 const m=main(k.main);m.scale.setScalar(.66);m.position.set(-.45,.7,-2.4);g.add(m);if(k.gpu){const v=gpu(k.gpu);v.scale.setScalar(.5);v.position.set(-.3,-.35,-1.2);v.rotation.x=-.5;g.add(v)}const p=psu(k.psu);p.scale.setScalar(.42);p.position.set(-1.3,-2.4,-.6);g.add(p);addFan(g,.8,-.8,1.6,-1.2,'#1c1e26','#ffc21a');
 const li=new THREE.PointLight('#ffb03a',22,12);li.position.set(.6,1,.8);g.add(li);const gs=box(5.4,7.1,.05,new THREE.MeshPhysicalMaterial({color:'#9fb6c8',transparent:true,opacity:.1,roughness:.05,metalness:0}),0,0,2.66);g.add(gs);return g}

function ssd(k){const g=new THREE.Group();g.add(box(5.6,3.9,.4,M('#23262e',.7,.35),0,0,0,.1),plate(4.8,2.6,label(960,520,'#f5f4ee',[[k[0],40,150,150,'#15161b','Anton'],[k[1],44,300,70,'#444'],[k[2],44,410,60,'#c2261d']]),0,0,.22));return g}
function cooler(k){const g=new THREE.Group();for(let i=0;i<14;i++)g.add(box(4.6,.06,2.4,steel,0,-2.4+i*.36,-1));for(const x of[-1.4,0,1.4])g.add(box(.26,5.4,.26,M('#c0713a',.9,.3),x,0,-1));g.add(box(4.9,4.9,.7,black,0,0,.5,.12));addFan(g,2.1,0,0,.9,'#1c1e26','#ff7a1a');return g}
const MODELS={main,cpu,ram,gpu,psu,hdd,ssd,cooler,case:()=>pc(BODY)},SIZE={main:6.8,cpu:4.6,ram:8,gpu:8.6,psu:6.6,hdd:6,ssd:5.6,cooler:5.4,case:8,photo:7};
const marks=p=>p.marks&&p.marks.length?p.marks:[p.name],of=k=>{const p=DATA.parts.find(q=>q.kind===k);return p&&marks(p)};
const BODY={main:of('main')||[''],gpu:of('gpu'),psu:of('psu')||['']};
// ảnh thật: tấm ảnh nền trong 7×5, viền sáng theo dáng món; api canh giữa mọi ảnh trong khung 1400×1000
const loader=new THREE.TextureLoader();
async function photo(url){const g=new THREE.Group(),t=await loader.loadAsync(url);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;const a=t.image.width/t.image.height,h=Math.min(5.6,7.6/a),w=h*a;
 const glow=tex(700,Math.round(700/a),(c,cw,ch)=>{const m=.1;c.filter='blur(16px) brightness(0) invert(1)';c.drawImage(t.image,cw*m,ch*m,cw*(1-2*m),ch*(1-2*m))});
 const b=new THREE.Mesh(new THREE.PlaneGeometry(w/.8,h/.8),new THREE.MeshBasicMaterial({map:glow,transparent:true,depthWrite:false,opacity:.55,color:'#ffffff',toneMapped:false,fog:false}));b.position.z=-.06;b.renderOrder=1;
 const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,toneMapped:false,fog:false,side:THREE.DoubleSide}));m.renderOrder=2;g.add(b,m);g.userData.photo=true;g.userData.h=h;return g}
const O=[];
for(const p of DATA.parts){const g=p.image?await photo(p.image):MODELS[p.kind](marks(p));g.userData.size=p.image?SIZE.photo:SIZE[p.kind];O.push(g)}
// máy hoàn chỉnh ở mở đầu và cuối: ảnh vỏ case của tập, không có thì thùng máy 3D
const caseAt=DATA.parts.findIndex(p=>p.kind==='case'&&p.image),PC=caseAt>=0?await photo(DATA.parts[caseAt].image):pc(BODY);
const BIG=PC.userData.photo?1.5:1;
for(const g of[...O,PC]){const ms=new Set(),own=new Map();g.traverse(o=>{if(o.isMesh){if(!own.has(o.material))own.set(o.material,o.material.clone());o.material=own.get(o.material);ms.add(o.material)}/* vật liệu riêng: tô đen một món không lây sang món khác */if(o.isLight)g.userData.li=o});g.userData.ms=[...ms].map(m=>[m,m.color.clone(),m.envMapIntensity,m.emissiveIntensity]);sc.add(g)}
function shade(g,k){for(const[m,c,,e]of g.userData.ms){m.color.copy(c).multiplyScalar(L(g.userData.photo&&m.opacity===1?.015:.02,1,k));if(g.userData.photo)continue;m.envMapIntensity=k;m.emissiveIntensity=e*k;if(m.map&&m.transparent)m.opacity=k}}
// ---------- nền ô kẻ chạy: lưới trôi chéo không ngừng, vầng sáng đổi màu theo cảnh, vài ô sáng lên rồi tắt ----------
const TINT=['#6d3bff','#ff3b6b','#0a84ff','#ff7a1a','#12b886'],CELL=108,rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const tintOf=s=>rgb(s.kind==='guess'?'#ff3b30':s.kind==='hook'||s.kind==='ask'?TINT[0]:s.kind==='games'?TINT[2]:TINT[(scenes.indexOf(s)+1)%TINT.length]);
const rnd=(a,b,c)=>{const v=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453;return v-Math.floor(v)};
function ground(t,s){const i=scenes.indexOf(s),p=P(t,s.t0,.3),from=tintOf(scenes[Math.max(0,i-1)]),to=tintOf(s),c=from.map((v,k)=>Math.round(L(v,to[k],p))),C=a=>`rgba(${c},${a})`;
 x.fillStyle='#0c0a1c';x.fillRect(0,0,W,H);
 let g=x.createRadialGradient(540,900,60,540,900,1150);g.addColorStop(0,C(.78));g.addColorStop(.5,C(.34));g.addColorStop(1,C(.06));x.fillStyle=g;x.fillRect(0,0,W,H);
 const run=t*96,dx=run%CELL,dy=(run*.62)%CELL,cx=Math.floor(run/CELL),cy=Math.floor(run*.62/CELL);
 for(let a=-1;a<11;a++)for(let b=-1;b<19;b++){const u=a+cx,v=b+cy,r=rnd(u,v,1);if(r<.86)continue;const beat=Math.max(0,Math.sin(t*2.2+r*60));x.fillStyle=`rgba(255,255,255,${(.13*beat).toFixed(3)})`;x.fillRect(a*CELL-dx+CELL+3,b*CELL-dy+CELL+3,CELL-6,CELL-6)}
 for(const[w,al]of[[9,.07],[2.5,.34]]){x.strokeStyle=`rgba(255,255,255,${al})`;x.lineWidth=w;x.beginPath();for(let X=-dx;X<W+CELL;X+=CELL){x.moveTo(X,0);x.lineTo(X,H)}for(let Y=-dy;Y<H+CELL;Y+=CELL){x.moveTo(0,Y);x.lineTo(W,Y)}x.stroke()}
 g=x.createRadialGradient(540,900,420,540,960,1240);g.addColorStop(0,'rgba(8,6,20,0)');g.addColorStop(1,'rgba(8,6,20,.82)');x.fillStyle=g;x.fillRect(0,0,W,H)}
/** Món đứng một mình trong [a, b): bay vào trước mốc một chút để không có khung trống, bay ra ở cuối. */
function solo(i,t,a,b,k=1){const g=O[i],d=i%2?-1:1;a-=.38;if(t<a||t>=b)return;g.visible=true;const u=t-a,p=eo(P(u,0,.55)),q=io(P(t,b-.28,.28)),ph=g.userData.photo,s=6.9/g.userData.size*(ph?1.08:DATA.parts[i].kind==='cpu'?.82:.96);
 g.position.set(L(13*d,0,p)-15*d*q,1.45+Math.sin(t*2)*.08,0);const sway=(ph?.2:.42)*d;g.rotation.set(ph?0:-.12,-sway*Math.cos(u*.8)+(1-p)*(ph?1.1:2.4)*d,(ph?.03:.05)*d+(1-p)*.3);g.scale.setScalar(s*(ph?1+.035*Math.min(1,u/4):1));shade(g,k)}
/** Nhiều món cùng lúc trong lưới; `late` là món vừa đứng một mình, hiện sau cùng. */
function grid(list,t,a,b,late,top,w){const n=list.length,c=n<=4?Math.min(n,2):3,rows=Math.ceil(n/c),cw=w/c,rh=n<=4?3:rows===2?2.65:1.95;
 list.forEach((i,j)=>{const own=i===late,from=own?a:a-.3+Math.min(j,5)*.05;if(t<from||t>=b)return;const g=O[i],p=bk(P(t,from,.32)),q=io(P(t,b-.3,.3)),row=Math.floor(j/c),inRow=Math.min(c,n-row*c),X=(j%c-(inRow-1)/2)*cw;
 g.visible=true;const z=(g.userData.photo?0:-.6)+j*.02;g.position.set(L(X,0,q),L(top-row*rh+Math.sin(t*2+j)*.07,.6,q),z);const f=g.userData.photo?.14:.32;g.rotation.set(-.06,f*Math.sin(t*.9+j),0);g.scale.setScalar(Math.max(.01,Math.min(cw*.93/g.userData.size,rh*.9/(g.userData.photo?5:6))*p*(1-q)));shade(g,1)})}
function d3(t){for(const g of[...O,PC])g.visible=false;let shk=0;for(const c of window.CUES)if((c.name==='fall'||c.name==='snap')&&t>=c.t&&t<c.t+.35)shk=Math.max(shk,(c.name==='fall'?.34:.14)*(1-(t-c.t)/.35));
 const cz=20-Math.sin(t*.35)*.6;cam.position.set(Math.sin(t*.5)*.9+Math.sin(t*97)*shk,2.6+Math.cos(t*83)*shk,cz);cam.lookAt(Math.sin(t*91)*shk*.4,1.7,0);spins.forEach((s,i)=>s.rotation.z=-t*(9+i%3));
 const ph=PC.userData.photo;
 if(t<FIRST.t0){const p=eo(P(t,-.3,.5)),q=io(P(t,FIRST.t0-.3,.3));PC.visible=true;PC.position.set(-16*q,L(5,ph?-.1:-.35,p),0);PC.rotation.set(ph?0:.05,ph?-.16+t*.09:-.62+t*.17,0);PC.scale.setScalar((ph?1.34:1.02)*L(1.5,1,p)*(1+t*.012));shade(PC,1)}
 for(const s of scenes){const next=s.t0+s.d;if(s.kind==='guess')solo(s.n,t,s.t0,next+.01,0);
  if(s.kind==='part'){if(s.part.guess){if(t>=s.t0&&t<next)solo(s.n,t,scenes.find(g=>g.id==='g'+(s.n+1)).t0,next,P(t,s.t0,.18))}else solo(s.n,t,s.t0,next)}
  if(s.kind==='combo')grid(bundle(DATA,s.n),t,s.t0,next,s.n,2.75,7.6)}
 if(t>=SUM.t0-.35&&t<GAMES.t0)grid(DATA.parts.map((_,i)=>i),t,SUM.t0,GAMES.t0-.35,DATA.parts.length-1,DATA.parts.length>6?3.1:3.05,7.8);
 if(t>=GAMES.t0-.45){const p=bk(P(t,GAMES.t0-.45,.4)),a=P(t,ASK.t0,.4);PC.visible=true;PC.position.set(0,L(-1,-.45,a),L(-1.5,-1,a));PC.rotation.set(ph?0:.05,(ph?0:-.5)+Math.sin((t-GAMES.t0)*.6)*(ph?.16:.35),0);PC.scale.setScalar(Math.max(.01,L(.8,.86,a)*(ph?1.3:1)*p));shade(PC,1)}
 gl.render(sc,cam)}
// ---------- chữ ----------
const cv=document.createElement('canvas');document.body.append(cv);const x=cv.getContext('2d');
let LOG=null; // checkLayout ghi lại mọi chữ đã vẽ: khung bao trên 1080×1920 và độ thu nhỏ
function log(s,w,m,z,o){if(!LOG||o.free||o.sc>1.06)return;const h=z*.62,l=o.al==='left'?0:o.al==='right'?-Math.min(w,m)*(w>m?w/m:1):-w/2,q=x.getTransform();const at=(a,b)=>new DOMPoint(a,b).matrixTransform(q);const c=[at(l,-h),at(l+w,-h),at(l,h),at(l+w,h)],K=cv.width/W;LOG.push({text:s,shrink:Math.min(1,m/w),x0:Math.min(...c.map(p=>p.x))/K,x1:Math.max(...c.map(p=>p.x))/K,y0:Math.min(...c.map(p=>p.y))/K,y1:Math.max(...c.map(p=>p.y))/K})}
function tx(s,X,Y,z,c,o={}){if(o.sc!=null&&o.sc<=0)return;x.save();x.translate(X,Y);x.rotate(o.r||0);x.scale(o.sc??1,o.sc??1);x.globalAlpha*=o.a??1;x.font=(o.f==='BVP'?'800 ':'')+z+'px '+(o.f||'Anton');const w=x.measureText(s).width,m=o.max||960;if(w>m){x.scale(m/w,m/w)}x.textAlign=o.al||'center';x.textBaseline='middle';x.lineJoin='round';log(s,w,m,z,o);
 if(o.dp){x.fillStyle=x.strokeStyle=o.dp;x.lineWidth=z*.2;x.strokeText(s,z*.05,z*.07);x.fillText(s,z*.05,z*.07)}if(o.st!==0){x.strokeStyle=o.sk||INK;x.lineWidth=o.st||z*.16;x.strokeText(s,0,0)}x.fillStyle=c;x.fillText(s,0,0);x.restore()}
const slam=(t,a)=>{const p=P(t,a,.16);return p<=0?0:L(2.3,1,p*p*(3-2*p))};
function tag(t,a,s,X,Y){if(t<a)return;const u=t-a,p=bk(P(u,0,.3)),r=Math.sin(u*5)*.16*Math.exp(-u*1.3)-.06;x.save();x.translate(X,Y-150);x.rotate(r);x.scale(p,p);x.strokeStyle='#efe3cc';x.lineWidth=5;x.beginPath();x.moveTo(0,-90);x.lineTo(0,30);x.stroke();x.fillStyle='rgba(0,0,0,.45)';x.beginPath();x.roundRect(-188,26,390,226,22);x.fill();x.fillStyle=KR;x.beginPath();x.moveTo(-130,12);x.lineTo(130,12);x.lineTo(195,70);x.lineTo(195,238);x.lineTo(-195,238);x.lineTo(-195,70);x.closePath();x.fill();x.strokeStyle='#8a5f2c';x.lineWidth=4;x.setLineDash([12,9]);x.stroke();x.setLineDash([]);x.fillStyle=INK;x.beginPath();x.arc(0,42,13,0,7);x.fill();tx(s,0,150,176,'#a3140d',{f:'Hand',st:0,max:350});x.restore()}

function sub(t,chunks,end){let i=chunks.length-1;while(i>0&&t<chunks[i].t)i--;const c=chunks[i];if(!c||t>=end)return;const p=bk(.55+.45*P(t,c.t,.14)),bits=c.text.split('*');let z=66;x.font='800 '+z+'px BVP';let ws=bits.map(q=>x.measureText(q).width),f=ws.reduce((m,n)=>m+n,0);const k=Math.min(1,930/f);if(LOG&&k<.62)LOG.push({text:c.text,shrink:k*.5,x0:75,x1:1005,y0:1400,y1:1510});ws=ws.map(w=>w*k);z*=k;f*=k;let X=540-f/2;bits.forEach((q,j)=>{if(q)tx(q,X,1470+(1-p)*18,z,j%2?YE:WH,{f:'BVP',al:'left',st:15,max:2e3});X+=ws[j]})}
function head(t,a,l1,l2,c=WH){tx(l1,540,412,138,c,{sc:slam(t,a+.05),dp:RE,r:-.02,max:900});if(l2)tx(l2,540,532,58,YE,{f:'BVP',a:P(t,a+.25,.15),st:14,max:940})}
function wallet(t){let v=DATA.budget,hit=0;for(const p of pays){v-=p.k*eo(P(t,p.t,.45));if(t>=p.t&&t<p.t+.45)hit=1-(t-p.t)/.45}x.save();x.translate(540,252);x.scale(1+hit*.1,1+hit*.1);x.fillStyle='rgba(11,10,18,.82)';x.beginPath();x.roundRect(-300,-42,600,84,42);x.fill();x.lineWidth=5;x.strokeStyle=hit>.05?RE:YE;x.stroke();tx('VÍ CÒN',-262,3,40,'#d8d2c6',{al:'left',f:'BVP',st:0});tx(money(Math.round(v)),262,2,64,hit>.05?RE:YE,{al:'right',st:0});x.restore()}
function row(t,a,ok,s,n,Y){const p=eo(P(t,a,.3));if(!p)return;x.save();x.translate(-700*(1-p),0);x.fillStyle='rgba(11,10,18,.86)';x.beginPath();x.roundRect(80,Y-62,920,124,26);x.fill();x.fillStyle=ok?GR:RE;x.beginPath();x.roundRect(80,Y-62,124,124,26);x.fill();x.strokeStyle=INK;x.lineWidth=16;x.lineCap=x.lineJoin='round';x.beginPath();if(ok){x.moveTo(114,Y+2);x.lineTo(136,Y+26);x.lineTo(172,Y-24)}else{x.moveTo(118,Y-24);x.lineTo(166,Y+24);x.moveTo(166,Y-24);x.lineTo(118,Y+24)}x.stroke();tx(s,236,Y-(n?14:-2),62,WH,{al:'left',st:0,max:740});if(n)tx(n,238,Y+36,38,ok?'#a9f5c5':'#ffb3ad',{al:'left',f:'BVP',st:0,max:740});x.restore()}
function button(X,s,k,z,r){x.save();x.translate(X,1290);x.rotate(r);x.scale(Math.max(.001,z),Math.max(.001,z));x.fillStyle='rgba(0,0,0,.5)';x.beginPath();x.roundRect(-218,-66,436,160,36);x.fill();x.fillStyle=k;x.beginPath();x.roundRect(-218,-80,436,160,36);x.fill();tx(s,0,4,104,WH,{st:12,max:380});x.restore()}
const stamp=(t,at,s,c,y,z=86,X=540)=>tx(s,X,y,z,INK,{sc:slam(t,at),sk:c,st:z*.46,r:-.04,max:820});
function draw(t){d3(t);const S=cv.width/W;x.setTransform(S,0,0,S,0,0);x.globalAlpha=1;
 const s=[...scenes].reverse().find(q=>t>=q.t0)||scenes[0],a=s.t0,p=s.part,end=a+s.d;ground(t,s);
 x.save();x.shadowColor='rgba(0,0,0,.6)';x.shadowBlur=46*S;x.shadowOffsetY=26*S;x.drawImage(gl.domElement,0,0,W,H);x.restore();
 let g=x.createLinearGradient(0,0,0,680);g.addColorStop(0,'rgba(8,6,20,.72)');g.addColorStop(.6,'rgba(8,6,20,.3)');g.addColorStop(1,'rgba(11,10,18,0)');x.fillStyle=g;x.fillRect(0,0,W,680);
 g=x.createLinearGradient(0,1920,0,1300);g.addColorStop(0,'rgba(8,6,20,.8)');g.addColorStop(1,'rgba(11,10,18,0)');x.fillStyle=g;x.fillRect(0,1300,W,620);
 if(s.kind==='hook'){const q=t<.2?t/.2:1;tx(p.line1,560,385,262,YE,{sc:L(1.05,1,q),dp:RE,r:-.03,max:860});tx(p.line2,540,600,136,WH,{sc:L(1.08,1,q),dp:'#c2261d',r:-.02,max:900});stamp(t,s.chunks[1]?s.chunks[1].t-.03:a+s.d*.5,p.stamp,GR,1290,140)}
 if(['guess','part','combo'].includes(s.kind))wallet(t);
 if(s.kind==='guess'){head(t,a,p.line,'');tx('?',540,900,330+Math.sin(t*9)*16,YE,{dp:RE,sc:bk(P(t,a+.3,.3))})}
 if(s.kind==='part')head(t,a,p.name,p.note,p.guess?GR:WH);
 if(s.kind==='combo')head(t,a,p.name,p.note);
 const pay=pays.find(q=>q.scene===s.id);if(pay&&t<end-.3)tag(t,pay.t,money(pay.k),800,s.kind==='combo'?1160:1120);
 if(s.kind==='total'){const n=Math.round(spent*eo(P(t,a+.2,1)));tx('TỔNG CỘNG',540,262,76,WH,{sc:slam(t,a+.02)});tx(money(n),540,420,206,YE,{dp:RE,sc:bk(P(t,a+.1,.25)),r:-.02,max:860});tx(p.note,540,560,38,'#e8d9bf',{f:'BVP',st:10,a:P(t,a+.4,.2),max:940});stamp(t,stampAt(s)-.03,`DƯ ${money(left)} ${p.stamp}`,GR,1330)}
 if(s.kind==='games'){tx(p.title,540,315,160,WH,{sc:slam(t,a+.03),dp:RE,r:-.02,max:900});rowTimes(s).forEach((at,i)=>row(t,at,p.items[i].ok,p.items[i].name,p.items[i].note,486+i*142))}
 if(s.kind==='ask'){tx(p.line1,540,330,146,WH,{sc:slam(t,a+.05),dp:RE,r:-.02,max:900});tx(p.line2,540,500,128,YE,{sc:slam(t,a+.4),dp:'#c2261d',r:-.02,max:900});[[p.yes,GR,290],[p.no,RE,790]].forEach(([q,k,X],i)=>button(X,q,k,bk(P(t,a+.9+i*.18,.3))*(1+.04*Math.sin(t*7+i*3)),i?.04:-.04));
  if(DATA.own_music)tx('Nhạc: Sneaky Snitch · Kevin MacLeod · CC BY 4.0',540,1815,26,'#b9b4aa',{f:'BVP',st:5,free:1})}
 sub(t,s.chunks,end);
 if(s.kind==='part'&&p.guess){const f=1-Math.abs(t-a-.05)/.09;if(f>0){x.globalAlpha=f*.85;x.fillStyle='#fff4d8';x.fillRect(0,0,W,H);x.globalAlpha=1}}}
window.frame=(t,scale=2,q=.92)=>{const w=540*scale,h=960*scale;if(cv.width!==w){cv.width=w;cv.height=h}draw(t);return cv.toDataURL('image/jpeg',q)};
window.checkLayout=()=>{const bad=[],seen=new Set();for(const s of scenes)for(const k of[.45,.75,.95]){LOG=[];draw(s.t0+s.d*k);for(const e of LOG){const id=s.id+e.text;if(seen.has(id))continue;
 const issue=e.x0<24||e.x1>1056||e.y1>1532||e.y0<190?['blocking','chữ ra ngoài vùng an toàn']:e.shrink<.5?['warning',`chữ dài, bị thu còn ${Math.round(e.shrink*100)}%`]:null;
 if(issue){seen.add(id);bad.push({scene:s.id,level:issue[0],issue:issue[1],text:e.text})}}}LOG=null;return bad};
cv.width=540;cv.height=960;draw(0);window.ready=true;
