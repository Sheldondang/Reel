// Tập: Khi kiến chúa xây tổ. Hình bản nháp và bản cuối do Blender vẽ (phim.blend, tạo từ chính cảnh này bằng
// lib/tao-blend.mjs). mat(tên, màu) đặt tên chất liệu cho Blender. Thêm hay bớt vật thì chạy lại lib/tao-blend.mjs.
import {THREE,L,S,add,grp,bx,sp,cap,cy,col,T,Swarm,mergeGeometries,hemi,sun,T0,TE,WD,TM,cl,mix,sm,lin,pop,hsh,C,tag,sign,pill,timeTag,puff,puffReset,run,O2,W} from '/lib/engine.js';
const mat=(k,c,o={})=>{const m=L(c,o);m.name=k;return m},M3=(...p)=>new THREE.Vector3(...p);
// ===== khối đất: mặt cỏ SY, mặt cắt trước Z1; cả thành phố được khoét sẵn, chỗ chưa đào thì che bằng nắp đất (plug)
const X0=-1.6,X1=1.6,Z0=-.9,Z1=.9,SY=3,TH=.45,DZ=.70,EX=-.35;
const CH={c1:[.08,2.12,.46,.23],c2:[-1.0,1.55,.38,.17],c3:[1.02,1.52,.38,.17],c4:[.05,1.12,.50,.22],c5:[-1.0,.74,.36,.16],c6:[1.03,.68,.36,.16],c7:[-.02,.40,.36,.14]};
const TN={s:[[EX,2.97],[-.42,2.75],[-.30,2.50],[-.10,2.28]],a:[[-.25,2.05],[-.70,1.86],[-.95,1.62]],b:[[.40,2.05],[.80,1.84],[1.0,1.60]],c:[[.10,1.98],[.0,1.62],[.05,1.28]],d:[[-1.02,1.45],[-1.08,1.10],[-.98,.84]],e:[[.42,1.06],[.80,.92],[.98,.76]],f:[[.0,.98],[-.10,.70],[-.02,.48]]},TR=.078;
const seg=(px,py,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],k=cl(((px-a[0])*dx+(py-a[1])*dy)/(dx*dx+dy*dy));return Math.hypot(px-a[0]-dx*k,py-a[1]-dy*k)-TR},el=(px,py,[x,y,rx,ry])=>(Math.hypot((px-x)/rx,(py-y)/ry)-1)*Math.min(rx,ry);
const sdf=(x,y)=>{let d=9;for(const k in CH)d=Math.min(d,el(x,y,CH[k]));for(const k in TN)for(let i=0;i<TN[k].length-1;i++)d=Math.min(d,seg(x,y,TN[k][i],TN[k][i+1]));return d+.007*Math.sin(x*19+y*11)};
// đường viền của hang trên lưới ô vuông; mỗi điểm cắt tính theo cạnh lưới nên hai ô kề nhau luôn khớp
const contour=(F=sdf)=>{const h=.02,nx=Math.round((X1-X0)/h),ny=Math.round((SY-.1)/h),f=(i,j)=>{const y=.1+j*h;return y>SY-.004?.0006:i<=0||i>=nx||y<.13?1:F(X0+i*h,y)},P=new Map(),next=new Map();
 const cut=(a,b,c,d)=>{const[i,j,k,l]=a<c||a===c&&b<d?[a,b,c,d]:[c,d,a,b],key=[i,j,k,l].join();if(!P.has(key)){const u=f(i,j),v=f(k,l),q=u/(u-v);P.set(key,[X0+mix(i,k,q)*h,.1+mix(j,l,q)*h])}return key};
 for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){const c=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]],n=c.map(q=>f(...q)<0),o=[],e=[];for(let k=0;k<4;k++){const m=(k+1)%4;if(n[k]!==n[m])(n[k]?o:e).push([k,cut(...c[k],...c[m])])}
  for(const[k,q]of o){const w=e.map(r=>[(k-r[0]+4)%4,r[1]]).sort((a,b)=>a[0]-b[0])[0];next.set(q,w[1])}}
 const loops=[];while(next.size){let k=next.keys().next().value;const l=[];while(next.has(k)){l.push(P.get(k));const m=next.get(k);next.delete(k);k=m}if(l.length>8)loops.push(l)}return loops};
const block=grp(),SOIL=0x9c6535,dat=()=>mat('dat',SOIL),dark=()=>mat('hang',0x5b3820);
{const sh=new THREE.Shape();sh.moveTo(X0,.1);sh.lineTo(X1,.1);sh.lineTo(X1,SY);sh.lineTo(X0,SY);sh.lineTo(X0,.1);
 for(const l of contour()){const ho=new THREE.Path();l.filter((_,i)=>i%2===0).forEach((p,i)=>i?ho.lineTo(...p):ho.moveTo(...p));let a=0;l.forEach((p,i)=>{const q=l[(i+1)%l.length];a+=p[0]*q[1]-q[0]*p[1]});if(Math.abs(a)>.01)sh.holes.push(ho)}
 add(block,new THREE.ExtrudeGeometry(sh,{depth:TH,bevelEnabled:false}),dat(),0,0,Z1-TH,0,0,0,null);
 bx(block,X1-X0,SY-.1,Z1-Z0-TH,dark(),0,(SY+.1)/2,(Z0+Z1-TH)/2,.01,null);bx(block,X1-X0+.14,.12,Z1-Z0+.14,mat('go',0xb87a45),0,.05,0,.03);
 for(const[a,b,z0,z1]of[[X0,EX-.075,Z1-TH,Z1],[EX+.075,X1,Z1-TH,Z1],[X0,X1,Z0,Z1-TH]])bx(block,b-a+.02,.10,z1-z0+.02,mat('co',0x7fb35a),(a+b)/2,SY+.045,(z0+z1)/2,.02);}

for(const[x,y,s]of[[-1.35,2.55,.08],[.75,2.6,.10],[1.35,2.2,.07],[-.55,1.35,.08],[.55,1.55,.06],[-1.4,1.1,.06],[.55,.35,.09],[-.62,.45,.07],[1.42,1.05,.06],[-.75,2.35,.05]])add(block,sp(s,1.25,.85,.5),mat('betong',0xcbb9a4),x,y,Z1);
// vườn
const yard=grp();for(let i=0;i<9;i++){bx(yard,.30,1.15+.07*(i%2),.06,mat('go',i%2?0xd9a26a:0xcf9560),-1.42+i*.355,SY+.62,Z0+.10,.03)}for(const y of[.35,.92])bx(yard,3.15,.10,.05,mat('go',0xb9804e),0,SY+y,Z0+.05,.02);
for(const[x,z,r,c]of[[-1.25,-.45,.30,0x5f9f4f],[-.92,-.58,.22,0x74b45f],[1.28,-.48,.28,0x5f9f4f],[.98,-.6,.2,0x74b45f]])for(let i=0;i<5;i++)add(yard,sp(r*(.62+.2*hsh(i*3+x)),1,1,1,14),mat('la',c),x+(hsh(i+x)-.5)*r*1.5,SY+.08+r*.55+hsh(i*7+x)*r*.5,z+(hsh(i*5+x)-.5)*r);
for(const[x,z,s,c]of[[.78,.05,1,0xe2694f],[1.02,.22,.62,0xe2694f],[-1.18,.28,.7,0xf0b24a]]){add(yard,cy(.045*s,.30*s,.06*s),mat('vai',0xfff3dc),x,SY+.09+.15*s,z);add(yard,sp(.17*s,1,.62,1),mat('son',c),x,SY+.09+.31*s,z);for(let i=0;i<5;i++)add(yard,sp(.028*s,1,.6,1,10),mat('vai',0xfffaf0),x+.11*s*Math.cos(i*1.35+.4),SY+.09+.375*s-.02*(i%2)*s,z+.11*s*Math.sin(i*1.35+.4),0,0,0,null)}
{const P=[];for(let i=0;i<120;i++){const x=X0+.08+hsh(i*3)*3.04,z=Z0+.2+hsh(i*7)*1.55;if(Math.abs(x-EX)<.55&&z>.1)continue;const h=.10+.14*hsh(i*11),g=new THREE.ConeGeometry(.016,h,5);T(g,0,h/2,0);P.push(T(g,x,SY+.09,z,.35*(hsh(i)-.5),0,.6*(hsh(i*5)-.5)))}add(yard,mergeGeometries(P),mat('la',0x8fc465),0,0,0,0,0,0,null)}
for(const[x,z,s]of[[.25,.35,.07],[.42,.48,.045],[-.95,.62,.06],[1.35,.6,.07]])add(yard,sp(s,1.3,.75,1),mat('betong',0xd8cbb8),x,SY+.10,z);
const dew=Array.from({length:12},(_,i)=>add(S,sp(.028+.014*hsh(i),1,.8,1,14),mat('nuoc',0xa8dcf2),-1.3+hsh(i*13)*2.7,SY+.11,-.1+hsh(i*17)*.9,0,0,0,null));
// ===== nắp đất che chỗ chưa đào
const plugs=[],plug=(g,x,y,rx,ry,k)=>{const m=add(S,cy(1,.012,1,30),dat(),x,y,Z1+.004,Math.PI/2,0,0,null);m.g=g;m.k=k;m.rx=rx;m.ry=ry;plugs.push(m)};
const tunnel=(k)=>new THREE.CatmullRomCurve3(TN[k].map(p=>M3(p[0],p[1],DZ)));
const CV=Object.fromEntries(Object.keys(TN).map(k=>[k,tunnel(k)]));
for(const k in TN){const n=k==='s'?13:16;for(let i=0;i<n;i++){const u=i/(n-1),P=TN[k],w=u*(P.length-1),j=Math.min(P.length-2,Math.floor(w)),x=mix(P[j][0],P[j+1][0],w-j),y=mix(P[j][1],P[j+1][1],w-j);if(k!=='s'&&(el(x,y,CH.c1)<.10||Object.values(CH).some(c=>el(x,y,c)<.03)))continue;plug(k,x,Math.min(y,SY-.09),.118,.118,u)}}
for(const[c,g]of[['c1','C1'],['c2','C2'],['c3','C3'],['c4','C4'],['c5','C5'],['c6','C6'],['c7','C7']])plug(g,CH[c][0],CH[c][1],CH[c][2]+.055,CH[c][3]+.05,0);
// chỗ hầm rẽ ra từ phòng đầu tiên: nắp vừa khít vách phòng
const caps=['a','b','c'].map(k=>{const P=TN[k],F=(x,y)=>{let d=9;for(let i=0;i<P.length-1;i++)d=Math.min(d,seg(x,y,P[i],P[i+1]));return Math.max(d-.035,-el(x,y,CH.c1)-.007*Math.sin(x*19+y*11),el(x,y,CH.c1)-.2)},l=contour(F).sort((a,b)=>b.length-a.length)[0],sh=new THREE.Shape(l.map(p=>new THREE.Vector2(...p))),m=add(S,new THREE.ExtrudeGeometry(sh,{depth:TH-.004,bevelEnabled:false}),dat(),0,0,Z1-TH+.010,0,0,0,null);m.g=k;return m});
const dig=(g,u)=>caps.forEach(m=>{if(m.g===g)m.visible=u<.12})||plugs.forEach(m=>{if(m.g!==g)return;if(m.g[0]==='C'){m.visible=u<1;m.scale.set(m.rx,1,m.ry);m.position.z=Z1+.004-u*(TH+.01);return}const s=1-sm(m.k*.9,m.k*.9+.1,u);m.visible=s>.02;m.scale.set(m.rx*Math.max(.02,s),1,m.ry*Math.max(.02,s))});
const DIG_B=['a','C2','b','C3','c','C4','d','C5','e','C6','f','C7'];
const slot=bx(S,.17,.10,TH+.02,mat('co',0x7fb35a),EX,SY+.045,Z1-TH/2,.012,null);
const cover=bx(S,X1-X0-.01,SY-.12,.012,dat(),0,(SY+.1)/2-.01,Z1+.012,.003,null);
// đất bít cửa, ụ đất quanh miệng hang, viên đất
const seal=grp();for(let i=0;i<7;i++)add(seal,sp(.055,1,.9,1,12),mat('vien',i%2?0x9a6536:0xb27a46),EX+(-.045+.03*(i%4)),SY-.10-.045*Math.floor(i/3),DZ+.05*(i%3-1),0,0,0,O2);
const mound=Array.from({length:40},(_,i)=>{const r=1+Math.floor(i/14),a=i*2.4,q=add(S,sp(.034+.02*hsh(i),1,.9,1,12),mat('vien',[0x9a6536,0xb27a46,0x8a5a30][i%3]),0,0,0,0,0,0,O2);q.p=[EX+Math.cos(a)*(.12+.045*r+.02*hsh(i)),SY+.10+(3-r)*.022,.62+Math.sin(a)*(.10+.045*r),.12+.045*r];return q});
const pel=add(S,sp(.045),mat('vien',0xb27a46),0,0,0);
// ===== kiến: thân hướng +x, chân chạm y=0
const tube=(p,r,n=8)=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q=>M3(...q))),n,r,7);
const LEG=(ph,s,i,w=1)=>{const f=((i+(s>0?0:1))%2?1:-1)*ph*.14,x=.24-i*.17,dx=[.30,-.02,-.34][i];return[tube([[x,.30,s*.10],[x+dx*.45+f*.4,.50,s*.34*w],[x+dx+f,.24,s*.52*w]],.028),tube([[x+dx+f,.25,s*.52*w],[x+dx*1.25+f*1.2,.08,s*.60*w],[x+dx*1.5+f*1.3,.012,s*.64*w]],.018)]};
const HEAD=(a,c,k=1)=>{a(T(sp(.20*k,1.05,.90,1.05,20),.62,.40,0),c[1]);for(const s of[1,-1]){a(T(sp(.045,1,1.2,.7,10),.70,.47,s*.165*k),0x140c08);a(T(cap(.022,.12),.83,.32,s*.06,0,s*.55,Math.PI/2),c[2]);a(tube([[.74,.48,s*.08],[.88,.68,s*.15],[.96,.70,s*.17]],.016),c[2]);a(tube([[.96,.70,s*.17],[1.12,.62,s*.22],[1.25,.50,s*.25]],.015),c[2])}};
const antG=(ph,c,w)=>{const P=[],a=(g,k)=>{g.deleteAttribute('uv');P.push(col(g,k).deleteAttribute('uv'))};
 for(let i=0;i<4;i++)a(T(sp([.24,.28,.25,.17][i],.62,.92,1,20),-.40-i*.15,.38,0),i%2?c[0]:c[3]);a(T(sp(.065),-.16,.36,0),c[1]);a(T(sp(.17,1.45,.9,.85,20),.14,.38,0),c[1]);HEAD(a,c);
 for(const s of[1,-1])for(let i=0;i<3;i++)LEG(ph,s,i).forEach(g=>a(g,c[2]));
 if(w)for(const s of[1,-1])for(const k of[0,1])a(T(sp(1,.52-.12*k,.012,.15-.03*k,16),-.34+.05*k,.60-.03*k,s*(.16+.05*k),s*.25,s*(.22+.2*k),-.12),0xf3f8ff);
 return mergeGeometries(P)};
const pair=(n,c,w)=>[-1,1].map(ph=>{const s=new Swarm(antG(ph,c,w),n);s.a.material.name='gian';return s});
const KN=[0x4a2417,0x7a3b22,0x5a2d1b,0x6a331f],KW=pair(150,KN),KA=pair(26,[0x3d2018,0x5f3020,0x4a271a,0x4f2a1c],true),sw=[...KW,...KA];
const one=(g,n,k)=>{const s=new Swarm(g,n);s.a.material.name=k;sw.push(s);return s};
const EG=one(col(sp(1,1.45,1,1,14),0xfffbee).deleteAttribute('uv'),80,'trung');
const LV=one((()=>{const P=[];for(let i=0;i<6;i++)P.push(col(T(sp(.40-.045*Math.abs(i-2.2),.62,.95,1,14),-.62+i*.26,.40+.05*Math.pow(Math.max(0,i-2),1.6),0),i%2?0xfff1d2:0xfffaea).deleteAttribute('uv'));P.push(col(T(sp(.05),.86,.66,0),0xc98a5a).deleteAttribute('uv'));return mergeGeometries(P)})(),60,'trung');
const PU=one(col(sp(1,1.7,.85,.85,18),0xf0dcae).deleteAttribute('uv'),46,'trung');
const FD=one(col(sp(1,1.1,.85,1,8),0xf2c878).deleteAttribute('uv'),60,'trung');
const an=(P,i,t,x,y,z,s,o={})=>{const g=o.go||0,p=P[g?Math.floor(t*g+hsh(i)*2)&1:Math.floor(t*1.2+hsh(i)*7)%6===0?1:0];p.put(x,y+(g?.03*s*Math.abs(Math.sin(t*g*3+i)):0),z,s,o.rx||0,o.ry||0,o.rz||0,o.c||null)};
// bám vách trái phòng đầu tiên: h 2.42 cửa đường hầm, tăng dần thì bò vòng xuống sàn. d: hướng đi xuống, u: hướng leo lên (mặt quay trái, ry = PI)
const wall=(h,k=1)=>{const[A,B,RX,RY]=CH.c1,c=Math.cos(h),n=Math.sin(h);return{x:A+RX*k*c,y:B+RY*.90*n+.004,d:Math.atan2(RY*c,-RX*n),u:Math.atan2(-RY*c,-RX*n)}},hAt=x=>2*Math.PI-Math.acos((x-CH.c1[0])/CH.c1[2]);
const floor=(c,x,k=.90)=>{const[a,b,rx,ry]=CH[c],q=cl((x-a)/rx,-.97,.97);return b-ry*k*Math.sqrt(1-q*q)};
// kiến chúa: từng phần rời để bụng xẹp, cánh rụng, chân đổi dáng
const qn=grp();{const B=mat('kien',0x7a3b22),D=mat('kien',0x4a2417),J=mat('kien',0x5a2d1b),Y=mat('kien',0xd39a5c);qn.gs=grp(qn);qn.gs.position.set(-.18,.42,0);for(let i=0;i<5;i++){const r=[.27,.34,.35,.30,.19][i];add(qn.gs,sp(r,.62,.95,1,26),i%2?B:D,-.20-i*.185,0,0,0,0,0,O2);if(i<4)add(qn.gs,sp(r*.93,.16,1,1.02,24),Y,-.295-i*.185,0,0,0,0,0,null)}
 add(qn,sp(.08),B,-.13,.38,0,0,0,0,O2);qn.th=add(qn,sp(.25,1.25,.98,.95,28),B,.20,.44,0,0,0,0,O2);qn.hd=grp(qn);qn.hd.position.set(.44,.42,0);{const P=[];HEAD((g,c)=>P.push([g,c]),[0,0x7a3b22,0x4a2417]);for(const[g,c]of P)add(qn.hd,g,c===0x140c08?mat('son',c):mat('kien',c),-.44,-.42,0,0,0,0,c===0x7a3b22?O2:null);for(const s of[1,-1])add(qn.hd,sp(.012),mat('trang',0xffffff),.30,.075,s*.185,0,0,0,null)}
 qn.lg=[-1,1].map(ph=>{const g=grp(qn),P=[];for(const s of[1,-1])for(let i=0;i<3;i++)P.push(...LEG(ph,s,i,1.05));P.forEach(q=>q.deleteAttribute('uv'));add(g,mergeGeometries(P),mat('chan',0x4f2818),0,0,0,0,0,0,O2);return g})}
const wingM=()=>mat('canh',0xeaf4ff),wing=(k)=>{const g=grp();add(g,sp(1,k?.38:.52,.010,k?.12:.16,20),wingM(),k?-.36:-.50,0,0,0,0,0,O2);for(let i=0;i<3;i++)add(g,cap(.006,(k?.5:.72)-.12*i),mat('kien',0x9a7a5c),(k?-.36:-.48),.014,(i-1)*.045,0,(i-1)*.09,Math.PI/2,null);return g};
const wg=[0,1,2,3].map(i=>{const w=wing(i>1?1:0);w.s=i%2?-1:1;w.k=i>1?1:0;return w});
// q: đặt kiến chúa; o.fat bụng căng 0..1, o.go bước/giây, o.fly đập cánh, o.w cánh còn trên lưng
const queen=(t,x,y,z,s,o={})=>{qn.visible=true;qn.position.set(x,y+(o.go?.018*s*Math.abs(Math.sin(t*o.go*3)):0),z);qn.scale.setScalar(s);qn.rotation.set(o.rx||0,o.ry||0,o.rz||0,'YXZ');const f=o.fat??1,br=1+.015*Math.sin(t*2.6);qn.gs.scale.set(mix(.80,1,f),mix(.58,1,f)*br,mix(.62,1,f)*br);qn.gs.rotation.z=o.gz||0;qn.hd.rotation.set(0,o.hy||0,(o.hz||0)+.04*Math.sin(t*2.1));const st=o.go?Math.floor(t*o.go)&1:0;qn.lg[0].visible=!st;qn.lg[1].visible=!!st;
 if(o.w)wg.forEach((w,i)=>{if(o.drop&&t>o.drop+i*.13)return;w.visible=true;w.scale.setScalar(s);const fl=o.fly?Math.sin(t*46+w.k)*.75+.25:0;w.position.set(.12-.06*w.k,.66,w.s*.10).multiplyScalar(s).applyEuler(qn.rotation).add(qn.position);w.rotation.copy(qn.rotation);w.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(w.s*(-.18-fl),w.s*(o.fly?1.0:.20+.16*w.k),-.10)))})};
// miếng cắt cho thấy cơ cánh trong lưng (đặt theo tọa độ thân)
const mus=grp(qn);add(mus,sp(.19,1.25,.92,.25,28),mat('son',0xf7dcae),.20,.45,.185,0,0,0,O2);mus.b=[0,1,2].map(i=>add(mus,sp(.055,2.6,.78,.8,18),mat('ba',0xd8584a),.20,.53-.085*i,.235,0,0,.12,O2));
const drops=Array.from({length:9},()=>add(S,sp(.024,1,1.15,1,14),mat('ba',0xf0a93c),0,0,0,0,0,0,null));
// kẻ thù, mẩu bánh, nước
const spi=grp();{const B=mat('kien',0x4b4356),A=mat('kien',0x37303f);add(spi,sp(.26,1.15,.95,1),B,-.24,.34,0);add(spi,sp(.16),A,.12,.30,0);for(const s of[1,-1]){add(spi,sp(.030),mat('son',0xf6f0e6),.25,.36,s*.06,0,0,0,null);add(spi,sp(.015),mat('son',0x141014),.276,.362,s*.062,0,0,0,null);for(let i=0;i<4;i++){const a=.95-i*.62;add(spi,tube([[.10,.30,s*.08],[.10+Math.sin(a)*.34,.62,s*(.08+Math.cos(a)*.34)],[.10+Math.sin(a)*.66,.012,s*(.08+Math.cos(a)*.68)]],.024,14),mat('chan',0x37303f),0,0,0,0,0,0,O2)}}}
const bird=grp();{const B=mat('son',0x5f93c9);add(bird,sp(.55,1,.95,.95,30),B,0,.95,0);add(bird,sp(.34,1,.8,.9),mat('son',0xfff1dc),0,.72,.26);add(bird,new THREE.ConeGeometry(.17,.72,20),mat('son',0xf0a33a),0,.22,.12,Math.PI,0,0);for(const s of[1,-1]){add(bird,sp(.085),mat('son',0xffffff),s*.27,1.0,.42,0,0,0,O2);add(bird,sp(.045),mat('son',0x1b1410),s*.28,.99,.49,0,0,0,null)}bx(bird,.9,2.2,.7,B,0,2.2,-.12,.3)}
const crumb=grp();add(crumb,sp(.13,1.2,.85,1,9),mat('carton',0xe9b465),0,.10,0);add(crumb,sp(.09,1.1,.9,1,8),mat('carton',0xf6d493),.09,.13,.06);add(crumb,sp(.07,1,.9,1,8),mat('carton',0xf6d493),-.10,.14,.05);
const water=bx(S,1.05,1,TH-.10,mat('nuoc',0x6db7dc),.08,0,Z1-.26,.01,null);
const rainG=Array.from({length:60},(_,i)=>add(S,cap(.006,.17),mat('nuoc',0xa8dcf2),0,0,0,0,0,0,null));
const dyn=[slot,seal,...mound,pel,qn,...wg,mus,...drops,spi,bird,crumb,water,...rainG,cover,...caps,...plugs,...dew];
// ===== chuyển động
const light=k=>{hemi.intensity=mix(.70,2.05,k);sun.intensity=mix(.35,1.7,k);S.background.set(0x4b5a86).lerp(new THREE.Color(0xf6e8d2),k)};
const rain=(t,k)=>rainG.forEach((r,i)=>{if(hsh(i*3)>k)return;r.visible=true;const u=(t*1.9+hsh(i*7))%1;r.position.set(-1.9+hsh(i)*3.8,mix(6.2,SY+.12,u),-.8+hsh(i*11)*1.6)});
const GY=SY+.095,CW=[[1.1,3.5,12.6],[0,2.05,0]],CS=[[.55,4.75,5.3],[-.18,3.12,.45]],CC=[[.30,2.42,4.35],[.07,2.0,.7]],CQ=[[.25,1.5,3.9],[.05,1.0,.7]];
const heap=(k,s=1)=>mound.forEach((m,i)=>{const u=cl(k*mound.length-i);m.visible=u>0;m.scale.setScalar(Math.max(.01,u*(.8+.35*s)));m.position.set(EX+(m.p[0]-EX)*mix(1,1.25,s-1),SY+.10+(m.p[1]-SY-.10)*mix(1,2.6,s-1),m.p[2])});
const cum=(n,c,t,o={})=>{for(let i=0;i<n;i++){const s=o.a!==undefined?pop(o.a+i*(o.d||.07),t,.25):1;if(s<=0)continue;const cx=CH[c][0]+(o.x||0),r=Math.floor(i/6),x=cx+((i%6)-2.5+.5*(r%2))*.052,y=floor(c,cx)+.030+r*.040;o.f(x,y,DZ+.06+.05*hsh(i*3)-.03*r,s,i)}};
const egg=(x,y,z,s,i)=>EG.put(x,y,z,.026*s,0,hsh(i)*.8,.3*hsh(i*5)),larva=(k=1,t=0)=>(x,y,z,s,i)=>LV.put(x,y-.012,z,.048*s*k,0,i%2?.5:Math.PI-.5,.10*Math.sin(t*5+i*2)),pupa=(x,y,z,s,i)=>PU.put(x,y+.008,z,.032*s,0,.3*(hsh(i)-.5),.12);
const crowd=(c,n,t,s=.088)=>{for(let i=0;i<n;i++){const x=CH[c][0]+((i+.5)/n-.5)*CH[c][2]*1.45+.012*Math.sin(t*1.3+i),d=hsh(i*7+CH[c][0])>.5;an(KW,i+Math.round(CH[c][0]*90),t,x,floor(c,x)+.004,DZ-.10+.13*(i%2),s,{ry:d?0:Math.PI})}};
const walk=(k,n,t,v,s=.082)=>{const c=CV[k];for(let i=0;i<n;i++){let u=((i+.3*hsh(i))/n+t*v)%1;if(u<0)u+=1;const p=c.getPointAt(u),q=c.getPointAt(Math.min(1,u+.01)),o=c.getPointAt(Math.max(0,u-.01)),d=q.sub(o).multiplyScalar(v<0?-1:1),l=d.x<0,a=Math.atan2(d.y,Math.abs(d.x));an(KW,i+k.charCodeAt(0),t,p.x,p.y-.055,p.z+(v<0?.07:-.06),s,{ry:l?Math.PI:0,rz:a,go:10})}};
const life=(t,o={})=>{for(const k of['a','b','c','d','e','f'])walk(k,4,t,.13);for(const k of['a','b','c','d','e'])walk(k,3,t+5,-.11);walk('s',4,t,.12);walk('s',4,t+3,-.12);
 cum(16,'c2',t,{f:egg});crowd('c2',4,t);cum(14,'c5',t,{f:larva(1,t)});crowd('c5',4,t);cum(14,'c7',t,{f:pupa});crowd('c7',3,t);cum(16,'c3',t,{f:(x,y,z,s,i)=>FD.put(x,y,z,.030*s,0,i,0)});crowd('c3',4,t);cum(13,'c6',t,{f:(x,y,z,s,i)=>FD.put(x,y,z,.030*s,0,i,0,)});crowd('c6',4,t);crowd('c1',6,t);
 const x=CH.c4[0]+.10;queen(t,x,floor('c4',x)+.01,DZ-.04,.27,{fat:1.0});for(let i=0;i<(o.e??8);i++)egg(CH.c4[0]-.36+.045*(i%5),floor('c4',CH.c4[0]-.28)+.02+.035*Math.floor(i/5),DZ+.05,1,i);for(let i=0;i<6;i++){const q=CH.c4[0]+[-.24,-.12,.0,.14,.26,.36][i];an(KW,i+60,t,q,floor('c4',q)+.003,DZ+.13-(i%2)*.30,.082,{ry:i>3?Math.PI:0})}};

run(t=>{dyn.forEach(o=>o.visible=false);puffReset();sw.forEach(s=>s.begin());let ui=()=>{};light(1);
  let n=TM.lines.length;while(n>1&&t<T0(n)-.12)n--;const a=T0(n)-.12,b=TE(n),k=lin(a,b,t);
  const shut=(g=DIG_B)=>g.forEach(q=>dig(q,0)),open1=()=>{dig('s',1);dig('C1',1)};
  // vị trí kiến chúa nằm trong phòng đầu tiên
  const QS=.27,HX=.19,HY=floor('c1',HX)+.004,home=(o={})=>queen(t,HX,HY,DZ-.05,QS,o);
  if(n<3||n===3&&t<WD(3,'ngoạm')-.1)slot.visible=true;
  if(n===1){const la=WD(1,'đáp'),g=WD(1,'gạt')-.1;cover.visible=true;dew.forEach(d=>d.visible=true);rain(t,.55*(1-sm(a+.3,WD(1,'kiến')+.4,t)));light(mix(.72,1,sm(a+.2,la,t)));
    const u=sm(a+.35,la+.12,t),fly=t<la+.10,sh=t>g&&t<g+.9?.10*Math.sin(t*34):0;queen(t,mix(1.6,.02,u)+(t>g+1?.0:0),GY+(1-u)*1.55+.16*Math.sin(u*9)*(1-u),.52,.40,{ry:Math.PI,rz:fly?-.25*(1-u):0,rx:sh,fly,w:true,drop:g+.55,go:t>g&&t<g+1.1?9:0});
    wg.forEach((w,i)=>{const d=g+.55+i*.13;if(t<d)return;const v=lin(d,d+.75,t),x=.02+.10+[.22,-.30,.36,-.10][i]*v;w.visible=true;w.scale.setScalar(.40);w.position.set(x,mix(GY+.27,GY+.012,v*v)+.10*Math.sin(v*3.1),.52+w.s*(.10+.16*v));w.rotation.set(.5*Math.sin(v*7)*(1-v),Math.PI+w.s*.5+v*1.6*(i%2?1:-1),0)});
    C([.9,4.3,9.2],[.05,2.95,.2],[.55,4.55,4.9],[.06,3.10,.40],.94*sm(a+.4,la+.3,t)+.06*lin(la,b,t),28)}
  else if(n===2){const c=WD(2,'chim')-.25,s=WD(2,'nhện')-.15,e=WD(2,'kiến')-.1,d=WD(2,'chui')-.2;cover.visible=true;dew.forEach(q=>q.visible=true);
    const P=[[.02,.52],[.02,.52],[-.10,.60],[.12,.40],[-.02,.64],[EX+.20,.62]],T_=[a,c,s,e,d-.4,d+.5];let i=0;while(i<4&&t>T_[i+1])i++;const u=sm(T_[i],T_[i+1],t),x=mix(P[i][0],P[i+1][0],u),z=mix(P[i][1],P[i+1][1],u),dx=P[i+1][0]-P[i][0],dz=P[i+1][1]-P[i][1],mv=dx||dz,hd=j=>{const x=j<0?0:P[j+1][0]-P[j][0],z=j<0?0:P[j+1][1]-P[j][1];return x||z?Math.atan2(-z,x):Math.PI},h0=hd(i-1),h1=hd(i);
    queen(t,x,GY,z,mix(.40,.36,sm(a,a+.5,t)),{ry:h0+Math.atan2(Math.sin(h1-h0),Math.cos(h1-h0))*sm(T_[i],T_[i]+.28,t),go:mv&&u<1?13:0,hz:t>d+.5?-.25*Math.abs(Math.sin(t*8)):0});
    wg.forEach((w,i)=>{w.visible=true;w.scale.setScalar(.40);w.position.set(.12+[.22,-.30,.36,-.10][i],GY+.012,.52+w.s*.26);w.rotation.set(0,Math.PI+w.s*.5+1.6*(i%2?1:-1),0)});
    if(t>c-.1&&t<s+.3){bird.visible=true;const q=Math.max(0,1-Math.abs(t-c-.33)/.30);bird.position.set(.42,mix(6.6,GY+.02,sm(0,1,q)),.10);if(t>c+.33&&t<c+.8)for(let j=0;j<4;j++)puff(.42+(j-1.5)*.12,GY+.08,.32,.10+.25*(t-c-.33),.6*(1-(t-c-.33)/.47),0xe8dcc4)}
    if(t>s){spi.visible=true;const q=pop(s,t,.5),o=sm(d+.2,d+1,t);spi.position.set(mix(1.9,.74,q)+o*.9,GY,.18);spi.rotation.y=Math.PI+.12*Math.sin(t*9);spi.scale.setScalar(.55)}
    if(t>e)for(let j=0;j<4;j++){const q=pop(e+j*.09,t,.45),o=sm(d+.2,d+1.1,t);an(KW,j+20,t,mix(-1.75,-.36+.08*(j%2)-.09*j,q)-o*.8,GY,.32+.15*j,.20,{go:q<1||o>0&&o<1?12:0,ry:-.1,c:new THREE.Color(1.7,.85,.6)})}
    if(t>d+.55)for(let j=0;j<4;j++){const v=(t*2.6+j*.25)%1;puff(EX+.03+(j-1.5)*.05,GY+.02+.12*v,.66,.05+.06*v,.55*(1-v),0xb98a5e)}
    C([.55,4.55,4.9],[.06,3.10,.40],[.35,4.45,4.5],[-.12,3.10,.5],.2*lin(a,d,t)+.8*sm(d-.3,b,t),28)}
  else if(n===3){const g1=WD(3,'ngoạm')-.1,l=WD(3,'lôi')-.1,x_=WD(3,'xuống')-.1,dd=WD(3,'đào')-.1,p=WD(3,'phòng')-.4,r=WD(3,'xoay')-.15;shut();
    const du=t<dd?.13+.31*lin(g1,dd,t):mix(.44,1,lin(dd,p,t));dig('s',du);dig('C1',sm(p-.3,p+.55,t));heap(.55*lin(l,p,t));
    // đường lên xuống trong hang: u 0 miệng, 1 đáy phòng
    const at=u=>{const q=CV.s.getPointAt(cl(u,0,1)),o=CV.s.getPointAt(cl(u+.02,0,1)),i=CV.s.getPointAt(cl(u-.02,0,1));return[q,Math.atan2(o.y-i.y,o.x-i.x)]};
    if(t<p+.1){const cyc=t<dd?(t<l?mix(.05,du,sm(g1,l,t)):t<x_?mix(du,-.0,sm(l,l+.9,t)):mix(0,du,sm(x_,dd,t))):mix(.12,Math.max(.12,du-.05),.5+.5*Math.sin((t-dd)*5.5-1.2)),upk=t<dd?sm(l-.15,l+.2,t)-sm(x_-.15,x_+.2,t):sm(-.4,.4,-Math.cos((t-dd)*5.5-1.2)),up=upk>.5;const[q,g]=at(cyc);
      const out=t<dd&&t>l+.5&&t<x_+.1?Math.sin(lin(l+.5,x_+.1,t)*Math.PI):0;const d0=sm(a,a+1.25,t);if(t>a+.55&&t<l+.6)for(let j=0;j<5;j++){const v=((t-a)*2.2+j*.2)%1;puff(EX+.04+(j-2)*.06,GY+.02+.22*v,.66,.07+.09*v,.75*(1-v),0xb98a5e)}const dv=sm(.25,1,d0);queen(t,mix(EX+.20,q.x+.07-out*.02,sm(0,.7,d0)),mix(GY+.05*Math.sin(Math.PI*d0),q.y-.03+out*.17,dv),mix(.62,DZ-.02,sm(0,.5,d0)),mix(.36,.17,d0),{ry:Math.PI*(1-sm(.45,1,d0)),rz:mix(-1.35*sm(.15,.7,d0),mix(-1.35,1.35,upk),dv),go:12});
      if(up){pel.visible=true;pel.scale.setScalar(.8);pel.position.set(q.x+.10,q.y+.12+out*.16,DZ+.04)}}
    else{const c0=(p+.1-dd)*5.5-1.2,[q0]=at(mix(.12,Math.max(.12,du-.05),.5+.5*Math.sin(c0))),z0=mix(-1.35,1.35,sm(-.4,.4,-Math.cos(c0))),u=sm(p+.1,r-.1,t),f=sm(p+.1,p+.55,t),tr=sm(r,r+.75,t);queen(t,mix(q0.x+.07,HX,u),mix(q0.y-.03,floor('c1',mix(q0.x+.07,HX,u))+.004,f),mix(DZ-.02,DZ-.05,u),mix(.17,QS,u),{rz:z0*(1-f),go:u<1||(tr>0&&tr<1)?10:0,ry:tr*6.283})}
    C([.5,4.0,5.6],[-.22,2.85,.6],[.32,2.75,4.7],[.0,2.18,.7],.88*sm(a-.3,p+.3,t)+.12*lin(p,b,t),28);ui=()=>{}}
  else if(n===4){const s=WD(4,'lấy')-.1,e=WD(4,'nhốt')-.35,m1=WD(4,'lối')-.1,m2=WD(4,'lương')-.1,m3=WD(4,'ai')-.1;shut();open1();heap(.55);seal.visible=t>s+.35;seal.children.forEach((q,i)=>q.scale.setScalar(Math.max(.01,pop(s+.4+i*.13,t,.25))));
    const g=sm(a,s,t),bk=sm(e-.1,e+1.1,t),q=CV.s.getPointAt(mix(.92,.24,g*(1-bk)));{const f=sm(.62,1,bk),v=sm(e+.95,e+1.7,t),X_=mix(mix(q.x+.07,-.05,f),HX,v);queen(t,X_,mix(q.y-.03,floor('c1',X_)+.004,f),mix(DZ-.02,DZ-.05,v),mix(.17,QS,v),{rz:1.35*(1-f),go:v<1?11:0,hy:.25*v*Math.sin(t*1.3)})}
    light(mix(1,.72,sm(e,e+.8,t)));C([.10,3.05,3.5],[-.24,2.62,.7],CC[0],[.02,2.12,.7],sm(e-.2,b,t),28);
    ui=()=>{const o=(x,y,s_,q)=>pill(s_,x,y,q,{s:48,bg:'#fffaf0'});o(300,330,'Không lối ra',pop(m1,t));o(W-330,440,'Không lương khô',pop(m2,t));o(400,550,'Không ai giúp',pop(m3,t))}}
  else if(n===5){const f=WD(5,'đồ')-.15,d=WD(5,'trong')-.1,e=WD(5,'trứng')-.35,c=WD(5,'canh')-.2;shut();open1();heap(.55);seal.visible=true;seal.children.forEach(q=>q.scale.setScalar(1));
    if(t<d+.3){spi.visible=t<f+.7;spi.scale.setScalar(.55);const u=lin(a,f+.3,t);spi.position.set(mix(1.2,-.02,sm(0,.55,u))+sm(.75,1.2,lin(a,f+.7,t))*2.0,GY,.40);spi.rotation.y=Math.PI*(1-sm(.72,.98,u))+.10*Math.sin(t*10)}{crumb.visible=t>f;crumb.scale.setScalar(.52);crumb.position.set(.30,GY+.7*(1-pop(f,t,.4)),.52)}
    home({gz:.10*Math.max(0,Math.sin((t-e)*7))*(t>e&&t<c?1:0),hy:t>c?.45*sm(c,c+.4,t):0,hz:-.12*sm(c,c+.4,t)});for(let i=0;i<7;i++){const s=pop(e+i*.17,t,.25);if(s>0)egg(-.31+.046*(i%4)+.02*(i>3),floor('c1',-.2)+.034+.040*(i>3?1:0),DZ+.02,s,i)}
    light(mix(1,.52,sm(d,d+.6,t)));if(t<d)C([.5,3.9,6.6],[-.05,2.48,.5],[.5,3.8,6.3],[-.05,2.45,.5],lin(a,d,t),28);else C([.5,3.8,6.3],[-.05,2.45,.5],[.18,2.35,3.5],[-.02,2.02,.7],.94*sm(d,e+.2,t)+.06*lin(e,b,t),28);
    ui=()=>tag('Trứng',[-.2,floor('c1',-.2)+.05,DZ+.06],-90,-430,pop(e+.5,t)*(1-sm(b-.3,b,t)),{bg:'#ffd45e',s:50})}
  else if(n===6){const h=WD(6,'nở')-.2,g=WD(6,'ngóc')-.1;shut();open1();heap(.55);seal.visible=true;light(.66);home({hy:.4,hz:-.10});
    for(let i=0;i<7;i++){const x=-.31+.052*(i%4)+.02*(i>3),y=floor('c1',-.2)+.034+.052*(i>3?1:0),s=pop(h+i*.10,t,.35);if(s<=0)egg(-.31+.046*(i%4)+.02*(i>3),floor('c1',-.2)+.034+.040*(i>3?1:0),DZ+.02,1,i);else LV.put(x,y-.02,DZ+.03+.03*(i%2),.066*s,0,.35,(t>g?.42*Math.max(0,Math.sin((t-g)*6+i*1.3)):.06*Math.sin(t*4+i)))}
    C([.18,2.35,3.5],[-.02,2.02,.7],[.05,2.28,2.85],[-.10,2.0,.7],.85*sm(a,g,t)+.15*lin(a,b,t),28);ui=()=>{timeTag('2 tuần sau',a+.05,h+.6,t);tag('Ấu trùng',[-.17,floor('c1',-.2)+.09,DZ+.06],110,-400,pop(h+.75,t),{bg:'#ffd45e',s:50})}}
  else if(n===7){const l=WD(7,'lưng')-.5,m=WD(7,'bắp')-.2,d=WD(7,'tan')-.25;shut();open1();heap(.55);seal.visible=true;light(.80);home({hy:.2*(1-sm(l,l+.4,t))});for(let i=0;i<7;i++)LV.put(-.31+.052*(i%4)+.02*(i>3),floor('c1',-.2)+.014+.052*(i>3?1:0),DZ+.03+.03*(i%2),.066,0,.35,.35*Math.max(0,Math.sin(t*5+i*1.3)));
    const s=pop(l,t,.4),e=lin(d,b,t);mus.visible=s>0;mus.scale.setScalar(1);mus.children[0].scale.setScalar(Math.max(.01,s));mus.b.forEach((q,i)=>{q.visible=i<2;q.position.y=.515-.125*i;const w=1.35*pop(l+.12+i*.08,t,.3)*mix(1,.32,e)*(1+.05*Math.sin(t*9+i));q.scale.set(Math.max(.01,w),Math.max(.01,w),Math.max(.01,w))});
    if(t>d)drops.slice(0,4).forEach((q,i)=>{const v=((t-d)*.6+i/4)%1;if(t-d<i/4*.8)return;q.visible=true;const X_=HX+QS*mix(.20,.62,v),Y_=HY+QS*(mix(.50,.42,v)+.10*Math.sin(v*3.1));q.position.set(X_,Y_,DZ-.05+QS*.30);q.scale.setScalar(.35+.25*Math.sin(v*3.1))});
    C([.05,2.28,2.85],[-.10,2.0,.7],[.30,2.34,2.35],[.17,2.0,.7],.10*lin(a,l,t)+.72*sm(l-.5,l+.3,t)+.18*lin(l,b,t),28);ui=()=>tag('Cơ cánh',[HX+.06,HY+.16,DZ+.03],-170,-420,pop(m,t),{bg:'#ffd45e',s:52})}
  else if(n===8){const mk=1-sm(a,a+.16,t),tn=sm(a+.10,a+.64,t),still=1-sm(b-.25,b,t),g=Math.max(WD(8,'giọt')-.4,a+.58),f=WD(8,'mập')-.3,th=WD(8,'tóp')-.3;shut();open1();heap(.55);seal.visible=true;light(.80);const x=mix(HX,.24,sm(a,a+.5,t)),bob=(.5+.5*Math.sin((t-g)*4.4))*sm(g-.2,g+.2,t)*still;queen(t,x,floor('c1',x)+.004,DZ-.05,QS,{ry:-Math.PI*tn,go:tn>0&&tn<1?11:0,fat:mix(1,.05,sm(f,th+.8,t)),hz:-.35*bob});
    for(let i=0;i<7;i++){const s=mix(.066,.108,sm(g+.4+i*.12,th+.3,t)),X_=mix(-.31+.052*(i%4)+.02*(i>3),-.30+.080*(i%4)*mix(.75,1,sm(f,th,t))+.04*(i>3),tn);LV.put(X_,mix(floor('c1',-.2)+.014+.052*(i>3?1:0),floor('c1',X_)-.004+(i>3?.030:0),tn),DZ+mix(.03+.03*(i%2),i>3?-.05:.10,tn),s,0,mix(.35,.2,tn),.30*Math.max(0,Math.sin(t*4.4+i*.9))*tn*still)}
    if(mk>.02){mus.visible=true;mus.scale.setScalar(1);mus.children[0].scale.setScalar(mk);mus.b.forEach((q,i)=>{q.visible=i<2&&mk>.6;q.position.y=.515-.125*i;q.scale.setScalar(.43*mk)})}
    if(t>g&&t<b-.1){const q=drops[0],v=((t-g)*1.4/2)%1;q.visible=true;q.scale.setScalar(.62*(1-sm(.75,1,v)));q.position.set(mix(x-.225,x-.29,v),mix(HY+.085,HY+.055,v),DZ-.01)};
    C([.30,2.34,2.35],[.14,2.0,.7],[.26,2.36,3.55],[.12,2.0,.7],.9*sm(a,g+.2,t)+.1*lin(g,b,t),28);ui=()=>timeTag('Vẫn chưa ăn gì',WD(8,'mấy')-.1,b,t)}
  else if(n===9){const e=WD(9,'chui')-.25,s=WD(9,'xíu')-.35,c=WD(9,'thua')-.1;shut();open1();heap(.55);seal.visible=true;const mv=sm(a,a+.6,t),qx=mix(.24,.16,mv);light(mix(.80,.86,mv));queen(t,qx,floor('c1',qx)+.004,DZ-mix(.05,.10,mv),QS,{fat:.05,ry:Math.PI,go:mv>0&&mv<1?9:0});
    for(let i=0;i<7;i++){const s=.108*(1-sm(a+i*.05,a+.30+i*.05,t)),X_=-.30+.080*(i%4)+.04*(i>3);if(s>.003)LV.put(X_,floor('c1',X_)-.004+(i>3?.030:0),DZ+(i>3?-.05:.10),s,0,.2,0)}
    for(let i=0;i<6;i++){const X_=-.29+.115*(i%3)+.05*(i>2),Y_=floor('c1',X_)+.034+(i>2?.055:0),z0=.046*sm(a+.10+i*.05,a+.45+i*.05,t);if(z0<.002)continue;if(i===1&&t>e+.2){const u=sm(e+.45,s+.3,t),o=sm(e+.2,e+.75,t);an(KW,2,t,mix(X_,-.05,u),mix(Y_-.03,floor('c1',mix(X_,-.05,u))+.004,o),mix(DZ+.04,DZ+.13,o),mix(.045,.085,o),{go:u<1?9:0,c:new THREE.Color(1.5,1.35,1.2)});const z=.046*(1-sm(e+.45,e+.95,t));if(z>.002)PU.put(X_,Y_,DZ+.04,z,0,.15,.14*Math.sin(t*26)*(1-o)+.05);continue}PU.put(X_,Y_,DZ+.04-(i>2?.06:0),z0,0,.15,(i===1&&t>e-.5?.14*Math.sin(t*26):0)+.05)}
    if(t>c-.1){const q=sm(c-.1,c+.6,t),x=mix(.56,.17,q);an(KW,9,t,x,floor('c1',x)+.002,DZ+.19,.150*sm(c-.1,c+.12,t),{ry:Math.PI,go:q<1?12:0,c:new THREE.Color(1.25,1.25,1.25)})}
    C([.26,2.36,3.55],[.12,2.0,.7],[.16,2.30,2.95],[.10,2.02,.7],.7*sm(a,s,t)+.3*lin(a,b,t),28);ui=()=>{timeTag('Ít lâu sau',a+.05,e+.2,t);tag('Thợ đầu lòng',[-.05,floor('c1',-.05)+.06,DZ+.14],-150,-520,pop(s,t),{bg:'#ffd45e',s:46});tag('Kiến thợ thường',[.15,floor('c1',.17)+.065,DZ+.22],110,-470,pop(c+.55,t),{bg:'#fffaf0',s:44})}}
  else if(n===10){const d=WD(10,'đào')-.1,u_=WD(10,'bò')-.1,c=WD(10,'tha')-.1,m=WD(10,'bữa')-.1;shut();open1();heap(.55+.12*sm(d,u_,t));light(mix(.86,1,sm(d,u_,t)));seal.visible=t<u_;seal.children.forEach((q,i)=>q.scale.setScalar(Math.max(.01,1-sm(d+.1+i*.08,d+.35+i*.08,t))));
    const mx=.18;queen(t,mx,floor('c1',mx)+.004,DZ-.06,QS,{ry:Math.PI,fat:mix(.05,.55,sm(m+.6,b,t)),hz:t>m+.5?-.25*Math.abs(Math.sin(t*6)):0});
    const cr=c+.1,arr=m+.35;for(let i=0;i<7;i++){const ph=i*.10;if(t<d-.25+ph*.6){const x=-.28+i*.06;an(KW,i,t,x,floor('c1',x)+.004,DZ+.11-(i%2)*.1,.088,{});continue}
      const up=sm(d-.25+ph*.6,u_+.2+ph,t),dn=sm(cr+.45+i*.13,arr+i*.15,t);if(dn>=1){const[A,B,RX,RY]=CH.c1,x=.02-.058*i,w=sm(arr+i*.15,arr+.75+i*.15,t),h=mix(2.42,2*Math.PI-Math.acos((x-A)/RX),w);/* bám vách trái bò vòng xuống sàn */an(KW,i,t,A+RX*.97*Math.cos(h),B+RY*.90*Math.sin(h)+.004,DZ+.13-(i%3)*.12,.088,{rz:Math.atan2(RY*Math.cos(h),-RX*Math.sin(h)),go:w<1?12:0})}
      else if(up<1){const x0=-.28+i*.06,W_=wall(mix(hAt(x0),2.42,sm(0,.45,up))),m_=sm(.38,.55,up),q=CV.s.getPointAt(cl(1-sm(.42,1,up),.02,1));an(KW,i,t,mix(W_.x,q.x+.02*(i%3),m_),mix(W_.y,q.y-.05,m_),mix(DZ+.11-(i%2)*.1,DZ+.06*(i%3-1),m_),.088,{ry:Math.PI*sm(0,.08,up)*(1-sm(.65,1,up)),rz:mix(W_.u,1.24,m_)*sm(0,.1,up),go:12})}else if(dn>0){const v=up<1?1-up:dn,q=CV.s.getPointAt(cl(v,.02,1));const m_=up<1?0:sm(.72,1,dn),W_=wall(2.42,.97);an(KW,i,t,mix(q.x+.02*(i%3),W_.x,m_),mix(q.y-.05,W_.y,m_),mix(DZ+.06*(i%3-1),DZ+.13-(i%3)*.12,m_),.088,{ry:0,rz:up<1?1.2:mix(-1.2,W_.d,m_),go:12})}else{const x=mix(EX,.25+.09*Math.cos(i*.9),sm(u_+.2+ph,cr,t)*(1-sm(cr+.05,cr+.45+ph*.4,t)));an(KW,i,t,x,GY+(t>cr+.05?0:0),.60+.12*Math.sin(i*.9),.088,{ry:t<cr?0:Math.PI,go:12})}}
    crumb.visible=true;{const w=sm(cr+.05,cr+.55,t),v=sm(cr+.5,arr,t);const q=CV.s.getPointAt(cl(v,.02,1));crumb.scale.setScalar(.52);v>0?crumb.position.set(mix(q.x,-.04,sm(.85,1,v)),mix(q.y,floor('c1',-.04),sm(.85,1,v)),DZ+.06):crumb.position.set(mix(.30,EX,w),GY+.05*w,.56)}
    if(t<c+.9)C([.32,2.95,4.7],[-.06,2.42,.7],[.5,4.3,5.0],[-.05,3.0,.5],.08*lin(a,d+.3,t)+.92*sm(d+.3,u_+.5,t),28);else C([.5,4.3,5.0],[-.05,3.0,.5],[.12,2.36,3.2],[.02,2.0,.7],sm(c+.9,arr+.1,t),28);ui=()=>{}}
  else if(n===11){const r=WD(11,'mưa')-.3,w=WD(11,'nước')-.1,g=WD(11,'ngậm')-.2,q=WD(11,'tạnh')-.15,v=WD(11,'vun')-.1,d=WD(11,'đào')-.1;open1();const dk=sm(a+.3,r+.2,t)*(1-sm(q,q+.6,t));light(mix(1,.42,dk));rain(t,sm(r-.2,r+.4,t)*(1-sm(q-.1,q+.35,t)));
    heap(mix(.67,1,sm(v,v+.7,t)),mix(1,2.6,sm(v,v+1,t)));DIG_B.forEach((z,i)=>dig(z,lin(d+i*.12,d+.75+i*.12,t)));
    const lv=.52*sm(w+.1,g+2.0,t)*(1-sm(q,q+.8,t));water.visible=lv>.01;water.scale.y=Math.max(.001,.40*lv);water.position.y=1.885+.20*lv;
    const cl_=sm(g,g+1.2,t),bk=sm(q+.3,q+1.2,t),fl=cl_*(1-bk);const Q_=wall(mix(hAt(.18),3.95,fl));queen(t,Q_.x,Q_.y,DZ-.06,QS,{ry:Math.PI,rz:Q_.u*sm(0,.15,fl),fat:.7,go:fl>0&&fl<1?10:0});
    for(let i=0;i<14;i++){const s=g-.35+i*.045,bi=sm(q+.3+i*.03,q+1.5+i*.03,t),u=sm(s,s+1.1,t)*(1-bi),x0=-.30+i*.052,m_=sm(.45,.62,u),W_=wall(mix(hAt(x0),2.42,sm(0,.5,u))),p=CV.s.getPointAt(cl(mix(1,.10+.052*i,sm(.5,1,u)))),x=mix(W_.x,p.x+.03*(i%3-1),m_),y=mix(W_.y,p.y-.05,m_),ry=mix(i%2?Math.PI:0,Math.PI,sm(0,.08,u)),rz=mix(W_.u,1.24,m_)*sm(0,.1,u),z=DZ+.10-(i%3)*.08;an(KW,i,t,x,y,z,.088,{ry,rz,go:u>0&&u<1?13:0});if(i%2)EG.put(x+.09*Math.cos(rz)*Math.cos(ry),y+.045+.08*Math.sin(rz),z+.02,.026,0,0,.4)}
    if(t>v-.1)for(let i=0;i<5;i++){const c_=i*1.25+t*.5,q=pop(v-.1+i*.08,t,.3);an(KW,i+30,t,EX+Math.cos(c_)*.33,GY+.02,.62+Math.sin(c_)*.24,.095*q,{go:9,ry:-c_-1.57});FD.put(EX+Math.cos(c_)*.33-.10*Math.sin(c_),GY+.075,.62+Math.sin(c_)*.24+.10*Math.cos(c_),.026*q,0,0,0)}
    if(t>v&&t<v+1)for(let j=0;j<3;j++)puff(EX+(j-1)*.16,GY+.08,.72,.08,.4*(1-(t-v)),0xb98a5e);
    if(t<q+.2)C([.45,3.4,5.8],[-.06,2.42,.6],[.35,3.0,5.2],[-.02,2.26,.6],lin(a,q,t),28);else C([.35,3.0,5.2],[-.02,2.26,.6],[.9,3.3,10.2],[0,2.0,.3],sm(q+.2,d+.4,t),28)}
  else if(n===12){const c=WD(12,'cắt')-.15,d=WD(12,'dưới')-.1;heap(1,2.6);const u=sm(c,c+.7,t);if(u<1){cover.visible=true;cover.position.x=u*3.6;cover.position.z=Z1+.012+.5*sm(0,.3,u)}else cover.position.x=0;if(t>c-.1)life(t);else for(let i=0;i<8;i++)an(KW,i,t,EX+.10+.13*i,GY,.55+.10*Math.sin(i*2),.088,{go:11,ry:Math.PI});
    if(t>c)for(let i=0;i<5;i++)an(KW,i+80,t,EX+.12+((i/5+t*.12)%1)*1.4,GY,.52+.10*Math.sin(i*2),.088,{go:11,ry:Math.PI});
    if(t<d+.6)C([1.0,4.6,7.6],[-.05,2.95,.3],CW[0],CW[1],sm(c-.2,d,t),28);else C(CW[0],CW[1],[.5,2.5,8.2],[-.02,1.72,.5],sm(d+.6,b,t),28);ui=()=>timeTag('Vài năm sau',a+.05,c+.35,t)}
  else if(n===13){const e=WD(13,'đẻ')-.4,s=WD(13,'sống')-.1;heap(1,2.6);life(t,{e:Math.min(15,8+Math.floor(lin(e,b,t)*9))});C([.5,2.5,8.2],[-.02,1.72,.5],CQ[0],CQ[1],sm(a,a+1.1,t),28);ui=()=>{tag('Kiến chúa',[.13,floor('c4',.1)+.17,DZ+.05],-150,-430,pop(a+1.1,t)*(1-sm(s-.15,s,t)),{bg:'#ffd45e',s:52});pill('Gần 20 năm',W/2,390,pop(s,t),{bg:'#ffd45e',s:58})}}
  else{const m=WD(14,'mở')-.2,f=WD(14,'túa')-.3,h=WD(14,'hầu')-.1,v=WD(14,'vậy')-.35;heap(1,2.6);dew.forEach(d=>d.visible=true);if(t<v){life(t);light(1)}
    // "Vậy mà...": sang khu vườn khác, đất còn nguyên, trời còn mưa, dừng đúng khung mở đầu
    else{heap(0);cover.visible=slot.visible=true;cover.position.set(0,(SY+.1)/2-.01,Z1+.012);rain(t-b,.55);light(.72)}
    for(let i=0;i<22;i++){const s=m+i*.055;if(t<s||t>v)continue;const u=lin(s,s+.45,t),x=EX+(.10+.085*(i%7))*(i%2?1:-1)*sm(0,1,u)*(i%3?1:.5),z=.62-.10*(i%4),up=lin(f+i*.10,f+1.5+i*.10,t),g=up>0;if(up>=1)continue;const y=GY+.16*(1-u)*0+(g?3.4*up*up+.25*up:0);an(KA,i,t,x+(i%2?1:-1)*up*.9+.05*Math.sin(t*6+i)*up,y,z-.4*up,.115,{ry:i%2?0:Math.PI,rz:g?.55:0,go:g?20:u<1?12:0})}
    if(t>v){const u=sm(v-.5,b-.05,t);queen(t,mix(2.9,1.6,u),GY+mix(2.2,1.55,u),.52,.40,{ry:Math.PI,rz:-.25,fly:true,w:true})}
    if(t<v)C([1.0,4.0,9.0],[0,2.75,.3],[.8,5.0,8.2],[0,3.75,.2],sm(f-.2,h+.4,t),28);else C([1.05,4.4,10.4],[.05,2.98,.2],[.9,4.3,9.2],[.05,2.95,.2],lin(v,b-.05,t),28)}
  if(n<12)cover.position.set(0,(SY+.1)/2-.01,Z1+.012);
  sw.forEach(s=>s.end());const lit=cl((sun.intensity-.35)/1.35);
  // tên kênh sơn trên hàng rào, lúc thấy cả khu vườn
  return()=>{const v=n===1?1-sm(WD(1,'đáp')-.2,WD(1,'đáp')+.2,t):n===12?sm(WD(12,'dưới'),WD(12,'dưới')+.4,t)*(1-sm(b-.9,b-.5,t)):n===14?t>WD(14,'vậy')-.35?1:1-sm(WD(14,'túa')-.6,WD(14,'túa')-.3,t):0;sign([.02,SY+.66,Z0+.15],1.15,.85*v*lit,{c:'#6b4423'});ui()}},
 {keep:['cơn mưa','kiến chúa','góc vườn','đôi cánh','đường chạy','kiến nhà','bụng căng','từng viên','miệng hang','căn phòng','bít kín','lương khô','kẻ thù','đồ ăn','bóng tối','hạt cát','hai tuần','ấu trùng','trắng bóc','ngóc đầu','kho lương','bắp thịt','thức ăn','từng giọt','mấy tuần','đứa đầu','kiến thợ','cánh cửa','mặt đất','mẩu bánh','hai tháng','nhịn đói','mưa lớn','ngập phòng','miệng hang','vài năm','cắt đôi','đầu đũa','thành phố','đường hầm','hai chục','mặt trời','mở toang','lên trời','vậy mà']});
