// Tập: Khi một con ve sầu nằm dưới đất. Hình bản nháp và bản cuối do Blender vẽ (phim.blend, tạo từ chính cảnh này bằng
// lib/tao-blend.mjs). mat(tên, màu) đặt tên chất liệu cho Blender. Thêm hay bớt vật thì chạy lại lib/tao-blend.mjs.
import {THREE,L,S,add,grp,bx,sp,cap,cy,col,T,Swarm,mergeGeometries,hemi,sun,T0,TE,WD,TM,cl,mix,sm,lin,pop,hsh,C,X,proj,tag,sign,pill,timeTag,puff,puffReset,run,O2,W} from '/lib/engine.js';
const mat=(k,c,o={})=>{const m=L(c,o);m.name=k;return m},M3=(...p)=>new THREE.Vector3(...p);
// ===== khối đất: mặt cỏ SY, mặt cắt trước Z1; mọi hang được khoét sẵn, chỗ chưa đào thì che bằng nắp đất (plug)
// s kẽ nứt và lối xuống, c1 phòng đầu, a lối dời nhà, c2 phòng sau, b lối lên, c3 và f con ve gặp nấm
const X0=-1.6,X1=1.6,Z0=-.9,Z1=.9,SY=3,TH=.45,DZ=.70,EX=-.70,BX=-1.16;
const CH={c1:[-.40,1.98,.40,.24],c2:[.06,1.05,.44,.27],c3:[.30,2.66,.19,.125]};
const TN={s:[[EX,2.97],[-.76,2.72],[-.66,2.46],[-.52,2.20]],a:[[-.42,1.80],[-.34,1.56],[-.14,1.27]],b:[[-.22,1.06],[-.66,1.14],[-1.02,1.50],[-1.17,2.05],[BX,2.97]],f:[[.40,2.70],[.42,2.97]]},TK={s:.062,a:.10,b:.125,f:.034};
const seg=(px,py,a,b,r)=>{const dx=b[0]-a[0],dy=b[1]-a[1],k=cl(((px-a[0])*dx+(py-a[1])*dy)/(dx*dx+dy*dy));return Math.hypot(px-a[0]-dx*k,py-a[1]-dy*k)-r},el=(px,py,[x,y,rx,ry])=>(Math.hypot((px-x)/rx,(py-y)/ry)-1)*Math.min(rx,ry);
// lối hầm uốn cong mềm: cùng một đường cho hang, nắp đất và con ve
const CV=Object.fromEntries(Object.keys(TN).map(k=>[k,new THREE.CatmullRomCurve3(TN[k].map(p=>M3(p[0],p[1],DZ)))])),PT=Object.fromEntries(Object.keys(TN).map(k=>[k,CV[k].getSpacedPoints(14).map(p=>[p.x,p.y])]));
const way=(x,y,k)=>{let d=9;for(let i=0;i<14;i++)d=Math.min(d,seg(x,y,PT[k][i],PT[k][i+1],TK[k]));return d};
const sdf=(x,y)=>{let d=9;for(const k in CH)d=Math.min(d,el(x,y,CH[k]));for(const k in TN)d=Math.min(d,way(x,y,k));return d+.006*Math.sin(x*19+y*11)};
// đường viền của hang trên lưới ô vuông; mỗi điểm cắt tính theo cạnh lưới nên hai ô kề nhau luôn khớp
const contour=(F=sdf)=>{const h=.02,nx=Math.round((X1-X0)/h),ny=Math.round((SY-.1)/h),f=(i,j)=>{const y=.1+j*h;return y>SY-.004?.0006:i<=0||i>=nx||y<.13?1:F(X0+i*h,y)},P=new Map(),next=new Map();
 const cut=(a,b,c,d)=>{const[i,j,k,l]=a<c||a===c&&b<d?[a,b,c,d]:[c,d,a,b],key=[i,j,k,l].join();if(!P.has(key)){const u=f(i,j),v=f(k,l),q=u/(u-v);P.set(key,[X0+mix(i,k,q)*h,.1+mix(j,l,q)*h])}return key};
 for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){const c=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]],n=c.map(q=>f(...q)<0),o=[],e=[];for(let k=0;k<4;k++){const m=(k+1)%4;if(n[k]!==n[m])(n[k]?o:e).push([k,cut(...c[k],...c[m])])}
  for(const[k,q]of o){const w=e.map(r=>[(k-r[0]+4)%4,r[1]]).sort((a,b)=>a[0]-b[0])[0];next.set(q,w[1])}}
 const loops=[];while(next.size){let k=next.keys().next().value;const l=[];while(next.has(k)){l.push(P.get(k));const m=next.get(k);next.delete(k);k=m}if(l.length>8)loops.push(l)}return loops};
const block=grp(),dat=()=>mat('dat',0x9c6535),dark=()=>mat('hang',0x5b3820);
{const sh=new THREE.Shape();sh.moveTo(X0,.1);sh.lineTo(X1,.1);sh.lineTo(X1,SY);sh.lineTo(X0,SY);sh.lineTo(X0,.1);
 for(const l of contour()){const ho=new THREE.Path();l.filter((_,i)=>i%2===0).forEach((p,i)=>i?ho.lineTo(...p):ho.moveTo(...p));let a=0;l.forEach((p,i)=>{const q=l[(i+1)%l.length];a+=p[0]*q[1]-q[0]*p[1]});if(Math.abs(a)>.01)sh.holes.push(ho)}
 add(block,new THREE.ExtrudeGeometry(sh,{depth:TH,bevelEnabled:false}),dat(),0,0,Z1-TH,0,0,0,null);
 bx(block,X1-X0,SY-.1,Z1-Z0-TH,dark(),0,(SY+.1)/2,(Z0+Z1-TH)/2,.01,null);bx(block,X1-X0+.14,.12,Z1-Z0+.14,mat('go',0xb87a45),0,.05,0,.03);
 for(const[a,b,z0,z1]of[[X0,BX-.13,Z1-TH,Z1],[BX+.13,EX-.06,Z1-TH,Z1],[EX+.06,X1,Z1-TH,Z1],[X0,X1,Z0,Z1-TH]])bx(block,b-a+.02,.10,z1-z0+.02,mat('co',0x7fb35a),(a+b)/2,SY+.045,(z0+z1)/2,.02);}
for(const[x,y,s]of[[-1.40,2.62,.07],[1.30,2.45,.09],[-.92,1.86,.06],[.62,1.72,.08],[-1.38,1.05,.08],[-.55,.62,.09],[.72,.45,.07],[1.38,.95,.06],[1.42,1.75,.05],[-.12,2.50,.05],[.12,.42,.05]])add(block,sp(s,1.25,.85,.5),mat('betong',0xcbb9a4),x,y,Z1);
// vườn
const yard=grp();for(let i=0;i<9;i++){bx(yard,.30,1.15+.07*(i%2),.06,mat('go',i%2?0xd9a26a:0xcf9560),-1.42+i*.355,SY+.62,Z0+.10,.03)}for(const y of[.35,.92])bx(yard,3.15,.10,.05,mat('go',0xb9804e),0,SY+y,Z0+.05,.02);
for(const[x,z,r,c]of[[-1.25,-.45,.30,0x5f9f4f],[-.92,-.58,.22,0x74b45f],[1.40,-.55,.24,0x5f9f4f],[.30,-.62,.18,0x74b45f]])for(let i=0;i<5;i++)add(yard,sp(r*(.62+.2*hsh(i*3+x)),1,1,1,14),mat('la',c),x+(hsh(i+x)-.5)*r*1.5,SY+.08+r*.55+hsh(i*7+x)*r*.5,z+(hsh(i*5+x)-.5)*r);
{const P=[];for(let i=0;i<120;i++){const x=X0+.08+hsh(i*3)*3.04,z=Z0+.2+hsh(i*7)*1.55;if(Math.abs(x+.45)<1.0&&z>.05||Math.hypot(x-1,z)<.42)continue;const h=.10+.14*hsh(i*11),g=new THREE.ConeGeometry(.016,h,5);T(g,0,h/2,0);P.push(T(g,x,SY+.09,z,.35*(hsh(i)-.5),0,.6*(hsh(i*5)-.5)))}add(yard,mergeGeometries(P),mat('la',0x8fc465),0,0,0,0,0,0,null)}
// cây: thân, rễ, cành có vết rạch giấu trứng
const tree=grp(),VO=()=>mat('vocay',0x8d6748),TXX=1.02,TZ=-.15,tr=y=>mix(.31,.23,cl((y-SY)/3.7)),tx=y=>TXX-tr(y),curve=(p,r,n=20,m=10)=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q=>M3(...q))),n,r,m);
add(tree,cy(.23,3.7,.31),VO(),TXX,SY+1.85,TZ);for(const[a,l]of[[2.6,.34],[1.4,.30],[.3,.34],[3.7,.28],[5.2,.3]])add(tree,curve([[TXX+Math.cos(a)*.16,SY+.50,TZ+Math.sin(a)*.16],[TXX+Math.cos(a)*.29,SY+.18,TZ+Math.sin(a)*.29],[TXX+Math.cos(a)*(.30+l*.5),SY+.07,TZ+Math.sin(a)*(.30+l*.5)]],.085),VO());
const BR=new THREE.CatmullRomCurve3([[1.0,4.95,-.12],[.45,5.14,.22],[-.2,5.12,.46],[-.9,5.17,.52],[-1.45,5.27,.5]].map(p=>M3(...p))),RB=.062,bra=x=>{let a=0,b=1;for(let i=0;i<22;i++){const m=(a+b)/2;BR.getPointAt(m).x>x?a=m:b=m}return BR.getPointAt(a)};
add(tree,new THREE.TubeGeometry(BR,40,RB,12),VO());add(tree,curve([[.1,5.13,.4],[-.15,5.35,.3],[-.5,5.5,.15]],.030),VO());add(tree,curve([[.98,5.7,-.1],[.6,5.95,.1],[.1,6.1,.2]],.05),VO());
for(let i=0;i<13;i++)add(tree,sp(.42+.16*hsh(i),1,.8,.9,14),mat('la',i%2?0x74b45f:0x5f9f4f),-.55+2.1*hsh(i*3),6.35+.5*hsh(i*5),-.45+.5*hsh(i*7));
const SX=[-.92,-.76,-.60],HATCH=-.76,cuts=SX.map(x=>{const p=bra(x);return add(S,sp(1,.052,.016,.012,16),mat('hang',0x4a2c1a),p.x,p.y-.006,p.z+RB-.003,0,0,.05,null)});
// rễ: R1 nhỏ thò vô phòng đầu (tươi rồi quắt), R2 to ở phòng sau
const UP=Math.PI/2;
const RE=()=>mat('vocay',0xc99a66),FR=Z1+.004;
add(tree,curve([[.86,SY+.10,.42],[.84,SY+.05,.80],[.80,2.86,FR],[.74,2.52,FR],[.46,2.20,FR],[.10,2.06,FR-.02],[-.02,2.04,FR-.06]],.036,40),RE());
const R1P=[[-.01,2.04,FR-.06],[-.045,2.00,.78],[-.085,1.93,.74],[-.120,1.825,.72]],rt=add(S,curve(R1P,.032),RE()),rd=add(S,curve([[-.01,2.04,FR-.06],[-.030,2.01,.78],[-.075,1.955,.75],[-.070,1.915,.735],[-.112,1.875,.73],[-.115,1.835,.72]],.016,36),mat('vocay',0xbfa27c)),R1=new THREE.CatmullRomCurve3([[.70,2.45,FR+.03],[.46,2.20,FR+.03],[.10,2.06,FR+.02],...R1P.slice(1)].map(p=>M3(...p)));
add(tree,curve([[1.12,SY+.10,.42],[1.14,SY+.05,.80],[1.17,2.80,FR],[1.20,2.20,FR],[1.06,1.62,FR],[.76,1.22,FR],[.52,1.12,FR-.03],[.41,1.04,.76],[.335,.93,.72]],.070,50),mat('vocay',0xb98755));
for(const[p,r]of[[[[1.05,1.62,FR],[.80,1.48,FR],[.66,1.52,FR]],.025],[[[1.20,2.2,FR],[1.38,2.0,FR],[1.46,1.7,FR]],.03],[[[.72,2.48,FR],[.60,2.38,FR],[.56,2.44,FR]],.014],[[[.80,1.25,FR],[.92,.95,FR],[.86,.7,FR]],.028]])add(tree,curve(p,r),RE());
add(tree,sp(.070,.7,1,1),mat('vocay',0xb98755),.335,.93,.72,0,0,0,null);const tip=add(S,sp(.032,.8,1,1),RE(),-.120,1.825,.72,0,0,0,null);
const dew=Array.from({length:12},(_,i)=>add(S,sp(.028+.014*hsh(i),1,.8,1,14),mat('nuoc',0xa8dcf2),-1.45+hsh(i*13)*2.7,SY+.11,.0+hsh(i*17)*.8,0,0,0,null));
// ===== nắp đất che chỗ chưa đào
const plugs=[],plug=(g,F,x,y,k)=>{for(const l of contour(F)){const m=add(S,T(new THREE.ExtrudeGeometry(new THREE.Shape(l.map(p=>new THREE.Vector2(...p))),{depth:TH-.004,bevelEnabled:false}),-x,-y,0),dat(),x,y,Z1-TH+.008,0,0,0,null);m.g=g;m.k=k;plugs.push(m)}};
// mỗi khúc hầm một nắp vừa khít, hầm đi từ phòng nào thì không lấn vô phòng đó
for(const k in TN){const n={s:13,a:9,b:19,f:6}[k],c=CH[{a:'c1',b:'c2',f:'c3'}[k]];for(let i=0;i<n;i++){const u=i/(n-1),p=CV[k].getPointAt(u);plug(k,(x,y)=>Math.max(way(x,y,k)-.022,Math.hypot(x-p.x,y-p.y)-TK[k]-.030,c?-el(x,y,c)-.004-.006*Math.sin(x*19+y*11):-9),p.x,p.y,u)}}
for(const c in CH)plug(c,(x,y)=>el(x,y,CH[c])-.022,CH[c][0],CH[c][1],0);
const dig=(g,u)=>plugs.forEach(m=>{if(m.g!==g)return;if(m.g[0]==='c'){m.visible=u<1;m.position.z=Z1-TH+.010-u*(TH+.01);return}const s=1-sm(m.k*.93,m.k*.93+.07,u);m.visible=s>.5});
const lid=(x,w)=>bx(S,w,.10,TH+.02,mat('co',0x7fb35a),x,SY+.045,Z1-TH/2,.012,null),lidS=lid(EX,.13),lidB=lid(BX,.28);
// ===== ve non: đầu hướng +x, chân chạm y=0. Dựng một lần cho cả con rời từng phần lẫn đàn
const tube=(p,r,n=8)=>curve(p,r,n,7);
const LEG=(ph,s,i,w=1)=>{const f=((i+(s>0?0:1))%2?1:-1)*ph*.12,x=.24-i*.17,dx=[.30,-.02,-.30][i];return[tube([[x,.30,s*.10],[x+dx*.45+f*.4,.46,s*.34*w],[x+dx+f,.24,s*.48*w]],.032),tube([[x+dx+f,.25,s*.48*w],[x+dx*1.25+f*1.2,.08,s*.54*w],[x+dx*1.5+f*1.3,.012,s*.58*w]],.021)]};
const larva=a=>{for(let i=0;i<6;i++)a('ab',T(sp([.26,.29,.28,.24,.18,.10][i],.62,.95,1,22),-.06-i*.125,.37-[0,0,.01,.03,.06,.09][i],0),i%2?1:0);
 a('b',T(sp(.29,1.05,.95,.95,24),.10,.42,0),0);a('b',T(sp(.27,.62,.95,1.05,24),.32,.41,0),4);for(const s of[1,-1])a('b',T(sp(.25,1,.44,.12,16),-.10,.42,s*.27,0,0,-.25),1);
 a('hd',T(sp(.20,.85,.95,1.25),.52,.38,0),0);a('hd',T(sp(.115,.9,1.05,.9),.65,.34,0),4);for(const s of[1,-1]){a('hd',T(sp(.072),.55,.44,s*.215),3);a('hd',tube([[.66,.46,s*.08],[.76,.56,s*.12],[.84,.55,s*.14]],.012),2)}a('bk',T(cap(.024,.42),.62,.02,0),5);
 for(const s of[1,-1]){const k='f'+s;a(k,T(sp(.115,1.5,1.05,.62),.49,.27,s*.21),1);a(k,tube([[.58,.29,s*.22],[.74,.32,s*.22],[.83,.17,s*.21]],.050),2);for(let i=0;i<3;i++)a(k,T(new THREE.ConeGeometry(.030,.10,8),.44+i*.07,.155,s*.21,Math.PI,0,0),2);for(const ph of[-1,1])for(let i=1;i<3;i++)LEG(ph,s,i).forEach(g=>a(ph<0?'l0':'l1',g,2))}};
const PIV={b:[0,0,0],ab:[0,.38,0],hd:[.42,.40,0],bk:[.62,.24,0],'f1':[.38,.32,.2],'f-1':[.38,.32,-.2],l0:[0,0,0],l1:[0,0,0],w1:[.26,.60,.19],'w-1':[.26,.60,-.19]};
const bare=g=>{g.deleteAttribute('uv');return g.index?g.toNonIndexed():g};
const body=(f,pal,skip=[])=>{const g=grp(),P={};f((k,q,c)=>{if(!skip.includes(k))((P[k]??={})[c]??=[]).push(bare(q))});for(const k in P){const h=g[k]=grp(k==='bk'?g.hd||g:g),v=PIV[k],w=k==='bk'?PIV.hd:[0,0,0];h.position.set(v[0]-w[0],v[1]-w[1],v[2]-w[2]);for(const c in P[k])add(h,mergeGeometries(P[k][c]),typeof pal[c]==='number'?mat(c==='2'?'chan':'kien',pal[c]):pal[c],-v[0],-v[1],-v[2],0,0,0,O2)}return g};
const flat=(f,pal,skip)=>{const P=[];f((k,q,c)=>{if(k[0]==='f'){const v=PIV[k];T(q,-v[0],-v[1],-v[2]);q.scale(1.3,1.3,1.3);T(q,...v,0,0,-.42)}if(!skip.includes(k))P.push(col(bare(q),pal[c]))});return mergeGeometries(P)};
const NC=[0xd8a467,0xb27c45,0x96622f,0x2a1410,0xe9c48c,0xc07a30],ny=body(larva,NC);
// ===== ve trưởng thành: cánh gấp mái nhà, w1 và w-1 căng dần ra được
const adult=a=>{for(let i=0;i<6;i++)a('b',T(sp([.26,.28,.26,.22,.17,.10][i],.62,.95,1,22),-.10-i*.13,.38-.012*i,0),i%2?1:0);a('b',T(sp(.30,1.15,.9,1,24),.14,.42,0),0);a('b',T(sp(.29,.5,.9,1.12,24),.36,.42,0),1);a('b',T(sp(.21,.6,.85,1.6),.53,.41,0),0);a('b',T(sp(.13),.62,.35,0),1);
 for(const s of[1,-1]){a('b',T(sp(.085),.56,.46,s*.33),3);const k='w'+s;a(k,T(sp(1,.70,.012,.25,24),-.40,.60,s*.24),4);for(let i=0;i<4;i++){const d=(i-1.5)*.105,h=.66*Math.sqrt(1-d*d/.0625);a(k,tube([[-.40+h,.608,s*(.24+d*.55)],[-.40,.610,s*(.24+d)],[-.40-h*.94,.608,s*(.24+d*.8)]],.007,12),2)}a(k,tube([.02,.3,.7,1.1,1.6,2.1,2.6,3.0].map(w=>[-.40+.70*Math.cos(w),.606,s*(.24-.25*Math.sin(w))]),.013,24),2);for(let i=0;i<3;i++)LEG(1,s,i).forEach(g=>a('l1',g,2))}};
const WM=c=>mat('canhtrong',c),aw=body(adult,[0xf3f5e2,0xdfe9c6,0xdfe6c0,0xb8423a,WM(0xd9efce)]),ab=body(adult,[0x40352b,0x8c6b3c,0x4a3a2a,0xb03a2e,WM(0xeaf4ff)]);
const ovi=add(S,T(new THREE.ConeGeometry(.013,1,12),0,.5,0),mat('chan',0x2a1c12),0,0,0,0,0,0,O2);
// đàn
const sw=[],one=(g,n,k,c)=>{const s=new Swarm(g,n);s.a.material.name=k;if(c)s.a.material.color.set(c);sw.push(s);return s};
const SH=one(flat(larva,[0xe0a04e,0xc98338,0xb87430,0x9c5c22,0xefbf74],['l0','bk']),7,'xac'),NM=one(flat(larva,[0xe6b67c,0xc48f55,0xa8733d,0x3a2418,0xf0cf9c],['l0','bk']),3,'gian'),AD=one(flat(adult,[0x40352b,0x8c6b3c,0x4a3a2a,0xb03a2e,0xaebfc4],[]),9,'gian');
const PL=one(col(sp(1,1,.9,1,10),0xffffff),90,'vien',0xa86f3d),MD=one(col(sp(1,1.5,.42,3.6,14),0xffffff),30,'bun',0x7a4a28),EG=one(col(sp(1,1.9,.8,.8,14),0xfff8e2),16,'trung'),FZ=one(col(sp(1,1,1,1,10),0xffffff),40,'trung'),LF=one(col(T(sp(1,1,.05,.42,14),1,0,0),0xffffff),84,'gian');
const wall=add(S,sp(1,1,1,1,30),mat('bun',0x8a5733),CH.c1[0],CH.c1[1],Z1-TH+.004,0,0,0,null);
const ring=Array.from({length:8},(_,i)=>{const P=[];for(let q=0;q<13;q++){const w=-UP+.62+(q+.5*(i%2))/12.5*(Math.PI*2-1.24),R=.150-.004*i+.010*hsh(i*13+q);P.push(T(sp(.047+.008*hsh(i*7+q),1.15,.80,1.1,12),Math.cos(w)*R,.008*(hsh(q+i*3)-.5),-Math.sin(w)*R,0,hsh(q)*3,0))}const g=mergeGeometries(P);return add(S,g,mat('bun',i%2?0x86532e:0x7a4a28),BX+.006*Math.sin(i*2),SY+.100+i*.064,.66,0,0,0,O2)});
const drops=Array.from({length:16},()=>add(S,sp(.024,1,1.15,1,14),mat('nuoc',0x9fd8f0),0,0,0,0,0,0,null)),rainG=Array.from({length:50},()=>add(S,cap(.006,.17),mat('nuoc',0xa8dcf2),0,0,0,0,0,0,null));
const rach=add(S,sp(1,.34,.020,.030,16),mat('hang',0x3a2114),0,0,0,0,0,0,null);
const stem=add(S,T(cy(.020,1,.028,14),0,.5,0),mat('vai',0xf3e3c0),0,0,0,0,0,0,O2),club=add(S,sp(.060,1,2.0,1,18),mat('son',0xe8823c),0,0,0,0,0,0,O2);
const dyn=[lidS,lidB,tip,rt,rd,...dew,...plugs,ny,aw,ab,ovi,...cuts,wall,...ring,...drops,...rainG,rach,stem,club];
// ===== chuyển động
const light=k=>{hemi.intensity=mix(.70,2.05,k);sun.intensity=mix(.35,1.7,k);S.background.set(0x4b5a86).lerp(new THREE.Color(0xf6e8d2),k)};
const GY=SY+.095;
const put=(g,x,y,z,s,o)=>{g.visible=true;g.position.set(x,y,z);g.scale.setScalar(s);g.rotation.set(o.rx||0,o.ry||0,o.rz||0,'YXZ')};
const nymph=(t,x,y,z,s,o={})=>{put(ny,x,y+(o.go?.012*s*Math.abs(Math.sin(t*o.go*3)):0),z,s,o);const st=o.go?Math.floor(t*o.go)&1:0,d=o.dig||0;ny.l0.visible=!st;ny.l1.visible=!!st;const f=(o.fat||0)+.03*Math.sin(t*2.4);ny.ab.scale.set(1+.10*f,1+.30*f,1+.30*f);ny.ab.rotation.z=o.gz||0;ny.hd.rotation.set(0,o.hy||0,(o.hz||0)+.04*Math.sin(t*2));ny.bk.rotation.z=o.bk||-.6;for(const q of[1,-1]){const w=t*9+(q>0?0:2.4);ny['f'+q].scale.setScalar(1.3);const fold=sm(0,1.6,o.bk||0);ny['f'+q].rotation.set(0,0,fold>0?mix(.05,-.62,fold):o.hold?-.42*o.hold:d?.15+.62*d*Math.sin(w):.05*Math.sin(t*2+q))}};
const cicada=(g,x,y,z,s,o={})=>{put(g,x,y,z,s,o);const k=o.w??1;for(const q of[1,-1]){const w=g['w'+q];w.scale.set(mix(.26,1,k),1,mix(.42,1,k));w.rotation.set(q*(1.02+(o.sing?.05*Math.sin(o.sing*60):0)),0,mix(-.35,.0,k))}};
// đi theo đường hầm k tại u; fl: bụng hướng sang trái
const ride=(k,u,s,fl)=>{const p=CV[k].getPointAt(cl(u)),a=CV[k].getPointAt(cl(u-.03)),b=CV[k].getPointAt(cl(u+.03)),dx=b.x-a.x,dy=b.y-a.y,rz=fl?Math.atan2(dy,-dx):Math.atan2(dy,dx),q=.36*s;return{x:p.x-(fl?1:-1)*Math.sin(rz)*q,y:p.y-Math.cos(rz)*q,rz,ry:fl?Math.PI:0}};
const crawl=(t,k,u,s,fl,o={})=>{const r=ride(k,u,s,fl);nymph(t,r.x,r.y,DZ+.08,s,{...o,rz:r.rz,ry:r.ry});return r};
const flo=(c,x,k=.90)=>{const[a,b,rx,ry]=CH[c],q=cl((x-a)/rx,-.97,.97);return b-ry*k*Math.sqrt(1-q*q)};
const fill=(k,u1,n=20)=>{for(let i=0;i<n;i++){const u=(i+.5)/n;if(u>u1)break;const p=CV[k].getPointAt(u);for(let j=0;j<3;j++)PL.put(p.x+(hsh(i*3+j)-.5)*TK[k]*1.1,Math.min(SY-.02,p.y+(hsh(i*5+j)-.5)*TK[k]*1.1),Z1-.10+.07*(hsh(i*7+j)),TK[k]*.62,0,i,j)}};
const mud=(n,t)=>{wall.visible=n>.45;wall.scale.set(CH.c1[2]*.99,CH.c1[3]*.98,.012);for(let i=0;i<28;i++){const s=cl(n*28-i);if(s<=0)break;const a=-UP+(i%2?1:-1)*Math.PI*Math.ceil(i/2)/14,c=Math.cos(a),q=Math.sin(a);MD.put(CH.c1[0]+CH.c1[2]*.965*c,CH.c1[1]+CH.c1[3]*.955*q,Z1-TH/2-.01,.050*s,0,0,Math.atan2(-c*CH.c1[3]*c-0,1)*0+Math.atan2(CH.c1[3]*c,-CH.c1[2]*q))}};
const leaves=(t,o={})=>{const a=o.fall||0;for(let i=0;i<34;i++){const gz=a?sm(a*.75-.02,a*.75+.10,hsh(i*17)):1;if(gz<=.01)continue;const p=BR.getPointAt(.12+.86*hsh(i*3)),y=i%2?1:-1;if(o.sit&&y>0&&[.45,-.15,-.75].some(q=>Math.abs(p.x-q)<.24))continue;if(p.x>.62||Math.abs(p.x-HATCH)<.30&&y>0&&i%3)continue;const c=new THREE.Color(0x6fb35a).lerp(new THREE.Color(i%3?0xe0913a:0xd8b13e),o.aut||0).multiplyScalar(.85+.3*hsh(i));LF.put(p.x,p.y+.05*y*(y>0?1:.3),p.z-.03-.06*hsh(i),(.115+.05*hsh(i*5))*gz,.5*(hsh(i)-.5),hsh(i*7)*6.28,y*(.35+.4*hsh(i*11))+.05*Math.sin(t*1.6+i),c)}
 if(a>.05)for(let i=0;i<16*cl(a*1.7);i++){const v=(t*.17+hsh(i*5))%1,x=-1.4+1.6*hsh(i)+.16*Math.sin(t*1.7+i*2);LF.put(x,mix(5.9,SY+.13,cl(v*1.25)),-.2+.9*hsh(i*3),.12,v<.8?.7*Math.sin(t*2+i):0,i+(v<.8?t:0),v<.8?.6*Math.sin(t*2.3+i):0,new THREE.Color(i%2?0xe0913a:0xd8b13e))}};
const rain=(t,k)=>rainG.forEach((r,i)=>{if(hsh(i*3)>k)return;r.visible=true;const u=(t*1.9+hsh(i*7))%1;r.position.set(-1.7+hsh(i)*3.3,mix(6.2,SY+.12,u),-.7+hsh(i*11)*1.5)});
const eggs=(t,n=3)=>cuts.forEach((c,i)=>{const s=cl(n-i);c.visible=s>0;if(s<=0)return;c.scale.set(Math.max(.01,s),1,1);for(let j=0;j<3;j++){const e=cl(s*3-j);if(e>0)EG.put(c.position.x+(j-1)*.030,c.position.y+.004*(j%2),c.position.z+.006,.0125*e,0,.25*(j-1),.35)}});
const waves=(p,t,k)=>{if(k<=0)return;const[x,y]=proj(...p);X.save();X.strokeStyle='#ffd45e';X.lineCap='round';for(let i=0;i<3;i++){const v=(t*1.6+i/3)%1;X.globalAlpha=k*(1-v);X.lineWidth=12-4*v;for(const d of[0,Math.PI]){X.beginPath();X.arc(x,y,90+170*v,d-.55,d+.55);X.stroke()}}X.restore()};
const slit=(x,y,z,s,q)=>{rach.visible=true;rach.scale.set(s*q,s*1.2,s*1.2);rach.position.set(x-.605*s,y+.13*s,z+.215*s);rach.quaternion.setFromAxisAngle(M3(0,0,1),UP).multiply(new THREE.Quaternion().setFromAxisAngle(M3(1,0,0),.86))};
const shell=(y,s=.34)=>(slit(tx(y)+.05*s,y,TZ+.02,s,1.15),0)||SH.put(tx(y)+.05*s,y,TZ,s,0,0,UP),WIDE=[[.95,3.95,12.2],[-.02,3.2,0]],EGG=[[-.64,5.21,2.02],[-.76,5.07,.52]],PY=4.42,TS=.34;
// chỗ con mới lột lúc đã ngửa ra hết (cuối câu 11, đầu câu 12)
const OUT=(()=>{const th=UP+1.05*Math.sin(Math.PI*.62),as=.35,px=tx(PY)-.62*TS,py=PY+.12*TS,lx=-.70*as,ly=.36*as;return[px-(Math.cos(th)*lx-Math.sin(th)*ly),py-(Math.sin(th)*lx+Math.cos(th)*ly),th]})();
const twig=(t,u,s=.052)=>{const p=bra(HATCH);nymph(t,mix(p.x-.02,p.x+.02,u),p.y-.02+.0*u,p.z+RB+.012*u,s*mix(.55,1,u),{rz:.35+.10*Math.sin(t*5)*(u<1?1:.4),ry:-.35,dig:.35*(u<1?1:.2)})};

run(t=>{dyn.forEach(o=>o.visible=false);puffReset();sw.forEach(s=>s.begin());let ui=()=>{};light(1);
  let n=TM.lines.length;while(n>1&&t<T0(n)-.12)n--;const a=T0(n)-.12,b=TE(n),k=lin(a,b,t);
  // đã đào tới đâu: mặc định theo số câu, câu nào đang đào thì tự đặt lại
  dig('s',n<2?0:n===2?.80:1);dig('c1',n>4?1:0);dig('a',n>7?1:0);dig('c2',n>7?1:0);dig('b',n>9?1:0);dig('c3',n>8?1:0);dig('f',n>8?1:0);rt.visible=n<7;rd.visible=n>=7;tip.visible=rt.visible;
  if(n<13)leaves(t,{sit:n===2});if(n>1&&n<4)lidS.visible=true;if(n>=4){lidS.visible=true}if(n<10)lidB.visible=true;
  if(n>=4&&n<12)fill('s',1);if(n>5)mud(1,t);if(n>8&&n<11)fill('a',1);
  if(n>6&&n<14)[-.69,-.595,-.49,-.375].forEach((x,i)=>SH.put(x,flo('c1',x),DZ-.13+.02*i,.083+.009*i,0,0,0));
  if(n===1){const r=WD(1,'rớt')-.15,g=WD(1,'đất')-.05,c=WD(1,'chui')-.15,d=WD(1,'biến')-.2;eggs(t);dew.forEach(q=>q.visible=true);lidS.visible=false;const p0=bra(HATCH);
    dig('s',.80*sm(c-.35,d,t));
    if(t<r)twig(t,sm(a-.2,a+.7,t));else if(t<g){const u=lin(r,g,t);nymph(t,mix(p0.x,-.52,u),mix(p0.y-.02,GY,u*u),mix(p0.z+RB,.66,u),mix(.052,.085,u),{ry:-.35+(Math.PI+.35)*sm(.3,1,u),rz:(.35+6.283)*(1-u),dig:.5})}
    else{const w=sm(g+.15,c,t),q=sm(c,d+.25,t);if(q<=0)nymph(t,mix(-.52,EX+.075,w),GY,.66,.085,{ry:Math.PI,go:w>0&&w<1?12:0});else if(q<1){const e=ride('s',mix(.0,.42,q),.085,false),j=sm(0,.18,q);nymph(t,mix(EX+.075,e.x,j),mix(GY,e.y,j)+.05*Math.sin(Math.PI*j),.68,.085,{ry:Math.PI*(1-j),rz:e.rz*j,go:14})}}
    if(t>g&&t<g+.5)for(let j=0;j<3;j++)puff(-.52+(j-1)*.05,GY+.03,.70,.04+.10*(t-g),.5*(1-(t-g)/.5),0xb98a5e);
    if(t<r)C(EGG[0],EGG[1],EGG[0],EGG[1],0,28);else if(t<d)C(EGG[0],EGG[1],[-.50,3.66,2.55],[-.64,3.02,.66],sm(r,g+.1,t),28);else C([-.50,3.66,2.55],[-.64,3.02,.66],WIDE[0],WIDE[1],sm(d,d+1.0,t),28);
    ui=()=>{const p=bra(HATCH);tag('Nhỏ hơn hạt gạo',[p.x+.02,p.y+.03,p.z+RB+.03],120,-330,pop(WD(1,'nhỏ')-.1,t)*(1-sm(r-.2,r,t)),{bg:'#ffd45e',s:48});pill('Mấy năm sau vẫn im re',W/2,190,pop(d+.9,t),{s:50,bg:'#ffd45e'})}}
  else if(n===2){const m=WD(2,'mà')-.1,d=WD(2,'câm')-.2;const v=1-sm(m-.1,m+.25,t);if(t<m+.9)cicada(ab,tx(4.2),4.2,TZ+.05,.42,{rz:UP,sing:v>0?t:0});if(t<m+.9)for(let i=1;i<4;i++)AD.put(i<2?tx(4.7):bra(.35-.55*(i-2)).x,i<2?3.62+1.1*i:bra(.35-.55*(i-2)).y+RB,i<2?TZ+.22:bra(.35-.55*(i-2)).z,.20,0,0,i<2?UP:0);
    fill('s',.46);crawl(t,'s',.60,.125,false,{hz:.10*Math.sin(t*1.5)});light(mix(1,.74,sm(m,d,t)));
    if(t<m)C([.30,4.45,4.0],[.52,4.12,0],[.32,4.45,3.7],[.55,4.12,0],lin(a,m,t),28);else C([.32,4.45,3.7],[.55,4.12,0],[-.42,2.62,2.7],[-.66,2.42,.7],sm(m,d+.3,t),28);ui=()=>waves([tx(4.2)-.10,4.12,TZ+.1],t,v*pop(a+.1,t))}
  else if(n===3){const w=WD(3,'cánh')-.1,c=WD(3,'càng')-.1,g=WD(3,'cào')-.1,v=WD(3,'vo')-.1,e=WD(3,'đẩy')-.1,l=WD(3,'lấp')-.1;const u=mix(.60,.86,sm(g,b,t));light(mix(.74,.86,sm(a,a+.6,t)));dig('s',Math.max(.80,u+.24));fill('s',mix(.46,.72,sm(l,b,t)));
    const r=crawl(t,'s',u,.135,false,{dig:t>g?1:t>c?.55:.05,go:t>g?6:0,hz:.05});
    if(t>v)for(let i=0;i<4;i++){const q=((t-v)*.75+i/4)%1;if(t-v<i/4/.75)continue;const p=CV.s.getPointAt(cl(mix(u+.10,u-.17,q)));PL.put(p.x+.02*Math.sin(i*3),p.y-.030,DZ+.20,.024*Math.min(1,q*5),t*5,0,0)}
    if(t>g)for(let i=0;i<3;i++){const q=(t*2.2+i/3)%1,p=CV.s.getPointAt(cl(u+.17));puff(p.x+(i-1)*.03,p.y+.03*q,DZ+.12,.03+.05*q,.5*(1-q),0xb98a5e)}
    C([-.42,2.62,2.7],[-.66,2.42,.7],[-.40,2.50,2.35],[-.58,2.29,.7],sm(a,g,t),28);ui=()=>ny.updateMatrixWorld(true);const j3=ny.f1.localToWorld(M3(.40,-.02,0));tag('Càng trước',[j3.x,j3.y,j3.z],170,-430,pop(c,t)*(1-sm(v+.6,v+.8,t)),{bg:'#ffd45e',s:52})}
  else if(n===4){const m=WD(4,'mò')-.2,r=WD(4,'rễ')-.1,h=WD(4,'cắm')-.15,f=WD(4,'nhách')-.1,g=WD(4,'gần')-.1;light(.72);dig('c1',sm(a,m+.2,t));const u=sm(m-.2,r+.25,t),s=.165,x=mix(-.62,-.285,u),dr=WD(4,'hút');{const w=sm(m-.35,m+.25,t),q=ride('s',mix(.86,1,lin(a,m-.1,t)),.15,false);if(w<1)nymph(t,mix(q.x,x,w),mix(q.y,flo('c1',x),w),mix(DZ+.08,DZ,w),mix(.135,s,sm(a,m,t)),{rz:q.rz*(1-w),dig:w<.5?1:0,go:7});else nymph(t,x,flo('c1',x),DZ,s,{go:u>0&&u<1?9:0,hz:.18*sm(r,h,t),bk:mix(-.6,1.75,sm(h-.1,h+.25,t)),fat:.5*sm(dr,b,t)})}
    if(t>dr-.2)for(let i=0;i<7;i++){const q=((t-dr)*.30+i/7)%1,p=R1.getPointAt(cl(q)),d=drops[i];d.visible=true;d.position.copy(p);d.scale.setScalar(.62*Math.min(1,q*6))}
    C([-.40,2.50,2.35],[-.58,2.29,.7],[-.14,2.18,2.95],[-.27,1.93,.7],sm(a,m+.4,t),28);ui=()=>{tag('Rễ cây',[-.085,1.89,.79],-60,-430,pop(r,t)*(1-sm(g-.2,g,t)),{bg:'#ffd45e',s:52});tag('Gần như nước lã',[-.085,1.89,.79],-140,-430,pop(g,t),{bg:'#bfe6f7',s:50})}}
  else if(n===5){const p=WD(5,'uống',1)-.1,e=WD(5,'tè')-.15,l=WD(5,'trét')-.25,h=WD(5,'thành')-.1,o=WD(5,'nước',1)-.5;light(.74);const s=.165,tn=sm(l-.45,l-.05,t),wk=t>l&&t<h,hv=t<l?0:Math.min(1,(t-l)*3)*(1-sm(h-.4,h,t)),x=mix(mix(-.285,-.42,sm(e-.4,e,t))+.10*hv*Math.sin((t-l)*2.3),-.36,sm(b-1.1,b-.3,t)),bz=mix(0,1,sm(a,e,t))*(1-sm(e,l,t));
    nymph(t,x,flo('c1',x),DZ,s,{ry:Math.PI*tn*(1-sm(b-.9,b-.3,t))*(1-hv*sm(-.35,.35,Math.cos((t-l)*2.3))),fat:.35+.75*bz,bk:mix(1.75,-.6,sm(e-.7,e-.35,t)),hz:.18*(1-sm(e-.7,e-.35,t)),gz:-.25*sm(e-.1,e+.1,t)*(1-sm(l-.2,l,t)),dig:wk?.9:0,go:wk?7:0});
    if(t>e&&t<l+.5)for(let i=0;i<4;i++){const q=((t-e)*1.5+i/4)%1,d=drops[i];if((t-e)*1.5<i/4)continue;d.visible=true;d.scale.setScalar(.62);d.position.set(x-s*.72-.22*q,flo('c1',x)+s*.42+.10*q-.19*q*q,DZ+.05)}
    mud(sm(l,h+.2,t),t);if(t>o)for(let i=0;i<8;i++){const q=((t-o)*.62+i/8)%1;if((t-o)*.62<i/8*.4)continue;const w=i%2?1:-1,d=drops[8+i%8],A=UP-w*mix(.0,2.0,sm(.35,1,q)),R=q<.35?mix(2.0,1.24,q/.35):1.24;d.visible=true;d.scale.setScalar(.75*Math.min(1,q*8)*(1-sm(.92,1,q)));d.position.set(CH.c1[0]+CH.c1[2]*R*Math.cos(A),CH.c1[1]+CH.c1[3]*R*Math.sin(A)*1.06,Z1+.02)}
    C([-.14,2.18,2.95],[-.27,1.93,.7],[-.28,2.24,3.15],[-.43,1.93,.7],sm(a,e+.1,t),28);ui=()=>{pill('Tè',...proj(x-.13,1.97,DZ),pop(e,t)*(1-sm(l-.1,l+.1,t)),{s:54,bg:'#bfe6f7'});tag('Vách láng o',[CH.c1[0]+.20,CH.c1[1]+.17,Z1-.2],60,-330,pop(h,t)*(1-sm(o-.1,o+.1,t)),{bg:'#ffd45e',s:50})}}
  else if(n===6){const c=WD(6,'chật')-.2,e=WD(6,'nứt')-.1,o=WD(6,'chui')-.1,y=WD(6,'năm')-.2,q=WD(6,'bốn')-.2;light(.76);const T_=[o,y+.1,mix(y+.1,q+.2,.5),q+.2],m=T_.filter(z=>t>=z).length,z=m?T_[m-1]:0,u=m?sm(z,z+.45,t):1,s0=.165+.018*Math.max(0,m-1),s=.165+.018*m,x1=-.36,XS=[-.71,-.615,-.51,-.395];
    for(let i=0;i<m;i++){const v=i===m-1?sm(z+.35,z+.65,t):1,h=.165+.018*i;SH.put(mix(x1-.03,XS[i]+.02,v),flo('c1',mix(x1-.03,XS[i]+.02,v)),mix(DZ-.02,DZ-.13+.02*i,v),h*mix(1,.50,v),0,0,0)}
    const sq=t>c&&t<o?.012*Math.sin(t*40):0;nymph(t,x1+sq+(m?.10*(Math.sin(u*Math.PI)):0),flo('c1',x1)+(m?.07*Math.sin(u*Math.PI):0),DZ+.05*(m?1:0),m?mix(s0,s,u):.165,{fat:t>c&&!m?.85:.25,go:u<1?10:0});
    if(t>e&&t<o+.05){rach.visible=true;rach.scale.setScalar(.165*sm(e,e+.3,t));rach.position.set(x1+.02,flo('c1',x1)+.165*.70,DZ+.03);rach.rotation.set(0,0,0)}
    C([-.26,2.24,3.15],[-.40,1.93,.7],[-.28,2.20,3.0],[-.38,1.93,.7],sm(a,e,t),28);ui=()=>{pill('Lột lần '+Math.max(1,m),W/2,430,pop(o+.1,t)*(m?mix(.8,1,Math.min(1,(t-z)*5)):0),{s:58,bg:'#ffd45e'});timeTag('Năm này qua năm khác',y,b,t)}}
  else if(n===7){const c=WD(7,'quắt')-.2,g=WD(7,'giọt')-.2,l=WD(7,'bỏ')-.1,e=WD(7,'đào')-.1,m=WD(7,'mò')-.1,r=WD(7,'rễ',1)-.1;light(mix(.80,.70,sm(l,e,t)));rt.visible=t<c+.4;if(t>c&&t<c+.9)for(let i=0;i<4;i++)puff(-.08+.02*i,1.90+.04*i,.80,.05+.10*(t-c),.6*(1-(t-c)/.9),0xc9a27a);rd.visible=!rt.visible;tip.visible=rt.visible;const s=.236,x0=-.36;
    
    const u=sm(l,e,t),d=lin(e-.1,r,t),bl=sm(0,.13,d);dig('a',d<=0?0:cl(d*1.08+.21));dig('c2',sm(r-.5,r+.25,t));
    if(d<=0)nymph(t,mix(x0,-.42,u),flo('c1',mix(x0,-.42,u)),DZ,s,{bk:mix(-.6,1.75,sm(a,a+.4,t))*(1-sm(l-.1,l+.2,t)),hz:t>g-.4&&t<l?.16+.10*Math.sin(t*7):.10,rz:-.6*u,go:u>0&&u<1?8:0});else if(d<1){const q=ride('a',d,s*.97,false);nymph(t,mix(-.42,q.x,bl),mix(flo('c1',-.42),q.y,bl),DZ+.08*bl,s*mix(1,.97,bl),{rz:mix(-.6,q.rz,bl),dig:1,go:8})}else{const v=sm(r,r+.6,t),q=ride('a',1,s*.97,false),f_=sm(0,.55,v);nymph(t,mix(q.x,.03,v),mix(q.y,flo('c2',mix(q.x,.03,v)),f_),mix(DZ+.08,DZ,v),s,{rz:q.rz*(1-f_),go:v<1?9:0,bk:mix(-.6,1.75,sm(r+.5,r+.8,t)),hz:.15*sm(r+.5,r+.8,t)})}
    if(d>0&&d<1)for(let i=0;i<4;i++){const q=(t*2+i/4)%1,p=CV.a.getPointAt(cl(d+.15));puff(p.x+(i-1.5)*.05,p.y+.04*q,DZ+.14,.05+.08*q,.5*(1-q),0xb98a5e)}
    if(t<l)C([-.28,2.20,3.0],[-.38,1.93,.7],[-.16,2.18,2.55],[-.27,1.94,.7],sm(a,c,t),28);else{const q=CV.a.getPointAt(cl(d)),v=sm(l,e+.4,t),z=sm(r-.3,r+.5,t),X_=mix(-.27,mix(q.x+.06,.08,z),v),Y_=mix(1.94,mix(q.y-.10,1.10,z),v);C([X_+.10,Y_+mix(.24,.35,v),mix(2.55,mix(3.0,3.6,z),v)],[X_,Y_,.7],[0,0,1],[0,0,0],0,28)};ui=()=>{timeTag('Mùa khô',a+.05,l-.1,t);tag('Rễ to hơn',[.50,1.13,Z1+.05],-60,-420,pop(r+.2,t),{bg:'#ffd45e',s:50})}}
  else if(n===8){const g=WD(8,'nấm')-.25,e=WD(8,'ăn')-.2,h=WD(8,'đầu')-.25,m=WD(8,'cây')-.2,o=WD(8,'trồi')-.15;light(mix(.76,1,sm(h,o,t)));dig('c3',sm(a-.3,a+.5,t));const s=.205,x=.265,y=flo('c3',x)+.004,w=sm(e,h,t),z=DZ+.02;NM.put(x+(t>g&&t<e+.8?.004*Math.sin(t*38):0),y,z,s*pop(a+.1,t),0,0,0,new THREE.Color(1,1,1).lerp(new THREE.Color(1.15,1.75,1.75),w));
    for(let i=0;i<40;i++){const q=pop(g+.1+i*.047,t,.4);if(q<=0)continue;const A=hsh(i)*6.28,X_=-.62+1.25*hsh(i*3);FZ.put(x+X_*s,y+(.36+.29*Math.sin(A)*(1-.5*Math.abs(X_)))*s,z+.30*s*Math.abs(Math.cos(A)),(.008+.008*hsh(i*5))*q,0,0,0)}
    const H=mix(.02,SY+.46-y-.10,sm(h,o,t)*.70+.30*sm(o-.05,o+.8,t));dig('f',sm(h-.25,o-.35,t));if(t>h){const bx_=x+.62*s;stem.visible=club.visible=true;stem.position.set(bx_+.012,y+.09,z);stem.scale.set(1,H,1);stem.rotation.z=-.012;club.position.set(bx_+.012+.012*H,y+.09+H,z);club.scale.setScalar(mix(.35,1,sm(m,o+.8,t)))}
    C([.55,2.86,2.5],[.32,2.62,.7],[.72,3.28,4.3],[.38,2.86,.65],sm(h-.1,o+.6,t),28);ui=()=>{pill('Dính nấm',W/2,430,pop(g,t)*(1-sm(h-.2,h,t)),{s:54,bg:'#ffb59e'});timeTag('Ít lâu sau',h-.55,o,t)}}
  else if(n===9){const g=WD(9,'lớn')-.2,f=WD(9,'ngón')-.4,e=WD(9,'đào')-.15,r=WD(9,'sát')-.1,d=WD(9,'dừng')-.1;light(mix(.74,.84,sm(e,d,t)));const s=mix(.236,.325,sm(g,f+.3,t)),x=mix(.03,-.05,sm(g,f,t)),u=lin(e,d,t)*.80,tn=sm(e-.5,e,t);dig('b',t<e?0:cl(u+.17));
    if(t<e)nymph(t,x,flo('c2',x),DZ-.03,s,{ry:tn*Math.PI,bk:mix(1.75,-.6,sm(f,e-.4,t)),hz:.12*(1-tn),fat:.35,go:tn>0&&tn<1?9:0});else crawl(t,'b',u,.325*mix(1,.93,sm(0,.1,u)),true,{dig:t<d?1:0,go:t<d?8:0});
    if(t>e&&t<d)for(let i=0;i<4;i++){const q=(t*2+i/4)%1,p=CV.b.getPointAt(cl(u+.14));puff(p.x+(i-1.5)*.05,p.y+.04*q,DZ+.14,.05+.09*q,.5*(1-q),0xb98a5e)}
    if(t<e-.3)C([.18,1.45,3.6],[.08,1.10,.7],[.06,1.32,3.1],[-.0,1.04,.7],sm(a,f,t),28);else{const q=CV.b.getPointAt(u),v=sm(e-.3,e+.9,t),z=sm(r-.2,b,t),X_=mix(0,mix(q.x+.22,-.84,z),v),Y_=mix(1.04,mix(q.y-.05,2.18,z),v);C([X_+.06,Y_+.28,mix(3.1,mix(3.9,5.6,z),v)],[X_,Y_,.7-.1*z],[X_+.06,Y_+.28,1],[X_,Y_,.7],0,28)};ui=()=>tag('Bằng đốt ngón tay',[x+.02,flo('c2',0)+.24,DZ+.05],20,-430,pop(f,t)*(1-sm(e-.4,e-.2,t)),{bg:'#ffd45e',s:50})}
  else if(n===10){const r=WD(10,'ướt')-.3,g=WD(10,'đắp')-.15,h=WD(10,'ống',1)-.1,w=WD(10,'nằm')-.1;light(mix(.84,.66,sm(a,g,t)));dew.forEach((q,i)=>{const v=pop(r+i*.06,t,.3);q.visible=v>0;q.scale.setScalar(Math.max(.01,v))});if(t<g){lidB.visible=true}rain(t,(1-sm(g-.1,g+.4,t))*.8);
    const up=t>g&&t<w,u=t<g?.80:up?.86+.05*Math.sin((t-g)*4.5):mix(.90,.84,sm(w,w+.6,t));if(t<w)crawl(t,'b',u,.302,true,{dig:up?.9:0,go:up?6:0});else{const v=sm(w,w+.7,t),q=ride('b',.86+.05*Math.sin((w-g)*4.5),.302,true);nymph(t,mix(q.x,BX+.105,v),mix(q.y,SY+.27,v),mix(DZ+.08,.68,v),.302,{ry:Math.PI*(1-v),rz:mix(q.rz,UP,v),go:v<1?9:0,hz:.10*Math.sin(t*1.5)})}
    ring.forEach((q,i)=>{const v=pop(g+.15+i*(h+.35-g)/8,t,.3);q.visible=v>0;q.scale.set(Math.max(.01,v),Math.max(.01,v),Math.max(.01,v))});
    C([-.78,2.46,5.6],[-.84,2.18,.6],[-.80,3.50,4.1],[-1.0,2.86,.65],sm(a,g+.2,t),28);ui=()=>tag('Ống bùn',[BX+.12,SY+.40,.78],250,-190,pop(h,t),{bg:'#ffd45e',s:52})}
  else if(n===11){const o=a+.35,l=WD(11,'leo')-.2,g=WD(11,'bấu')-.1,e=WD(11,'nứt')-.15,w=WD(11,'trắng')-.35;light(mix(.66,.16,sm(a,l,t)));ring.forEach(q=>{q.visible=true;q.scale.setScalar(1)});dew.forEach(q=>{q.visible=true;q.scale.setScalar(1)});const top=SY+.62,s=TS;
    if(t<e+.05||t<w){if(t<o+.45){const v=sm(o-.3,o+.45,t),r=0;nymph(t,mix(BX+.105,BX+.13,v),mix(SY+.27,top-.02,v),mix(.68,.66,v),mix(.302,s,v),{rz:UP,go:12})}
      else if(t<l+.35){const v=lin(o+.45,l+.35,t),j=sm(.12,.52,v),x=mix(BX+.13+.24*sm(0,.30,v),tx(SY+.4)-.12,sm(.34,1,v));nymph(t,x,mix(top-.02+.07*Math.sin(Math.PI*cl(v/.24)),GY,j),mix(.66,TZ+.02,sm(.2,1,v)),s,{rz:v<.32?mix(UP,-1.15,sm(0,.30,v)):mix(-1.15,0,sm(.38,.58,v)),go:13})}
      else{const v=sm(l+.35,g+.2,t),j=sm(0,.12,v),y=mix(GY+.12,PY,v);nymph(t,mix(tx(SY+.4)-.12,tx(y)+.05*s,j),mix(GY,y,j),TZ+.02,s,{rz:UP*j,go:v<1?12:0,hold:v<1?0:1})}
      if(t>e)slit(tx(PY)+.05*s,PY,TZ+.02,s,sm(e,e+.35,t)+.001)}
    else{shell(PY);const q=sm(w,b,t),th=UP+1.05*Math.sin(q*Math.PI*.62),as=mix(.24,.35,sm(0,.7,q)),px=tx(PY)-mix(.40,.62,q)*s,py=PY+mix(-.30,.12,q)*s,lx=-.70*as,ly=.36*as;cicada(aw,px-(Math.cos(th)*lx-Math.sin(th)*ly),py-(Math.sin(th)*lx+Math.cos(th)*ly),TZ+.02,as,{rz:th,w:0});slit(tx(PY)+.05*s,PY,TZ+.02,s,1.15)}
    if(t<l+.3)C([-.80,3.50+.55*sm(a,o-.1,t),4.1],[-1.0,2.86+.55*sm(a,o-.1,t),.65],[.15,4.0,6.4],[-.12,3.42,.2],sm(o+.5,l+.3,t),28);else C([.15,4.0,6.4],[-.12,3.42,.2],[-.30,4.66,3.7],[.42,4.40,TZ],sm(l+.3,g+.4,t),28)}
  else if(n===12){const r=WD(12,'rớt')-.1,p=WD(12,'bơm')-.15,h=WD(12,'treo')-.1,m=WD(12,'sáng')-.35,c=WD(12,'trong')-.2;shell(PY);const s=.35,q=sm(a,a+.7,t),w=sm(p+1.0,h+.9,t),day=sm(m,m+.7,t);light(mix(.16,1,day));const y0=PY-.01,X_=tx(PY)-.60*TS,sway=.05*Math.sin(t*1.7)*(1-w*.5);
    if(t<m+.35)cicada(aw,mix(OUT[0],X_,q),mix(OUT[1],y0,q),TZ+.02,s,{rz:mix(OUT[2],UP+.06,q)+sway*q,w});else cicada(ab,X_,y0,TZ+.02,s,{rz:UP+.06+sway*(1-sm(b-.5,b,t)),w:1});
    if(t<r+.9&&t>r-.1)for(let i=0;i<2;i++){const v=lin(r+i*.3,r+.7+i*.3,t);if(v>0&&v<1)LF.put(tx(PY)-.42+.05*Math.sin(v*9),mix(PY+.05,3.4,v*v),TZ+.1,.07,v*5,1,v*4,new THREE.Color(0x8fae58))}
    C([-.30,4.66,3.7],[.42,4.40,TZ],[-.12,4.62,3.1],[.46,4.38,TZ],sm(a,h,t),28);ui=()=>{timeTag('Sáng hôm sau',m,b+1,t)}}
  else if(n===13){const d=WD(13,'đực')-.35,c=WD(13,'cái')-.35,r=WD(13,'rạch')-.1,v=WD(13,'vài')-.2,e=WD(13,'trứng')-.4;leaves(t,{sit:t<c});shell(PY);const sing=t>d&&t<c;
    if(t<c){{const v=sm(a,a+1.0,t);cicada(ab,mix(tx(PY)-.60*TS,tx(3.78),sm(.35,.9,v)),mix(PY-.01,3.78,v),TZ+mix(.02,.05,v),mix(.35,.40,v),{rz:UP+.06*(1-v),sing:sing?t:0})}for(let i=0;i<3;i++){const p=bra(.45-.6*i);AD.put(p.x,p.y+RB,p.z,.22,0,i%2?Math.PI:0,0)}}
    else{const g=(b-.25-r)/3,m=cl(Math.floor((t-r)/g),0,2),o=sm(m*g,m*g+.25,t-r),X0_=SX[Math.max(0,m-1)],tail=mix(X0_,SX[m],m?o:1)+.02+mix(.10,0,sm(c,r,t)),x=tail+.66*.34,p=bra(x),st=Math.sin((t-r)*9);cicada(ab,p.x,p.y+RB+.002,p.z+.015,.34,{rz:.04,w:1});eggs(t,t<r?0:m+sm(.2,.95,(t-r)/g-m));if(t>r-.25){const q=cuts[m].position,A=M3(tail+.01,bra(tail).y+RB+.105,p.z+.03),B_=M3(q.x+.02*st,q.y+.012,q.z+.012),D=B_.clone().sub(A);ovi.visible=true;ovi.position.copy(A);ovi.scale.set(1,D.length(),1);ovi.quaternion.setFromUnitVectors(M3(0,1,0),D.normalize())}}
    if(t<c)C([-.12,4.62,3.1],[.46,4.38,TZ],[.75,4.35,8.2],[-.10,4.05,.1],sm(a,a+1.2,t),28);else C([-.50,5.36,3.3],[-.62,5.17,.5],[-.60,5.32,2.7],[-.70,5.12,.5],sm(c,b,t),28);ui=()=>{pill('Vài tuần',W/2,300,pop(v,t)*(1-sm(d-.1,d+.1,t)),{s:56,bg:'#ffd45e'});if(t<c){waves([tx(3.78)-.10,3.72,TZ+.1],t,sm(d,d+.3,t)*(1-sm(c-.2,c,t)));waves([bra(-.15).x,bra(-.15).y+.1,.5],t+.3,.7*sm(d+.4,d+.8,t)*(1-sm(c-.2,c,t)))}else tag('Trứng',[-.76,bra(-.76).y,bra(-.76).z+RB],90,330,pop(e,t),{bg:'#ffd45e',s:52})}}
  else{const v=WD(14,'vỏ')-.4,g=WD(14,'trên')-.1,m=WD(14,'tới')-.1;const br=WD(14,'trên',1)-.55,h=1-sm(br,br+.5,t)*.0;{const g=sm(m-.3,b-.35,t);leaves(t,{aut:.95*(1-g),fall:.62*(1-g)})};shell(PY);eggs(t);light(mix(.88,.97,k));if(t>m)twig(t,sm(m,b,t)*.9);
    if(t<br)C([.60,4.35,7.6],[.02,4.02,.1],[.26,4.60,2.95],[.60,4.38,TZ],sm(v-.7,v+.4,t),28);else C([.26,4.60,2.95],[.60,4.38,TZ],EGG[0],EGG[1],sm(br,br+.9,t),28)}
  sw.forEach(s=>s.end());const lit=cl((sun.intensity-.35)/1.75);
  // tên kênh sơn trên hàng rào, lúc thấy cả khu vườn
  return()=>{const v=n===1?sm(WD(1,'biến')+.5,WD(1,'biến')+1,t):n===13?sm(WD(13,'đực')-.1,WD(13,'đực')+.2,t)*(1-sm(WD(13,'cái')-.6,WD(13,'cái')-.4,t)):n===14?1-sm(WD(14,'vỏ')-1.0,WD(14,'vỏ')-.7,t):0;sign([-.34,SY+.66,Z0+.15],1.05,.85*v*lit,{c:'#6b4423'});ui()}},
 {keep:['con vật','hạt gạo','kẽ nứt','biến mất','mấy năm','ve sầu','mùa hè','cuộc đời','câm lặng','lòng đất','tối thui','hai cái','càng trước','cái xẻng','cào đất','lối cũ','rễ cây','cắm vòi','lạt nhách','gần như','nước lã','trét vách','căn phòng','láng o','áo cũ','nứt lưng','áo mới','mùa khô','êm ấm','hên xui','cây nấm','mặt đất','may hơn','đốt ngón','ngón tay','im ru','ướt sũng','ống bùn','ống khói','sập tối','gốc cây','một đường','trắng bóc','mềm oặt','từ từ','cái vỏ','cả đời','đôi cánh','nhăn nhúm','sậm màu','trong veo','vài tuần','con đực','góc vườn','con cái','cành non','hè tàn','im bặt','vỏ rỗng','thân cây','một hôm']});
