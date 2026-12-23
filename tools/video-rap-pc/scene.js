// Cảnh ráp PC bằng ảnh sản phẩm thật dán lên khối 3D (three.js). Dữ liệu tập: /__data.json (schema.json); linh kiện: parts/<id>/.
// Mỗi cảnh có thời lượng gốc (BASE) với chuyển động viết theo giây gốc; cảnh dài hơn vì giọng thì chuyển động chậm lại
// tối đa còn SLOWEST rồi giữ khung cuối (máy quay vẫn trôi nhẹ), nên hình không bao giờ đứng im hẳn.
import * as THREE from 'three';
import {RoundedBoxGeometry as RB} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {KINDS,KEYS,BASE,LEAD,TAIL,SLOWEST,PALETTES} from './config.js';
const QS=new URLSearchParams(location.search),json=async u=>(await fetch(u)).json();
const D=await json(QS.get('data')||'/__data.json');
await Promise.all([['400 40px Bungee','GAME MỚI ĐỀ NGHỊ 0123'],['900 40px BVP','đặt đúng chiều ổ ữ A'],['700 40px BVP','đặt đúng ữ A']].map(a=>document.fonts.load(...a)));
const PART=Object.fromEntries(await Promise.all(KINDS.map(async k=>[k,{id:D.parts[k],...await json(`/parts/${D.parts[k]}/part.json`)}])));
const C=PALETTES[D.palette]||PALETTES.do;
// ---- thời gian: cảnh thật (theo giọng) → giây gốc
const VS=D.voice_seconds||{};
const DUR=KEYS.map((k,i)=>VS[k]?Math.round(Math.max(BASE[i],((D.leads||{})[k]??LEAD)+VS[k]+TAIL)*100)/100:BASE[i]);
const STARTS=[],B0=[];{let a=0,b=0;KEYS.forEach((_,i)=>{STARTS.push(a);B0.push(b);a+=DUR[i];b+=BASE[i]});window.TOTAL=Math.round(a*100)/100;B0.push(b)}
window.SCENES=KEYS.map((key,i)=>({key,start:STARTS[i],dur:DUR[i],base:BASE[i]}));
// D.cues = {cảnh: [[giây gốc của cú lắp, giây trong cảnh lúc giọng đọc tới], ...]}: hình tới đúng cú lắp khi giọng tới chữ đó.
// Nửa giây trước mỗi cú lắp chạy đúng tốc độ, phần dư dồn vào lúc món đồ còn lơ lửng.
const KNOTS=KEYS.map((k,i)=>{const cues=(D.cues||{})[k]||[],out=[[0,0]];for(const[b,r]of cues){const[pb,pr0]=out.at(-1),run=Math.min(.55,(b-pb)*.6,(r-pr0)*.7);if(r-pr0>b-pb)out.push([b-run,r-run]);out.push([b,r])}
 const[lb,lr]=out.at(-1),rate=Math.max((BASE[i]-lb)/(DUR[i]-lr),SLOWEST);out.push([BASE[i]-1e-3,lr+(BASE[i]-1e-3-lb)/rate]);return out});
const interp=(K,x,a,b)=>{let i=0;while(i<K.length-2&&x>=K[i+1][a])i++;const p=K[i],q=K[i+1];return Math.min(p[b]+(x-p[a])/(q[a]-p[a])*(q[b]-p[b]),K.at(-1)[b])};
const at=t=>{let i=KEYS.length-1;while(i&&t<STARTS[i])i--;const l=t-STARTS[i];return{i,l,b:B0[i]+interp(KNOTS[i],l,1,0)}};
const real=b=>{let i=KEYS.length-1;while(i&&b<B0[i])i--;return STARTS[i]+interp(KNOTS[i],b-B0[i],0,1)};
const T={req:B0[1],p:B0.slice(2,10),done:B0[10],survey:B0[11],end:B0[12]};
const W=1080,H=1920,V=THREE.Vector3;
const R=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
const Q=+(QS.get('q')||1);R.setSize(W*Q,H*Q,false);R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFShadowMap;
R.toneMapping=THREE.NeutralToneMapping;R.toneMappingExposure=1.12;
const S=new THREE.Scene();S.background=new THREE.Color(C.bg);S.fog=new THREE.Fog(C.bg,190,420);
S.environment=new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(),.04).texture;S.environmentIntensity=.55;
const cam=new THREE.PerspectiveCamera(35,W/H,1,600);cam.setViewOffset(W,H,0,-70,W,H);
const key=new THREE.DirectionalLight('#fff3e0',2.6);key.position.set(30,80,45);key.castShadow=true;
key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-60,right:60,top:65,bottom:-55,near:10,far:220});key.shadow.bias=-.0006;key.shadow.normalBias=.05;S.add(key);
const rim=new THREE.DirectionalLight(C.rim,2.2);rim.position.set(-60,30,-40);S.add(rim);
const rim2=new THREE.DirectionalLight(C.rim2,1);rim2.position.set(60,20,-20);S.add(rim2);
// ---- helpers
const M=(c,m=.1,r=.6,o={})=>new THREE.MeshStandardMaterial({color:c,metalness:m,roughness:r,...o});
const blk=M('#17181d',.2,.55),blk2=M('#23252c',.3,.5),dark=M('#0d0e12',.1,.7),alu=M('#c9ced6',.95,.3),steel=M('#e2e5ea',1,.22),gun=M('#454a55',.9,.38),gold=M('#e8b64a',1,.3),copper=M('#d07a45',1,.28),white=M('#e8e8e8',0,.6);
function sh(o){o.traverse(m=>{if(m.isMesh&&!m.material.transparent){m.castShadow=m.receiveShadow=true}});return o}
function box(p,w,h,d,x,y,z,m,r=0){const g=r?new RB(w,h,d,3,r):new THREE.BoxGeometry(w,h,d);const o=new THREE.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o}
function cyl(p,r,h,x,y,z,m,ax='y',seg=32){const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,seg),m);if(ax=='x')o.rotation.z=Math.PI/2;if(ax=='z')o.rotation.x=Math.PI/2;o.position.set(x,y,z);p.add(o);return o}
function tex(w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
function label(p,w,h,x,y,z,f,ry=0,o={}){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:tex(Math.round(w*110),Math.round(h*110),f),transparent:true,roughness:.5,metalness:.1,...o}));m.rotation.set(-Math.PI/2,0,ry);m.position.set(x,y,z);p.add(m);return m}
const F=(s,f='BVP',w=900)=>`${w} ${s}px ${f}`;
let sd=7;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;
const glows=[];function glowMat(h){const m=new THREE.MeshStandardMaterial({color:'#dfe3ea',emissive:new THREE.Color('#000'),roughness:.4});glows.push([m,h]);return m}
function fan(r,h){const g=new THREE.Group();const s=r*2+.3,sp=new THREE.Shape();sp.moveTo(-s/2,-s/2);sp.lineTo(s/2,-s/2);sp.lineTo(s/2,s/2);sp.lineTo(-s/2,s/2);sp.closePath();const ho=new THREE.Path();ho.absarc(0,0,r*.95,0,7,true);sp.holes.push(ho);
 const fr=new THREE.Mesh(new THREE.ExtrudeGeometry(sp,{depth:2.4,bevelEnabled:false,curveSegments:32}),blk);fr.position.z=-1.2;g.add(fr);
 const ring=new THREE.Mesh(new THREE.TorusGeometry(r*.93,.22,10,48),glowMat(h));ring.position.z=1.15;g.add(ring);
 const b=new THREE.Group();cyl(b,r*.32,1.6,0,0,0,blk2,'z');const bm=glowMat(h+.12);bm.color.set('#b9bec8');for(let i=0;i<9;i++){const p=new THREE.Group();const q=box(p,r*.6,.14,r*.5,r*.58,0,0,bm);q.rotation.x=1.05;p.rotation.z=i/9*Math.PI*2;b.add(p)}
 g.add(b);g.userData.b=b;return g}

const TL=new THREE.TextureLoader(),TX={};
await Promise.all(KINDS.flatMap(k=>PART[k].images.map(async n=>{const t=await TL.loadAsync(`/parts/${PART[k].id}/${n}.webp`);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=+(QS.get('aniso')||4);TX[k+'/'+n]=t})));
const G=Object.fromEntries(KINDS.map(k=>[k,PART[k].geo]));
const PM=(n,o={})=>new THREE.MeshStandardMaterial({map:TX[n],emissive:'#ffffff',emissiveMap:TX[n],emissiveIntensity:.16,roughness:.6,metalness:.15,alphaTest:.35,side:2,...o});
const lit=[];const pm=(n,o)=>{const x=PM(n,o);lit.push(x);return x};
// mặt phẳng dán ảnh; u,v: cắt [x0,y0,x1,y1] theo tỉ lệ ảnh
function ph(p,n,w,h,x,y,z,rx,ry,rz,uv,o){const g=new THREE.PlaneGeometry(w,h);if(uv){const a=g.attributes.uv;for(let i=0;i<4;i++)a.setXY(i,a.getX(i)?uv[2]:uv[0],a.getY(i)?1-uv[1]:1-uv[3])}const q=new THREE.Mesh(g,pm(n,o));q.rotation.set(rx,ry,rz);q.position.set(x,y,z);p.add(q);return q}
const rig=new THREE.Group(),yaw=new THREE.Group();S.add(yaw);yaw.add(rig);yaw.position.x=8.1;const asm=new THREE.Group();rig.add(asm);
const main=new THREE.Group();asm.add(main);
const GM=G.main,K=GM.px_per_cm,[MX,MY]=GM.center,wx=x=>(x-MX)/K,wz=y=>(y-MY)/K,N=GM.size;
const mm=pm('main/main');
function relief(p,pts,h,y0=.1,mat=mm,T=[0,0,N,N]){const s=new THREE.Shape(pts.map(([x,y])=>new THREE.Vector2(wx(x),-wz(y))));const b=Math.min(.06,h*.2);const g=new THREE.ExtrudeGeometry(s,{depth:h-b,bevelEnabled:true,bevelThickness:b,bevelSize:0,bevelSegments:1,steps:1});const P=g.attributes.position,U=g.attributes.uv;for(let i=0;i<P.count;i++){const px=P.getX(i)*K+MX,py=-P.getY(i)*K+MY;U.setXY(i,(px-T[0])/T[2],1-(py-T[1])/T[3])}
 const o=new THREE.Mesh(g,mat);o.rotation.x=-Math.PI/2;o.position.y=y0;p.add(o);return o}
const R4=(a,b,c,d)=>[[a,b],[c,b],[c,d],[a,d]];
{const q=new THREE.Mesh(new THREE.PlaneGeometry(N/K,N/K),mm);q.rotation.x=-Math.PI/2;q.position.set(wx(N/2),.1,wz(N/2));main.add(q);box(main,24.3,.16,24.4,0,0,0,M('#0c0c0e'));
 for(const r of GM.reliefs)relief(main,r.poly||R4(...r.rect),r.h);
 for(const[x,y]of GM.caps.at)relief(main,Array.from({length:14},(_,i)=>[x+GM.caps.r*Math.cos(i/14*6.283),y+GM.caps.r*Math.sin(i/14*6.283)]),GM.caps.h)}
const latch=[],[LA,LB]=GM.ram.latch;GM.ram.slots.forEach(([a,b],i)=>{const p=new THREE.Group();p.position.set(wx((a+b)/2),.7,wz(LB-10));const q=relief(p,R4(a,LA,b,LB),1.25);q.position.set(-p.position.x,-.6,-p.position.z);main.add(p);latch.push([p,-1,i])});
const RX=GM.ram.slots.map(([a,b])=>wx((a+b)/2)),RZ=wz(GM.ram.mid_y),RU=GM.ram.use;
// tấm ép socket + lẫy
const SK=GM.socket,[PX,PY,PW,PH]=SK.plate,SX=wx(SK.center[0]),SZ=wz(SK.center[1]);const plate=new THREE.Group();plate.position.set(SX,.42,wz(SK.hinge_y));main.add(plate);{const q=new THREE.Mesh(new THREE.PlaneGeometry(PW/K,PH/K),pm('main/plate',{metalness:.2,roughness:.5,emissiveIntensity:.05}));q.rotation.x=-Math.PI/2;q.position.set(wx(PX+PW/2)-SX,0,wz(PY+PH/2)-wz(SK.hinge_y));plate.add(q);const q2=q.clone();q2.position.y=-.07;plate.add(q2)}
const lever=new THREE.Group();lever.position.set(wx(SK.lever[0]),.42,wz(SK.lever[1]));main.add(lever);{const c=new THREE.CatmullRomCurve3([[-.25,0,0],[0,0,.1],[.05,0,2],[.05,0,5.5],[.15,0,7.2],[-.1,0,8],[-.55,.05,8],[-.95,.1,7.5]].map(v=>new V(...v)));lever.add(new THREE.Mesh(new THREE.TubeGeometry(c,60,.085,8),steel))}
// tản M.2
const hs=new THREE.Group();asm.add(hs);relief(hs,GM.m2.cover,.75,0,pm('main/m2hs'),GM.m2.crop);
// ---- CPU
const cpu=new THREE.Group();asm.add(cpu);{const f=(pts,h,y0)=>{const s=new THREE.Shape(pts.map(([x,y])=>new THREE.Vector2((x-268)/143,-(y-322)/143)));const g=new THREE.ExtrudeGeometry(s,{depth:h,bevelEnabled:false}),P=g.attributes.position,U=g.attributes.uv;for(let i=0;i<P.count;i++)U.setXY(i,(P.getX(i)*143+268)/536,1-(-P.getY(i)*143+322)/644);const o=new THREE.Mesh(g,pm('cpu/cpu',{roughness:.4,metalness:.45}));o.rotation.x=-Math.PI/2;o.position.y=y0;cpu.add(o)};
 f([[3,3],[532,3],[532,641],[3,641]],.12,0);f([[62,30],[472,30],[487,50],[487,170],[527,215],[527,390],[487,440],[487,590],[470,604],[62,604],[48,590],[48,440],[6,390],[6,215],[48,170],[48,45]],.12,.12);f([[78,42],[460,42],[472,54],[472,580],[460,592],[78,592],[65,580],[65,54]],.18,.24)}
// ---- RAM (98.7 px/cm)
function mkRam(){const g=new THREE.Group(),[w,h]=G.ram.size_cm,cut=G.ram.spreader;for(const s of[-1,1]){ph(g,'ram/ram',w,h*cut,s*.36,h-h*cut/2,0,0,s*Math.PI/2,0,[0,0,1,cut]);ph(g,'ram/ram',w,h,s*.075,h/2,0,0,s*Math.PI/2,0)}
 box(g,.68,2.1,13.15,0,2.1,0,M('#15161a',.3,.5));for(let i=0;i<14;i++)box(g,.6,.3,.3,0,3.28,(i<7?-6+i*.62:2.3+(i-7)*.62),M('#24262b',.5,.4));box(g,.13,.7,12.9,0,.55,0,M('#0f1a14'));asm.add(g);return g}
const ram=[mkRam(),mkRam()];
// ---- SSD: gốc xoay ở chân cắm bên phải
const ssd=new THREE.Group();asm.add(ssd);{box(ssd,7.6,.12,2.1,-4.2,.06,0,M('#10151c'));ph(ssd,'ssd/ssd',G.ssd.size_cm[0],G.ssd.size_cm[1],.005-G.ssd.size_cm[0]/2,.13,0,-Math.PI/2,0,0);}
const screw=new THREE.Group();asm.add(screw);cyl(screw,.3,.13,0,.12,0,steel);cyl(screw,.12,.4,0,-.1,0,steel);box(screw,.4,.03,.07,0,.19,0,dark);box(screw,.07,.03,.4,0,.19,0,dark);
const driver=new THREE.Group();asm.add(driver);cyl(driver,.13,8,0,4.3,0,steel);cyl(driver,.85,6,0,11,0,M(C.accent,0,.5),'y',8);cyl(driver,.6,1.2,0,7.8,0,dark);
// ---- TẢN (52.4 px/cm)
const cool=new THREE.Group();asm.add(cool);const cR=[];{const fm=M('#c9ced6',.9,.35);box(cool,4.6,10.4,11.7,-.02,8.75,0,M('#3a3d44',.7,.5));{const n=46,im=new THREE.InstancedMesh(new THREE.BoxGeometry(4.66,.05,12),fm,n),m4=new THREE.Matrix4();for(let i=0;i<n;i++)im.setMatrixAt(i,m4.makeTranslation(0,3.6+i*.226,0));cool.add(im)}
 box(cool,4.75,.5,12.1,0,14.2,0,blk);box(cool,4.75,.22,4.4,0,14.55,0,M('#33343a',.6,.35),.04);ph(cool,'cooler/cooltop',12.1,4.75,0,14.47,0,-Math.PI/2,0,-Math.PI/2,[.35,.08,.6,.92]);
 for(const s of[-1,1])ph(cool,'cooler/cs',380/G.cooler.px_per_cm,786/G.cooler.px_per_cm,1.32,7.5,s*6.08,0,0,0,null,{emissiveIntensity:.15});
 for(const x of[-1.35,-.6,.15,.9])for(const s of[-1,1]){const c=new THREE.CatmullRomCurve3([[x+.5,.3,0],[x+.5,.35,s*1.3],[x+.3,1.2,s*2.6],[x,2.6,s*3.1],[x,4,s*3.2]].map(v=>new V(...v)));cool.add(new THREE.Mesh(new THREE.TubeGeometry(c,30,.3,10),steel))}
 for(const x of[-1.35,-.6,.15,.9])for(const s of[-1,1])cyl(cool,.42,.75,x,14.8,s*(3.6+((x*4|0)%2?.9:-.2)),steel);
 box(cool,3.9,.7,3.9,.3,.35,0,alu,.06);box(cool,1.6,.3,8.2,.3,.8,0,alu,.06);
 box(cool,2.5,12.1,12.1,3.65,8.6,0,M('#1c1d21',.2,.5),.12);ph(cool,'cooler/coolfan',12.1,12.1,4.93,8.6,0,0,Math.PI/2,0);
 const g=new THREE.CircleGeometry(5.72,64),a=g.attributes.uv;for(let i=0;i<a.count;i++)a.setXY(i,.5+(a.getX(i)-.5)*.945,.505+(a.getY(i)-.5)*.945);const fm2=pm('cooler/coolfan',{transparent:false});const d=new THREE.Mesh(g,fm2);const dg=new THREE.Group();dg.rotation.y=Math.PI/2;dg.position.set(4.97,8.6,0);dg.add(d);cool.add(dg);cR.push(d);cool.userData.fm=fm2;
 const ar=new THREE.Mesh(new THREE.CircleGeometry(5.6,64),new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{t:{value:0},k:{value:0}},vertexShader:'varying vec2 u;void main(){u=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 u;uniform float t,k;vec3 h(float x){return clamp(abs(mod(x*6.+vec3(0,4,2),6.)-3.)-1.,0.,1.);}void main(){float r=length(u)*2.;float a=atan(u.y,u.x)/6.283;gl_FragColor=vec4(h(a+t*.15)*k*smoothstep(.3,.42,r)*(1.15-r*.65),1.);}'}));ar.position.z=.03;dg.add(ar);cool.userData.ar=ar.material}
const paste=new THREE.Mesh(new THREE.SphereGeometry(.45,24,12),M('#9aa0a8',.2,.6));paste.position.set(SX,.95,SZ);asm.add(paste);
// ---- CASE (16.5 px/cm; gốc trái-trên = X0,Z0)
const GC=G.case,[X0,X1]=GC.x,[Z0,Z1]=GC.z,Y0=GC.tray,YB=GC.back,Y1=GC.front,CW=X1-X0,CH=Z1-Z0,cxx=(X0+X1)/2,czz=(Z0+Z1)/2;
const cas=new THREE.Group();rig.add(cas);const cw=M('#34353a',.4,.55),glass=new THREE.MeshPhysicalMaterial({color:'#b9c8ea',transparent:true,opacity:.1,roughness:.04,metalness:0,side:2,depthWrite:false});
{const [LW,LH,a0,b0,a1,b1]=GC.left,[c0,d0,c1,d1]=GC.rear_tray,[FW,FH,FY]=GC.display;const u=(x,y)=>[x/LW,y/LH],reg=(n,x0,y0,x1,y1,yy,back)=>{const a=u(x0,y0),b=u(x1,y1),w=(x1-x0)/LW*CW,h=(y1-y0)/LH*CH;const cx=back?X1-(x0+x1)/2/LW*CW:X0+(x0+x1)/2/LW*CW,cz=Z0+(y0+y1)/2/LH*CH;ph(cas,n,w,h,cx,yy,cz,back?Math.PI/2:-Math.PI/2,0,back?Math.PI:0,[...a,...b],{emissiveIntensity:.1})};
 reg('case/cL',a0,b0,a1,b1,Y0);reg('case/cL',0,0,LW,b0,Y1);reg('case/cL',0,b1,LW,LH,Y1);reg('case/cL',0,b0,a0,b1,Y1);
 reg('case/cB',c0,d0,c1,d1,Y0-.12,1);reg('case/cB',0,0,LW,d0,YB,1);reg('case/cB',0,d1,LW,LH,YB,1);reg('case/cB',0,d0,c0,d1,YB,1);reg('case/cB',c1,d0,LW,d1,YB,1);
 const hY=Y1-YB,my=(Y1+YB)/2;
 // mặt sau (x=X0), nhìn từ sau: trái là khoang nguồn
 {const q=ph(cas,'case/cR',hY,CH,X0,my,czz,0,0,0,null,{emissiveIntensity:.1});q.matrixAutoUpdate=false;const m4=new THREE.Matrix4().makeBasis(new V(0,1,0),new V(0,0,-1),new V(-1,0,0));m4.setPosition(X0,my,czz);q.matrix=m4}
 // mặt trước: dải màn hình dưới + nẹp khoang sau; phần còn lại là kính
 const fr=(x0,y0,x1,y1)=>{const w=(x1-x0)/FW*hY,h=(y1-y0)/FH*CH;const q=ph(cas,'case/cF',w,h,0,0,0,0,0,0,[x0/FW,y0/FH,x1/FW,y1/FH],{emissiveIntensity:.6});q.matrixAutoUpdate=false;const m4=new THREE.Matrix4().makeBasis(new V(0,-1,0),new V(0,0,-1),new V(1,0,0));m4.setPosition(X1+.02,Y1-(x0+x1)/2/FW*hY,Z0+(y0+y1)/2/FH*CH);q.matrix=m4;return q};
 fr(0,FY,FW,FH);
 box(cas,.3,Y0-YB,CH*.86,X1-.15,(Y0+YB)/2,Z0+CH*.44,M('#101114',.3,.3));
 box(cas,CW-.2,hY-.1,.25,cxx,my,Z0+.15,cw);box(cas,CW-.4,hY-.2,.25,cxx,my,14.6,cw);box(cas,CW-.2,hY-.2,.25,cxx,my,Z1-.15,cw);box(cas,.25,hY-.4,5.8,X1-.3,my,17.6,cw);box(cas,.25,hY-.4,5.8,X0+.2,my,17.6,cw);
 for(let i=0;i<34;i++)box(cas,.5,.1,.35,-8+i*1,Y1-3,Z0,dark);
 const g=new THREE.Mesh(new THREE.PlaneGeometry(Y1-Y0,CH*.89),glass);g.rotation.y=Math.PI/2;g.rotation.x=0;const m4=new THREE.Matrix4().makeBasis(new V(0,-1,0),new V(0,0,-1),new V(1,0,0));m4.setPosition(X1,(Y0+Y1)/2,Z0+CH*.445);g.matrixAutoUpdate=false;g.matrix=m4;cas.add(g);
 for(const x of[X0+5,X1-5])for(const y of[YB+3,Y1-3])box(cas,5,2,.5,x,y,Z1+.2,dark);
 for(const sx of GM.standoffs.x)for(const sz of GM.standoffs.y)cyl(cas,.28,.9,wx(sx),Y0+.45,wz(sz),gold,'y',6)}
const strip=new THREE.Mesh(new THREE.PlaneGeometry(CW*.64,.6),new THREE.MeshBasicMaterial({transparent:true,opacity:0,color:'#fff',blending:THREE.AdditiveBlending,depthWrite:false,map:tex(512,32,(g,w,h)=>{const l=g.createLinearGradient(0,0,w,0);for(let i=0;i<=6;i++)l.addColorStop(i/6,`hsl(${300-i*50} 100% 55%)`);g.fillStyle=l;g.fillRect(0,0,w,h)})}));strip.rotation.x=-Math.PI/2;strip.position.set(X0+CW*.365,Y1+.03,Z0+629/GC.left[1]*CH);cas.add(strip);
const side=new THREE.Group();rig.add(side);{const g=new THREE.Mesh(new THREE.BoxGeometry(CW-.2,.25,34),glass);side.add(g);for(const s of[-1,1])box(side,CW-.2,.3,.25,0,0,s*17,blk);for(const s of[-1,1])box(side,.2,.3,34,s*(CW/2-.1),0,0,blk)}
// ---- NGUỒN 14 x 8.6 x 15
const psu=new THREE.Group();rig.add(psu);box(psu,13.95,8.55,14.95,0,0,0,M('#1a1b1f',.4,.5));for(const s of[-1,1])ph(psu,'psu/psus',14,8.6,0,0,s*7.5,0,s>0?0:Math.PI,0);ph(psu,'psu/psuf',14,15,0,-4.31,0,Math.PI/2,0,Math.PI);ph(psu,'psu/psua',15,8.6,-7.02,0,0,0,-Math.PI/2,0);cyl(psu,1.1,1.6,7.6,1.5,4.5,dark,'x');
// dây
const cables=[];function cable(pts,r,c){const g=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>new V(...p))),80,r,8);const m=new THREE.Mesh(g,M(c,.1,.55));m.castShadow=true;rig.add(m);cables.push(m);return m}
const AX=wx(GM.atx.x);for(let i=0;i<GM.atx.count;i++){const z=wz(GM.atx.y+i*GM.atx.step);cable([[1,-4,1],[8,-4,z],[13.6,-3,z],[14.6,0,z],[14.3,2.6+i*.03,z],[12.6,3,z],[AX,2.2,z],[AX,1.2,z]],.2,i%2?'#3a3b42':'#2a2b30')}
const GV=G.gpu,VX=wx(GM.pcie[0]),VZ=wz(GM.pcie[1]),gc=[];for(let i=0;i<4;i++){const x=VX+(GV.power_x-GV.contact[0])/GV.px_per_cm+4.84+i*.42;gc.push(cable([[2,-4,6+i*.3],[13.6,-3,7+i*.4],[14.8,2,7.5+i*.4],[15.2,10,7+i*.3],[13.5+i*.15,15.4,6],[x+.6,15.6,5.4],[x,14.6,5],[x,13,5]],.2,i%2?'#3a3b42':'#2a2b30'))}
// ---- CARD (53 px/cm, chân cắm bắt đầu ở px 353 của ảnh đã cắt)
const vga=new THREE.Group();rig.add(vga);const vf=[];{const k=GV.px_per_cm,[GW,GH]=GV.size,SY=GV.shroud_y,[bx0,bx1,by]=GV.body,bm=(bx0+bx1)/2,ix=x=>(x-GV.contact[0])/k,iy=y=>(GV.contact[1]-y)/k;const W0=GW/k,H0=GH/k,cx=ix(GW/2),cy=iy(GH/2),cut=SY/GH;
 ph(vga,'gpu/gpu',W0,H0*cut,cx,iy(SY/2),4.5,0,0,0,[0,0,1,cut]);ph(vga,'gpu/gpu',W0,H0,cx,cy,.02,0,0,0);
 box(vga,21.6,11.2,4.1,ix(bm),iy(SY/2),2.3,M('#1b1c20',.2,.5));box(vga,20.5,1.1,.14,ix(660),1.1,0,M('#0f1113'));
 const gb=GV.back,kb=gb.px_per_cm;ph(vga,'gpu/gpub',gb.size[0]/kb,gb.size[1]/kb,(gb.size[0]/2-gb.contact[0])/kb,(gb.size[1]/2-gb.contact[1])/kb,-.28,0,Math.PI,Math.PI);
 ph(vga,'gpu/gput',(bx1-bx0)/k,GV.thick_cm,ix(bm),iy(by)+.02,2.2,-Math.PI/2,0,0);box(vga,.12,12.6,4.6,ix(80),iy(398)+.3,2.2,steel);
 for(const[fx,cy0,r]of GV.fans){const g=new THREE.CircleGeometry(r,64),a=g.attributes.uv;for(let i=0;i<a.count;i++)a.setXY(i,(fx+(a.getX(i)-.5)*2*r*k)/GW,1-(cy0-(a.getY(i)-.5)*2*r*k)/GH);const d=new THREE.Mesh(g,pm('gpu/gpu',{alphaTest:0}));d.position.set(ix(fx),iy(cy0),4.54);vga.add(d);vf.push(d)}}
[main,cpu,...ram,ssd,hs,screw,driver,cool,paste,cas,side,psu,vga,lever].forEach(sh);
// ---- bàn
const desk=new THREE.Group();S.add(desk);
{const f=new THREE.Mesh(new THREE.PlaneGeometry(600,600),M(C.floor,.05,.75));f.rotation.x=-Math.PI/2;f.position.y=-.35;f.receiveShadow=true;S.add(f);
 const t=tex(1024,1024,(g,w)=>{g.fillStyle=C.mat;g.fillRect(0,0,w,w);g.strokeStyle=C.line;g.lineWidth=2;for(let i=0;i<=20;i++){const p=i*w/20;g.beginPath();g.moveTo(p,0);g.lineTo(p,w);g.moveTo(0,p);g.lineTo(w,p);g.stroke()}g.strokeStyle=C.accent;g.lineWidth=8;g.strokeRect(14,14,w-28,w-28)});
 const m=new THREE.Mesh(new RB(64,.3,64,3,.14),M('#fff',0,.85,{map:t}));m.position.set(4,-.2,4);m.receiveShadow=true;S.add(m);desk.add(f,m)}
const pl=new THREE.PointLight('#b060ff',0,90,1.6);rig.add(pl);pl.position.set(17,11,-2);
// ---- chuyển động
const cl=x=>Math.min(1,Math.max(0,x)),sm=x=>{x=cl(x);return x*x*x*(x*(6*x-15)+10)},pr=(t,a,b)=>sm((t-a)/(b-a)),lin=(t,a,b)=>cl((t-a)/(b-a)),mix=(a,b,k)=>a+(b-a)*k,drop=(t,a,b)=>{const x=lin(t,a,b);return x*x};
const q1=new THREE.Quaternion(),q2=new THREE.Quaternion(),eu=new THREE.Euler();
// kf: [t,[x,y,z],[rx,ry,rz],kiểu]
function pose(o,t,k){o.visible=t>=k[0][0];if(!o.visible)return;let i=0;while(i<k.length-1&&t>=k[i+1][0])i++;const a=k[i],b=k[Math.min(i+1,k.length-1)];let u=a==b?0:(t-a[0])/(b[0]-a[0]);u=b[3]=='in'?u*u*u:b[3]=='out'?1-(1-u)**3:sm(u);
 o.position.set(...[0,1,2].map(j=>mix(a[1][j],b[1][j],u)));q1.setFromEuler(eu.set(...a[2]));q2.setFromEuler(eu.set(...b[2]));o.quaternion.copy(q1.slerp(q2,u))}

const P=T.p,E=T.end;const hooked=t=>t<T.p[0];
const HIT=[];const hit=(t,p,s=1)=>{HIT.push([t,p,s]);return t};
const [CNX,CNZ]=[wx(GM.m2.connector[0]),wz(GM.m2.connector[1])];const RY=.3,seat={cpu:[SX,.2,SZ],ssd:[CNX,.42,CNZ],cool:[SX-.3,.86,SZ],psu:G.psu.seat,vga:[VX,.42,VZ]};
hit(P[0]+1.35,[0,0,0],2);hit(P[1]+2.2,[SX,.5,SZ],.8);hit(P[1]+3.35,[wx(SK.lever[0]),.5,wz(SK.lever[2])],.6);hit(P[2]+1.75,[RX[RU[0]],2,RZ],1);hit(P[2]+2.75,[RX[RU[1]],2,RZ],1);hit(P[3]+1.7,[CNX,.6,CNZ],.6);hit(P[3]+2.25,[CNX-7.8,.6,CNZ],.5);hit(P[3]+3.85,[CNX-4,.8,CNZ],.9);hit(P[4]+2.6,[SX,2,SZ],1.2);hit(P[5]+2.6,[0,0,0],2);hit(P[6]+2.6,[-6.8,-10,-3.4],1.4);hit(P[7]+2.3,[0,6,8],1.6);hit(T.done+1,[8,19,-2],2.2);
function update(t,T0){
 for(const h of HK){h.o.scale.setScalar(1);h.o.quaternion.identity()}for(const g of[...hg,flash,backG])g.material.opacity=0;desk.visible=true;wall.visible=false;yaw.position.x=8.1;hitGlow.material.opacity=hitCore.material.opacity=0;
 if(t<B0[1]){hookScene(t,T0);return}
 const hk=hooked(t),tt=hk?100+t:t;let a=P[0];
 pose(main,tt,[[a,[0,52,26],[1.15,-.6,.35]],[a+.8,[0,14,6],[.6,-.3,0],'out'],[a+1.0,[0,13,5],[.45,-.2,0]],[a+1.35,[0,0,0],[0,0,0],'in']]);
 a=P[1];const op=pr(tt,a+.25,a+.85)*(1-pr(tt,a+2.45,a+2.95));plate.rotation.x=-1.9*op;plate.position.y=.42+.12*(tt>a+2.45?1:op*0);lever.visible=tt>=P[0];lever.rotation.x=-(pr(tt,a,a+.45)*(1-pr(tt,a+2.9,a+3.35)))*1.95;lever.position.y=.5;
 if(!hk&&tt<P[0]+1.35||tt<P[0]){lever.visible=false}else lever.visible=true;main.attach?0:0;
 pose(cpu,tt,[[a+.3,[9,30,20],[1.4,2.4,.6]],[a+1.0,[SX,11,SZ+5],[.85,.15,0],'out'],[a+1.5,[SX,9,SZ+1],[.35,0,0]],[a+2.2,seat.cpu,[0,0,0]]]);
 a=P[2];for(let i=0;i<2;i++){const o=i,x=RX[RU[i]];pose(ram[i],tt,[[a+.1+o*.7,[14+i*3,30,14],[.4,-1.2,.5]],[a+.85+o*.85,[x,10,-2],[.1,-.45,.05],'out'],[a+1.35+o,[x,3,RZ],[0,0,0]],[a+1.55+o,[x,1.1,RZ],[0,0,0]],[a+1.75+o,[x,RY,RZ],[0,0,0],'in']])}
 latch.forEach(([p,s,i])=>{const k=RU.indexOf(i);let o=0;if(k>=0)o=pr(tt,a+.2,a+.6)*(1-pr(tt,a+1.62+k,a+1.76+k));p.rotation.x=s*o*.5});
 // M.2: nhấc tản, cắm SSD chéo, đè xuống, vặn ốc, úp tản
 a=P[3];const uh=pr(tt,a,a+.55)*(1-pr(tt,a+3.15,a+3.85));hs.visible=tt>=P[0]+1.35||hk;hs.position.set(0,.12+uh*9+.35*pr(tt,a+2,a+2.1),-uh*13);hs.rotation.x=-.9*Math.sin(uh*Math.PI/2)*.5;
 const sx=seat.ssd;pose(ssd,tt,[[a+.2,[6,28,20],[.8,-.8,.9]],[a+.85,[CNX-1,9,8],[.65,.05,-.1],'out'],[a+1.3,[CNX-1.4,1.1,sx[2]],[0,0,-.38]],[a+1.7,sx,[0,0,-.34]],[a+1.85,sx,[0,0,-.34]],[a+2.25,sx,[0,0,0]]]);
 const sy=mix(6,.75,pr(tt,a+2.0,a+2.4))-.12*lin(tt,a+2.4,a+2.95),SW=sx[0]-8.05+.08;screw.visible=tt>a+2.0&&tt<a+3.7;screw.position.set(SW,sy,sx[2]);const spin=lin(tt,a+2.4,a+2.95)*13;screw.rotation.y=-spin;
 driver.visible=tt>a+2.05&&tt<a+3.4;driver.position.set(SW,sy+.25+pr(tt,a+2.95,a+3.35)*32+(1-pr(tt,a+2.05,a+2.42))*14,sx[2]);driver.rotation.y=-spin;
 a=P[4];const ps=pr(tt,a+.15,a+.55);paste.visible=tt>a+.15&&tt<a+2.7;paste.scale.set(ps,ps*.35,ps);
 pose(cool,tt,[[a+.3,[6,46,16],[.5,1.6,.3]],[a+1.3,[SX+2,16,4],[.3,-.55,.05],'out'],[a+1.85,[SX,9,SZ],[0,0,0]],[a+2.6,seat.cool,[0,0,0]]]);
 a=P[5];const up=pr(tt,a,a+.8)*(1-pr(tt,a+1.8,a+2.6));asm.position.y=up*27;asm.rotation.x=.12*up;asm.rotation.z=.1*Math.sin(up*1.57);
 pose(cas,tt,[[a+.3,[95,0,0],[0,-.5,0]],[a+1.45,[0,0,0],[0,0,0],'out']]);
 const st=pr(tt,a+2.95,a+3.95),th=st*Math.PI/2;rig.rotation.x=th;const cv=pr(tt,a+.25,a+.9);{const s=Math.sin(th),c=Math.cos(th);const lo=Math.min(...[[YB,Z1+.5],[YB,Z0],[Y1,Z1+.5]].map(([y,z])=>y*c-z*s));rig.position.y=mix(.25,-lo-.02,cv)}rig.position.z=-3.8*st;rig.position.x=-8.1;
 a=P[6];const back=pr(tt,a,a+.95)*(1-pr(tt,a+2.95,a+3.85));yaw.rotation.y=Math.PI*(back+0);if(tt>a+2.95)yaw.rotation.y=Math.PI*(2-back);
 pose(psu,tt,[[a+.6,[4,-70,-34],[.6,-1.2,.4]],[a+1.6,[-2,-30,-2],[.15,.45,.08],'out'],[a+2.6,seat.psu,[0,0,0]]]);
 cables.forEach((c,i)=>{const g=gc.includes(c);const k=g?pr(tt,P[7]+2.45,P[7]+3.4):pr(tt,P[6]+2.9+i*.04,P[6]+4+i*.04);c.visible=k>0;c.geometry.setDrawRange(0,Math.floor(80*k)*8*6)});
 a=P[7];pose(vga,tt,[[a+.05,[10,70,20],[.5,-2.4,.3]],[a+1.05,[VX+3,33,VZ-5],[-1.15,.0,.06],'out'],[a+1.6,[VX,18,VZ],[0,0,0]],[a+2.05,[VX,2.2,VZ],[0,0,0]],[a+2.3,seat.vga,[0,0,0],'in']]);
 a=T.done;pose(side,tt,[[a+.05,[8.2,62,-2.2],[.4,0,0]],[a+1,[8.2,Y1+.2,-2.2],[0,0,0]]]);
 const on=pr(tt,a+1.4,a+1.9)*(tt>a+1.45&&tt<a+1.7?(Math.floor(tt*24)%2?.2:1):1),dim=1-.55*on;
 cool.userData.ar.uniforms.k.value=on*1.1;cool.userData.ar.uniforms.t.value=T0;strip.material.opacity=on;
 pl.intensity=on*700;pl.color.setHSL(C.glow+.03*Math.sin(t*1.7),.85,.6);const sp=on*T0*14;[...cR,...vf].forEach(d=>d.rotation.z=-sp);
 S.environmentIntensity=.7-.4*on;key.intensity=2.5*(1-.6*on);lit.forEach(x=>x.emissiveIntensity=x.userData.e??(x.userData.e=x.emissiveIntensity));lit.forEach(x=>x.emissiveIntensity=x.userData.e*(1-.35*on));
 const bg=new THREE.Color(C.bg).lerp(new THREE.Color(C.night),on);S.background=bg;S.fog.color=bg;
 if(t>=T.survey)backdrop('poll',(t-T.survey)/(E-T.survey));
 camera(t,hk);if(!hk)glowHits(t);cam.position.x+=.7*Math.sin(T0*.7);cam.position.y+=.4*Math.sin(T0*.53)}
// tiếng động theo giây gốc: [tên, giây, dB]
const SOUND=[['boom',0,-6],['ting',.9,-14],['whoosh',T.req+.1,-16],['whoosh',T.req+.85,-16],
 ...P.flatMap(p=>[['whoosh',p,-12],['ting_hi',p+.1,-20]]),
 ['boom',P[0]+1.33,-5],['snap',P[1]+.4,-12],['snap',P[1]+2.2,-6],['snap',P[1]+3.3,-5],['snap',P[2]+1.72,-4],['snap',P[2]+2.72,-4],['snap',P[3]+1.7,-8],['snap',P[3]+2.25,-8],
 ...Array.from({length:8},(_,i)=>['click',P[3]+2.42+i*.065,-16]),['snap',P[3]+3.85,-7],['thud',P[4]+2.6,-7],['snap',P[4]+2.6,-10],['thud',P[5]+2.55,-3],['thud',P[6]+2.6,-6],['snap',P[6]+2.7,-8],['snap',P[7]+2.28,-3],['thud',P[7]+2.28,-8],['snap',P[7]+3.35,-9],
 ['thud',T.done+1,-7],['power',T.done+1.4,-14],...Array.from({length:8},(_,i)=>['click',T.done+2.35+i*.09,-15]),['thud',T.survey+.1,-10],['ting',T.survey+.9,-12]];
// ---- mở đầu: đủ 8 món lơ lửng quanh case, viền sáng theo màu nhấn, cuối cảnh hút hết vào case
const halo=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d'),r=x.createRadialGradient(128,128,0,128,128,128);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.25,'rgba(255,255,255,.55)');r.addColorStop(.6,'rgba(255,255,255,.13)');r.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=r;x.fillRect(0,0,256,256);return new THREE.CanvasTexture(c)})();
const glow=(c,o={})=>{const m=new THREE.Sprite(new THREE.SpriteMaterial({map:halo,color:c,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0,...o}));S.add(m);return m};
const HK=[ // món, vị trí, cỡ, góc nghiêng, giây hiện, cỡ quầng, tâm món (tọa độ của nó)
 {o:cas,p:[0,-6,0],s:.56,r:[Math.PI/2,.0,.5],t:0,g:44,c:[8.2,3.8,.5]},
 {o:cool,p:[-15,8.5,14],s:.68,r:[.35,-.75,.05],t:.35,g:19,c:[1,7.5,0]},
 {o:ram[0],p:[-1.5,14,16],s:1.05,r:[.1,1.35,.28],t:.55,g:19,c:[0,1.75,0]},
 {o:main,p:[13.6,7.2,12],s:.55,r:[1.35,.15,-.3],t:.75,g:25,c:[0,1,0]},
 {o:cpu,p:[14.6,-6,20],s:1.55,r:[1.4,.05,-.12],t:.95,g:15,c:[0,.2,0]},
 {o:psu,p:[13.2,-18.5,14],s:.72,r:[.42,-.38,.05],t:1.15,g:20,c:[0,0,0]},
 {o:vga,p:[-11.6,-11,18],s:.76,r:[.2,.45,.06],t:1.35,g:25,c:[6,6.5,2]},
 {o:ssd,p:[-1.5,-21.8,22],s:1.6,r:[1.35,0,.04],t:1.55,g:19,c:[-4,0,0]}];
const hg=HK.map(()=>glow(C.halo)),flash=glow('#ffffff'),backG=glow(C.halo);const hv=new V(),HE=B0[1];
const elastic=x=>x<=0?0:x>=1?1:1+Math.pow(2,-9*x)*Math.sin((x*8-.75)*2.09)*1;
const wall=new THREE.GridHelper(260,30,C.line,C.line);wall.rotation.x=Math.PI/2;wall.position.z=-55;wall.material.transparent=true;wall.material.opacity=.38;wall.material.fog=false;S.add(wall);
function hookScene(t,T0){
 wall.visible=true;wall.position.y=(T0*3)%8.67;
 for(const o of[ram[1],hs,screw,driver,paste,side,...cables])o.visible=false;
 rig.position.set(0,0,0);rig.rotation.set(0,0,0);yaw.rotation.set(0,0,0);yaw.position.x=0;asm.position.set(0,0,0);asm.rotation.set(0,0,0);desk.visible=false;
 const out=pr(t,HE-.55,HE-.08),q=new THREE.Quaternion();
 HK.forEach((h,i)=>{const e=elastic((t-h.t+.25)/.85),on=t>=h.t-.25,ph=i*1.7,suck=i?out:0,o=h.o;o.visible=on&&(i===0||suck<.98);if(!on){hg[i].material.opacity=0;return}
  const bob=Math.sin(T0*1.9+ph)*.7,sw=Math.sin(T0*1.3+ph);const px=mix(h.p[0]*(i?.25+.75*Math.min(e,1.15):1),0,suck),py=mix(h.p[1]+bob,-5,suck),pz=mix(h.p[2],4,suck),sc=h.s*Math.max(.001,e)*(1-.85*suck);
  eu.set(h.r[0]+sw*.07,h.r[1]+Math.sin(T0*1.1+ph)*(i?.2:.1)+(1-Math.min(e,1))*2.5+suck*2,h.r[2]+Math.cos(T0*1.5+ph)*.05,'YXZ');if(i===0)q.setFromEuler(new THREE.Euler(0,-.55+T0*.09,0)).multiply(q1.setFromEuler(new THREE.Euler(Math.PI/2,0,0)));else q.setFromEuler(eu);
  o.scale.setScalar(sc);o.quaternion.copy(q);hv.set(...h.c).multiplyScalar(sc).applyQuaternion(q);o.position.set(px-hv.x,py-hv.y,pz-hv.z);
  const pop=Math.exp(-Math.max(0,t-h.t)*3.2),g=hg[i];g.position.set(px,py,pz-(i?7:16));g.scale.setScalar(h.g*(1.3+.12*Math.sin(T0*3+ph)+.7*pop));g.material.opacity=(i?.95:.6)*(.8+.2*Math.sin(T0*3+ph))+.6*pop*(1-suck);
 });
 backG.position.set(0,-6,-40);backG.scale.setScalar(120+6*Math.sin(T0*2));backG.material.opacity=.4;
 flash.position.set(0,-5,30);flash.scale.setScalar(20+130*out);flash.material.opacity=out*out;
 S.environmentIntensity=.75;key.intensity=2.6;const bg=new THREE.Color(C.night);S.background=bg;S.fog.color=bg;if(backdrop('hook',t/HE)){wall.visible=false;backG.material.opacity=0}pl.intensity=0;cool.userData.ar.uniforms.k.value=1;cool.userData.ar.uniforms.t.value=T0;strip.material.opacity=1;[...cR,...vf].forEach(d=>d.rotation.z=-T0*9);
 cam.position.set(Math.sin(T0*.6)*5,3+Math.cos(T0*.5)*2,150-6*pr(t,0,HE));cam.lookAt(0,0,0)}
// quầng sáng lúc cắm khớp, đặt ở đúng chỗ lắp
const hitGlow=glow(C.halo),hitCore=glow('#ffffff');
function glowHits(t){hitGlow.material.opacity=hitCore.material.opacity=0;for(const[a,p,z]of HIT){const d=t-a;if(d<-.18||d>.75)continue;const k=d<0?(d+.18)/.18*.5:Math.exp(-d*4.5),v=rig.localToWorld(new V(...p));hitGlow.position.copy(v).lerp(cam.position,.12);hitCore.position.copy(hitGlow.position);hitGlow.scale.setScalar(15*Math.sqrt(z)*(1+.6*Math.max(0,d)));hitCore.scale.setScalar(6*Math.sqrt(z));hitGlow.material.opacity=.8*k;hitCore.material.opacity=.75*k*(d>=0?1:.3)}}
// ---- camera [t,vị trí,điểm nhìn]
const CK=[[P[0],[24,64,84],[0,8,0]],[P[0]+2.2,[10,66,60],[0,0,0]],[P[1]+.1,[9,58,54],[0,2,0]],[P[1]+1.0,[8,34,33],[SX,3.5,SZ]],[P[1]+2.2,[6,25,19],[SX,1,SZ+.5]],[P[1]+3.5,[9,26,20],[SX+.5,1,SZ+1]],
[P[2]+.8,[-20,42,40],[4,4,-3]],[P[2]+2.8,[-21,27,31],[6,2,-3.5]],[P[2]+3.6,[-14,34,38],[4,2,-3]],[P[3]+.9,[4,32,36],[-1,3,2]],[P[3]+2.4,[6,23,27],[-2.5,1,2]],[P[3]+4,[8,24,30],[-2,1,2]],
[P[4]+1.2,[36,42,64],[0,9,-2]],[P[4]+2.8,[36,30,58],[0,8,-3]],[P[4]+3.9,[30,44,70],[0,8,0]],[P[5]+1.2,[44,112,100],[5,18,2]],[P[5]+2.7,[26,122,82],[7,12,2]],[P[5]+4.2,[30,56,146],[8.1,21,0]],
[P[6]+1.2,[2,40,150],[10,22,0]],[P[6]+2.6,[2,36,122],[13.5,23,0]],[P[6]+3.9,[24,40,138],[8.1,21,0]],[P[7]+1.2,[34,44,140],[7,22,0]],[P[7]+2.4,[34,36,104],[3,20,0]],[P[7]+4.1,[26,36,128],[8,20,0]],
[T.done+1,[44,36,142],[8.1,20,0]],[T.done+2.3,[40,34,146],[8.1,14,0]],[T.survey,[-2,32,146],[8.1,14,0]],[T.survey+1.2,[44,34,148],[8.1,23,0]],[E,[72,36,134],[8.1,23,0]]];
const cp=new THREE.CatmullRomCurve3(CK.map(k=>new V(...k[1])),false,'centripetal');
function camera(t,hk){if(hk){const a=-.25+t*.2;cam.position.set(8.1+Math.sin(a)*146,38,Math.cos(a)*146);cam.lookAt(8.1,23,0);return}
 let i=0;while(i<CK.length-2&&t>=CK[i+1][0])i++;const a=CK[i],b=CK[i+1],u=sm((t-a[0])/(b[0]-a[0]))*.75+.25*cl((t-a[0])/(b[0]-a[0]));
 cam.position.set(...[0,1,2].map(j=>mix(a[1][j],b[1][j],u)));let k=0;for(const h of HIT){const d=t-h[0];if(d>=0&&d<.3)k+=h[2]*.35*(1-d/.3)*Math.sin(d*75)}cam.position.y+=k;cam.lookAt(...[0,1,2].map(j=>mix(a[2][j],b[2][j],u)))}
// ---- lớp chữ
const out=document.createElement('canvas');out.width=W;out.height=H;document.body.append(out);const g=out.getContext('2d',{willReadFrequently:true});
const KIND_LABEL={main:'MAIN',cpu:'CPU',ram:'RAM',ssd:'SSD',cooler:'TẢN NHIỆT',case:'VỎ CASE',psu:'NGUỒN',gpu:'CARD'};
const LOGO=D.brand_logo?await new Promise(ok=>{const im=new Image();im.onload=()=>ok(im);im.onerror=()=>ok(null);im.src=D.brand_logo}):null;
// Ảnh game (D.game.images): nền cảnh mở đầu và câu hỏi (sau lớp 3D), nền bảng cấu hình, khung nhỏ ở cảnh SSD. Không có thì cảnh như cũ.
const PIC={};await Promise.all(Object.entries(D.game.images||{}).filter(([k])=>k!=='credit').map(([k,u])=>new Promise(ok=>{const im=new Image();im.onload=()=>{const x=new THREE.Texture(im);x.colorSpace=THREE.SRGBColorSpace;x.needsUpdate=true;PIC[k]={im,x};ok()};im.onerror=()=>ok();im.src=u})));
// phần ảnh lấp đầy khung tỉ lệ r, trôi ngang chậm (u từ 0 đến 1)
const cover=(im,r,u)=>{const q=im.width/im.height,w=Math.min(1,r/q),h=Math.min(1,q/r),sp=Math.min(.12,1-w);return[(1-w)/2-sp/2+sp*cl(u),(1-h)/2,w,h]};
function backdrop(k,u){const p=PIC[k];if(!p)return false;const[x,y,w,h]=cover(p.im,W/H,u);p.x.repeat.set(w,h);p.x.offset.set(x,y);S.background=p.x;S.backgroundIntensity=.85;return true}
function credit(y=1880){if(D.game.images?.credit)txt(D.game.images.credit,540,y,26,{al:'center',w:700,c:'#dfe3f5',max:700,a:.85})}
let LOG=null; // kiểm bố cục: ghi lại mọi dòng chữ đã vẽ

function txt(s,x,y,size,o={}){g.save();g.font=F(size,o.b?'Bungee':undefined,o.b?400:(o.w||900));let FIT=1;if(o.max){const w=g.measureText(s).width;if(w>o.max)FIT=o.max/w;if(w>o.max)g.font=F(size*o.max/w,o.b?'Bungee':undefined,o.b?400:(o.w||900))}g.textAlign=o.al||'left';g.globalAlpha*=o.a??1;if(o.st!==0){g.lineJoin='round';g.lineWidth=o.st||size*.16;g.strokeStyle='#0b0916';g.strokeText(s,x,y)}g.fillStyle=o.c||'#fff';g.fillText(s,x,y);const w=g.measureText(s).width;if(LOG)LOG.push({text:s,size,width:w,left:o.al==='center'?x-w/2:o.al==='right'?x-w:x,font:g.font,ratio:FIT});g.restore();return w}
function rr(x,y,w,h,r,c){g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=c;g.fill()}
const pop=x=>{x=cl(x);return 1+2.2*(x-1)**3+1.2*(x-1)**2};
function pops(t,a,x,y,f,d=.35){const k=pop((t-a)/d);if(t<a)return;g.save();g.globalAlpha=cl((t-a)/.12);g.translate(x,y);g.scale(k,k);g.translate(-x,-y);f();g.restore()}
// một cụm mỗi lúc; starts: giây trong cảnh giọng đọc tới từng cụm (không có thì chia đều)
function caption(s,t,a,b,starts){const c=s.split('|').map(x=>x.trim()),S0=starts&&starts.length===c.length?starts:c.map((_,i)=>a+i*(b-a)/c.length);if(t<S0[0]||t>=b)return;let i=c.length-1;while(i&&t<S0[i])i--;
 pops(t,S0[i],540,1470,()=>txt(c[i],540,1490,62,{al:'center',max:900}),.2)}

function hud(t,s){
 const gr=g.createLinearGradient(0,0,0,620);gr.addColorStop(0,`${C.veil},.85)`);gr.addColorStop(1,`${C.veil},0)`);g.fillStyle=gr;g.fillRect(0,0,W,620);
 const g2=g.createLinearGradient(0,1300,0,H);g2.addColorStop(0,`${C.veil},0)`);g2.addColorStop(1,`${C.veil},.8)`);g.fillStyle=g2;g.fillRect(0,1300,W,620);
 for(const[a,p,z]of HIT){const d=t-a;if(d<0||d>.55||hooked(t))continue;const v=new V(...p);rig.localToWorld(v);v.project(cam);const x=(v.x+1)*540,y=(1-v.y)*960,k=d/.55;g.save();g.globalAlpha=1-k;g.strokeStyle=C.accent;g.lineWidth=9*(1-k)+1;g.beginPath();g.arc(x,y,(40+230*(1-(1-k)**3))*Math.sqrt(z),0,7);g.stroke();g.lineCap='round';for(let i=0;i<14;i++){const an=i/14*6.283+a,r0=(60+260*(1-(1-k)**2))*Math.sqrt(z);g.beginPath();g.moveTo(x+Math.cos(an)*r0,y+Math.sin(an)*r0);g.lineTo(x+Math.cos(an)*(r0+46*(1-k)),y+Math.sin(an)*(r0+46*(1-k)));g.stroke()}g.restore()}
 if(LOGO)g.drawImage(LOGO,962,54,96,96);
 const E=D.game,ink='#14101f',key=KEYS[s.i];
 if(key==='hook'){g.save();g.globalCompositeOperation='lighter';for(let i=0;i<34;i++){const a=(i*.618)%1,b=(i*.377+s.l*(.05+.05*(i%3)))%1,z=2+i%4;g.globalAlpha=.55*Math.sin(Math.PI*b)*(.6+.4*Math.sin(s.l*5+i));g.fillStyle=i%3?C.accent:'#fff';g.beginPath();g.arc(a*W,(1-b)*H,z,0,7);g.fill()}g.restore();pops(t,-.4,540,240,()=>{rr(300,190,480,92,18,C.accent);txt('GAME MỚI #'+String(D.episode).padStart(2,'0'),540,256,56,{al:'center',c:ink,b:1,st:0,max:440})});
  pops(t,-.3,540,400,()=>txt(E.line1,540,410,128,{al:'center',b:1,max:930}));if(E.line2)pops(t,-.2,540,520,()=>txt(E.line2,540,535,128,{al:'center',b:1,max:930}));
  pops(t,1.9,540,1735,()=>txt('PC CẦN GÌ?',540,1765,116,{al:'center',b:1,c:C.accent}));if(PIC.hook)credit(1850);return}
 if(key==='req'){const a=T.req;if(PIC.req){const m=PIC.req.im,[x,y,w,h]=cover(m,W/H,s.l/DUR[s.i]);g.drawImage(m,x*m.width,y*m.height,w*m.width,h*m.height,0,0,W,H)}
  g.fillStyle=`${C.veil},${(PIC.req?.45:.72)*cl((t-a)*4)})`;g.fillRect(0,0,W,H);if(PIC.req)credit();txt(E.heading||'HÃNG YÊU CẦU',540,290,82,{al:'center',b:1,max:960});
  [[E.min,E.min_label||'TỐI THIỂU',350,'#9aa8cc',0],[E.rec,E.rec_label||'ĐỀ NGHỊ',880,C.accent,.75]].forEach(([r,n,y,c,d])=>pops(t,a+.15+d,540,y+240,()=>{rr(90,y,900,490,34,'rgba(14,10,20,.93)');g.lineWidth=5;g.strokeStyle=c;g.stroke();txt(n,135,y+88,60,{b:1,c,st:0});txt(r.target,945,y+84,38,{al:'right',st:0,c:'#cfd3e6',w:700,max:420});
   [['CPU',r.cpu],['CARD',r.gpu],['RAM',r.ram],['SSD',r.storage]].forEach(([k,v],i)=>{txt(k,135,y+182+i*83,40,{c:'#a9aec8',st:0,w:700});txt(v,280,y+184+i*83,50,{st:0,max:670})})}));
  g.save();g.globalAlpha=cl((t-a-1.2)*3);txt(E.note,540,1440,32,{al:'center',w:700,c:'#dfe3f5',max:900});g.restore();return}
 const PI=KINDS.indexOf(key);
 if(PI>=0){const i=PI,p=PART[key],a=P[i],b=P[i+1]||T.done;
  for(let j=0;j<8;j++){const x=90+j*106;rr(x,190,93,16,8,'rgba(255,255,255,.2)');const k=j<i?1:j===i?cl(s.l/(DUR[s.i]-.3)):0;if(k>0)rr(x,190,Math.max(16,93*k),16,8,C.accent)}
  g.save();g.globalAlpha=1-cl((s.l-DUR[s.i]+.15)/.15);pops(t,a+.05,90,280,()=>{g.font=F(50,'Bungee',400);const L=KIND_LABEL[key],w=g.measureText(L).width;rr(90,240,w+146,82,16,C.accent);txt(String(i+1),118,300,54,{b:1,st:0,c:ink});rr(172,256,5,50,2,ink);txt(L,196,299,50,{b:1,st:0,c:ink})});
  pops(t,a+.2,90,430,()=>txt(p.name,90,436,116,{b:1,max:880}));pops(t,a+.35,90,510,()=>txt(p.sub,92,510,50,{c:'#eceffb',w:700,max:860}));g.restore();
  if(PIC[key]){const m=PIC[key].im,w=430,h=242,x0=90,y0=560;pops(t,a+.5,x0+w/2,y0+h/2,()=>{const[x,y,cw,ch]=cover(m,w/h,s.l/DUR[s.i]);g.save();g.globalAlpha*=1-cl((s.l-DUR[s.i]+.15)/.15);g.beginPath();g.roundRect(x0,y0,w,h,22);g.save();g.clip();g.drawImage(m,x*m.width,y*m.height,cw*m.width,ch*m.height,x0,y0,w,h);g.restore();g.lineWidth=5;g.strokeStyle=C.accent;g.stroke();g.restore()})}
  caption(D.captions[i],s.l,.25,DUR[s.i]-.2,(D.phrase_starts||{})[key]);return}
 if(key==='done'){const a=T.done;if(t<a+2.2)pops(t,a+.1,540,300,()=>txt('ĐÓNG NẮP, BẬT MÁY',540,320,92,{al:'center',b:1,max:900}));
  else{pops(t,a+2.2,540,250,()=>txt('ĐỦ BỘ 8 MÓN',540,265,96,{al:'center',b:1,c:C.accent}));
   KINDS.forEach((k,i)=>pops(t,a+2.35+i*.09,i%2?765:315,1330+(i>>1)*100,()=>{const x=i%2?550:90,y=1270+(i>>1)*100;rr(x,y,440,86,16,'rgba(14,10,20,.9)');txt(KIND_LABEL[k],x+20,y+31,25,{st:0,c:C.accent});txt(PART[k].name,x+20,y+71,40,{st:0,max:400})}))}return}
 [D.poll.line1,D.poll.line2,D.poll.line3].filter(Boolean).forEach((v,i,all)=>pops(t,T.survey+.1+i*.18,540,280+i*125,()=>txt(v,540,310+i*125,112,{al:'center',b:1,c:i===all.length-1?C.accent:'#fff',max:930})));
 if(PIC.poll)credit();
 pops(t,T.survey+.9,540,1440,()=>{rr(130,1390,820,110,26,C.accent);txt(D.poll.button,540,1462,50,{al:'center',b:1,st:0,c:ink,max:760})})}
const draw=T0=>{const s=at(T0);update(s.b,T0);S.updateMatrixWorld();R.render(S,cam);g.drawImage(R.domElement,0,0,W,H);hud(s.b,s);const f=Math.min(cl(T0/.12),cl((window.TOTAL-T0)/.3));if(f<1){g.fillStyle=`rgba(0,0,0,${1-f})`;g.fillRect(0,0,W,H)}};
const small=document.createElement('canvas'),sg=small.getContext('2d');
// một khung JPEG (data URL) ở giây t của video thật; scale 1 = 540×960, 2 = 1080×1920
window.frame=(t,scale=2,q=.92)=>{draw(t);if(scale>=2)return out.toDataURL('image/jpeg',q);small.width=W*scale/2;small.height=H*scale/2;ssg.drawImage(out,0,0,small.width,small.height);return small.toDataURL('image/jpeg',q)};
window.CUES=SOUND.map(([name,b,gain])=>({name,t:Math.max(0,real(b)),gain}));
// Chữ tràn khung, bị thu nhỏ quá mức, hoặc font thiếu ký tự: báo trước khi dựng.
window.checkLayout=()=>{const bad=[],seen=new Set();for(const s of window.SCENES)for(const k of [.45,.85]){LOG=[];hud(at(s.start+s.dur*k).b,at(s.start+s.dur*k));for(const x of LOG){const id=s.key+x.text;if(seen.has(id))continue;seen.add(id);
  if(x.left<20||x.left+x.width>1060)bad.push({scene:s.key,level:'blocking',issue:'Chữ tràn khung',text:x.text});
  if(x.ratio<.6)bad.push({scene:s.key,level:'blocking',issue:'Chữ quá dài so với ô',text:x.text});
  const fam=x.font.includes('Bungee')?'Bungee':'BVP',w=(c,f)=>{g.font=`40px ${fam}, ${f}`;return g.measureText(c).width};
  const miss=[...new Set(x.text.normalize('NFC'))].filter(c=>c.trim()&&Math.abs(w(c,'monospace')-w(c,'serif'))>.01);if(miss.length)bad.push({scene:s.key,level:'blocking',issue:'Font thiếu ký tự '+miss.join(''),text:x.text})}LOG=null}return bad};
window.ready=true;
