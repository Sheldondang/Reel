// Tập: Khi nhà bạn có một con gián. Hình bản nháp và bản cuối do Blender vẽ (phim.blend, tạo từ chính cảnh này bằng
// lib/tao-blend.mjs). mat(tên, màu) đặt tên chất liệu cho Blender. Thêm hay bớt vật thì chạy lại lib/tao-blend.mjs.
import {THREE,L,S,add,grp,rb,bx,sp,cap,cy,tex,col,T,Swarm,mergeGeometries,mkHand,mkGrip,hemi,sun,T0,TE,WD,TM,cl,mix,sm,lin,pop,hsh,C,tag,sign,pill,mark,timeTag,puff,puffReset,run,O2,X,W,proj} from '/lib/engine.js';
const mat=(k,c,o={})=>{const m=L(c,o);m.name=k;return m};
// ===== căn bếp: nền FY, chân tủ rỗng cao HH, thân tủ, mặt bếp
const FY=.5,X0=-1.6,X1=1.6,Z0=-.95,Z1=1.05,HH=.56,BY=FY+HH,CT=FY+1.42,CX0=-1.42,CX1=.66,CZ=.02,WZ=Z0+.12;
const room=grp();
bx(room,X1-X0+.14,.16,Z1-Z0+.14,mat('go',0xb87a45),0,.08,.05,.03);
bx(room,X1-X0,.26,Z1-Z0,mat('betong',0xcfc4b4),0,.29,.05,.01);
{const t=tex(768,512,(g,w,h)=>{const s=128;for(let i=0;i<6;i++)for(let j=0;j<4;j++){g.fillStyle=(i+j)%2?'#f2e8d8':'#8fb8ad';g.fillRect(i*s,j*s,s,s)}g.strokeStyle='#7d8f86';g.lineWidth=5;for(let i=0;i<=6;i++){g.beginPath();g.moveTo(i*s,0);g.lineTo(i*s,h);g.stroke()}for(let j=0;j<=4;j++){g.beginPath();g.moveTo(0,j*s);g.lineTo(w,j*s);g.stroke()}});
 add(room,new THREE.BoxGeometry(X1-X0,.08,Z1-Z0),mat('gach',0xffffff,{map:t}),0,FY-.04,.05)}
bx(room,X1-X0,3.1,.12,mat('tuong',0xf0d9a8),0,FY+1.55,Z0+.06,.02);
bx(room,.12,3.1,Z1-Z0-.5,mat('tuong',0xe8cd98),X0+.06,FY+1.55,-.15,.02);
// gạch men ốp sau bếp
for(let i=0;i<8;i++)for(let j=0;j<2;j++)bx(room,.255,.255,.02,mat('men',(i+j)%2?0xf7f1e4:0xdfeae4),CX0+.13+i*.262,CT+.18+j*.262,WZ+.012,.012,O2);
// ===== tủ bếp
const cab=grp(),wood=()=>mat('go',0xc98d56),woodD=()=>mat('go',0x8a5a35);
bx(cab,CX1-CX0,.05,CZ-WZ,wood(),(CX0+CX1)/2,BY+.025,(CZ+WZ)/2,.008);
for(const x of[CX0+.025,CX1-.025]){bx(cab,.05,CT-BY,CZ-WZ,wood(),x,(CT+BY)/2,(CZ+WZ)/2,.008);bx(cab,.05,HH,CZ-WZ,woodD(),x,FY+HH/2,(CZ+WZ)/2,.008)}
bx(cab,.05,CT-BY-.05,CZ-WZ-.02,wood(),-.28,(CT+BY)/2,(CZ+WZ)/2,.008);
bx(cab,CX1-CX0,CT-BY,.03,mat('go',0x9c6a40),(CX0+CX1)/2,(CT+BY)/2,WZ+.02,.005,O2);
const HZ=-.40;bx(cab,CX1-CX0-.1,HH,.03,mat('go',0x5e3c24),(CX0+CX1)/2,FY+HH/2,HZ-.015,.005,O2);
bx(cab,CX1-CX0+.12,.09,CZ-WZ+.1,mat('da',0xe9e4dc),(CX0+CX1)/2,CT+.045,(CZ+WZ)/2+.03,.025);
// cánh tủ phải (đóng), cánh tủ trái mở ra để thấy ống nước
{const d=grp(cab);bx(d,.44,CT-BY-.06,.05,mat('son',0x5f9e92),-.03,(CT+BY)/2,CZ+.03,.015);bx(d,.44,CT-BY-.06,.05,mat('son',0x5f9e92),.42,(CT+BY)/2,CZ+.03,.015);for(const x of[.13,.26])add(d,cap(.014,.14),mat('kimloai',0xd9d2c4),x,(CT+BY)/2+.1,CZ+.08,0,0,0,O2)}
const doorL=grp(cab);bx(doorL,.56,CT-BY-.06,.05,mat('son',0x5f9e92),.28,0,0,.015);add(doorL,cap(.014,.14),mat('kimloai',0xd9d2c4),.47,.1,.05,0,0,0,O2);doorL.position.set(CX0+.02,(CT+BY)/2,CZ+.03);
const doorR=grp(cab);bx(doorR,.56,CT-BY-.06,.05,mat('son',0x5f9e92),-.28,0,0,.015);add(doorR,cap(.014,.14),mat('kimloai',0xd9d2c4),-.47,.1,.05,0,0,0,O2);doorR.position.set(-.27,(CT+BY)/2,CZ+.03);
// tấm chân tủ, hở một kẽ sát sàn
const GAP=.07,kick=grp(cab);bx(kick,CX1-CX0,HH-GAP,.05,mat('son',0x4b8176),0,-(HH-GAP)/2,0,.01);kick.position.set((CX0+CX1)/2,BY,CZ-.03);
const seal=add(cab,cap(.036,CX1-CX0-.06),mat('keo',0xfffdf6),(CX0+CX1)/2,FY+.035,CZ+.01,0,0,Math.PI/2,O2);
// bồn rửa, vòi, ống nước
const SX=-.86;{bx(cab,.72,.03,.5,mat('kimloai',0xc9d2d6),SX,CT+.092,-.36,.012,O2);bx(cab,.6,.012,.38,mat('kimloai',0x8f9aa0),SX,CT+.108,-.36,.005,O2);bx(cab,.6,.3,.4,mat('kimloai',0xb4bec3),SX,CT-.13,-.36,.05);
 const c=new THREE.CatmullRomCurve3([[0,0,0],[0,.34,0],[0,.48,.06],[0,.5,.18],[0,.42,.27]].map(p=>new THREE.Vector3(...p)));add(cab,new THREE.TubeGeometry(c,40,.028,14),mat('kimloai',0xdfe5e8),SX,CT+.09,-.7);bx(cab,.16,.03,.03,mat('kimloai',0xdfe5e8),SX+.1,CT+.16,-.7,.012,O2)}
const PZ=-.2;{const c=new THREE.CatmullRomCurve3([[0,.18,0],[0,-.02,0],[0,-.16,0],[.05,-.25,0],[.13,-.25,0],[.19,-.17,0],[.27,-.12,0],[.42,-.11,0],[.57,-.11,0]].map(p=>new THREE.Vector3(...p)));add(cab,new THREE.TubeGeometry(c,80,.05,18),mat('nhua',0xeef0ee),SX,CT-.42,PZ);add(cab,cy(.085,.03),mat('nhua',0xc4cccf),-.32,CT-.53,PZ,0,0,Math.PI/2,O2)}
const nut=grp(cab);{const g=new THREE.CylinderGeometry(.082,.082,.09,8);add(nut,g,mat('nhua',0xc4cccf));nut.position.set(SX,CT-.44,PZ)}
const drop=add(S,sp(.026,1,1.35,1),mat('nuoc',0x8fd0f0),0,0,0,0,0,0,null),pool=add(S,sp(.13,1,.07,.8),mat('nuoc',0x8fd0f0),SX+.02,BY+.055,PZ,0,0,0,null);
// kệ, hũ, ấm, ly nước
{const k=grp(room);bx(k,1.3,.05,.3,mat('go',0xb87a45),-.72,CT+1.02,WZ+.15,.012);const jar=(x,c,h,r=.1)=>{add(k,cy(r,h),mat('son',c),x,CT+1.045+h/2,WZ+.15);add(k,cy(r*.9,.05),mat('go',0x8a5a35),x,CT+1.07+h,WZ+.15,0,0,0,O2)};jar(-1.2,0xe07a5f,.24);jar(-.94,0xf2cc8f,.3,.11);jar(-.66,0x81b29a,.2);jar(-.4,0xf4f1de,.26,.09)}
{const w=grp(room);bx(w,.74,.92,.05,mat('go',0xe9dcc6),.36,CT+.98,WZ+.02,.02);bx(w,.62,.8,.03,mat('kinh',0x26365e),.36,CT+.98,WZ+.045,.008,O2);bx(w,.035,.8,.03,mat('go',0xe9dcc6),.36,CT+.98,WZ+.065,.006,O2);bx(w,.62,.035,.03,mat('go',0xe9dcc6),.36,CT+.98,WZ+.065,.006,O2);add(w,sp(.075,1,1,.2),mat('trang',0xfff3c4),.5,CT+1.16,WZ+.066,0,0,0,null)}
const glass=grp();add(glass,cy(.075,.2,.062),mat('ly',0xcfe9f2),0,.1,0,0,0,0,O2);add(glass,cy(.064,.13,.056),mat('nuoc',0x8fd0f0),0,.075,0,0,0,0,null);glass.position.set(-.18,CT+.09,-.1);
// tủ lạnh
{const f=grp(room);bx(f,.74,2.25,.86,mat('son',0xf3ece0),1.16,FY+1.2,-.38,.08);bx(f,.7,.02,.02,mat('son',0xbfb5a4),1.16,FY+1.62,.056,.004,O2);for(const[y,h]of[[1.95,.34],[1.25,.5]])add(f,cap(.02,h),mat('kimloai',0xd9d2c4),.9,FY+y,.085,0,0,0,O2);for(const x of[.9,1.42])for(const z of[-.7,-.05])add(f,cy(.035,.09),mat('nhua',0x4a4540),x,FY+.045,z,0,0,0,O2);bx(f,.13,.1,.015,mat('son',0xe07a5f),1.3,FY+1.98,.06,.01,O2);bx(f,.1,.13,.015,mat('son',0xf2cc8f),1.08,FY+1.86,.06,.01,O2)}
// đèn trần
const lamp=grp(room);{bx(lamp,.06,.05,1.3,mat('go',0xe9dcc6),0,.62,-.42,.02);add(lamp,cy(.012,.5),mat('nhua',0x4a4540),0,.36,0,0,0,0,null);add(lamp,cy(.08,.2,.24),mat('son',0xe07a5f),0,.08,0);add(lamp,sp(.075),mat('bongden',0xfff6cf),0,-.03,0,0,0,0,null);lamp.position.set(-.15,FY+2.5,.3)}
const lampL=new THREE.PointLight(0xffc98a,0,6,1.2);lampL.position.set(-.15,FY+2.3,.4);S.add(lampL);
// thùng rác có bịch cột chặt, hộp đựng đồ ăn
const bin=grp();add(bin,cy(.2,.42,.16),mat('nhua',0x6d8fb3),0,.21,0);bin.bag=grp(bin);add(bin.bag,sp(.19,1,.62,1),mat('bich',0x3d4650),0,.45,0);add(bin.bag,sp(.055,1,1.3,1),mat('bich',0x3d4650),0,.6,0,0,0,0,O2);for(const s of[-1,1])add(bin.bag,sp(.07,1.2,.5,.5),mat('bich',0x3d4650),s*.07,.66,0,0,0,s*.6,O2);bin.position.set(-1.25,FY,.62);
const foods=[0xf2cc8f,0xe07a5f,0x81b29a].map((c,i)=>{const g=grp();bx(g,.26,.17,.2,mat('ly',0xe3eef0),0,.085,0,.03,O2);bx(g,.22,.11,.16,mat('son',c),0,.07,0,.03,null);g.lid=bx(g,.28,.04,.22,mat('nhua',0x5f9e92),0,.19,0,.015,O2);g.position.set(-.18+i*.31,CT+.09,-.42);return g});
const crumb=Array.from({length:14},(_,i)=>add(S,sp(.018+.012*hsh(i)),mat('vun',0xd9a35c),-.45+hsh(i*3)*1.0,CT+.1,-.25+hsh(i*7)*.25,0,0,0,null));
// ===== con gián (gộp khối, tô màu đỉnh). Đầu theo +x, dài khoảng 2 đơn vị
const tube=(pts,r,n=10,k=7)=>{const c=new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p)));const g=new THREE.TubeGeometry(c,n,r,k);const p=g.attributes.position,v=new THREE.Vector3(),q=new THREE.Vector3();for(let i=0;i<=n;i++){c.getPointAt(i/n,q);const s=mix(1,.35,i/n);for(let j=0;j<=k;j++){const a=i*(k+1)+j;v.fromBufferAttribute(p,a).sub(q).multiplyScalar(s).add(q);p.setXYZ(a,v.x,v.y,v.z)}}return g};
const roachG=(ph,young,ghost)=>{const P=[],a=(g,c)=>P.push(col(g,c));const leg=young?0x6b4527:0x8a5426;
 if(young){for(let i=0;i<7;i++){const u=i/6,r=.30*Math.sin(.55+u*1.95);a(T(sp(1,.17,.13,r,18),.35-u*1.0,.2,0),0x35200f)}a(T(sp(1,.62,.035,.085,18),-.15,.325,0),0xd2a565);a(T(sp(1,.27,.13,.29,22),.52,.22,0),0x3b2412);a(T(sp(1,.13,.03,.09,14),.52,.345,0),0xd2a565)}
 else{a(T(sp(1,.86,.13,.33,26),-.16,.2,0),0x4a2813);for(const s of[1,-1])a(T(sp(1,.92,.085,.235,30),-.25,.275+.012*s,s*.105,0,s*.03,0),s>0?0x9a5826:0x8c4e20);a(T(sp(1,.045,.02,.6,8),-.22,.372,.0,0,Math.PI/2,0).scale(1,1,1),0x5e3415);a(T(sp(1,.27,.12,.315,26),.62,.275,0),0xc08a4c);for(const s of[1,-1])a(T(sp(1,.2,.035,.052,14),.62,.372,s*.105),0x2e190c)}
 a(T(sp(.135,.95,1,1.1,18),.86,.19,0),young?0x4a2d17:0x9a6334);for(const s of[1,-1]){a(T(sp(.05,1,1.2,.7,12),.90,.235,s*.115),0x140c08);
  a(tube([[.95,.24,s*.06],[1.2,.40+.05*ph,s*.22],[1.55,.44+.07*ph*s,s*(.42+.05*ph)],[1.95,.30-.05*ph,s*(.52-.09*ph)]],.017,18),young?0x5a3a1e:0x8a5a2c);
  for(let i=0;i<3;i++){const w=((i+(s>0?0:1))%2?1:-1)*ph*.13,x=.52-i*.27,dx=[.34,-.06,-.42][i],lz=[.62,.74,.72][i],lift=Math.max(0,w)*.5;a(tube([[x,.16,s*.16],[x+dx*.35+w*.5,.27+lift,s*(.16+lz*.45)],[x+dx*.5+w*.7,.24+lift,s*(.16+lz*.6)]],.047,6),leg);a(tube([[x+dx*.48+w*.7,.25+lift,s*(.16+lz*.58)],[x+dx*.8+w,.1+lift,s*(.16+lz*.85)],[x+dx*1.15+w*1.1,.015+lift,s*(.16+lz*1.05)]],.028,8),leg)}
  if(!young)a(tube([[-.92,.2,s*.1],[-1.12,.2,s*.2]],.028,4),0x7a4a26)}
 return mergeGeometries(P.map(g=>{g.deleteAttribute('uv');return g}))};
const pair=(young,n)=>[-1,1].map(ph=>{const s=new Swarm(roachG(ph,young),n);s.a.material.name=young?'gianCon':'gian';return s});
const RA=pair(false,46),RN=pair(true,70),sw=[...RA,...RN];
// đặt một con: chân đổi dáng khi đang chạy (go = bước/giây)
const ro=(P,i,t,x,y,z,s,ang,o={})=>{const g=o.go===undefined?0:o.go,p=P[g?Math.floor(t*g+hsh(i)*2)&1:Math.floor(t*1.3+hsh(i)*7)%5===0?1:0];if(o.wall)p.lay(x,y,z,s,ang,o.c||null);else p.put(x,y+(o.flip?.42*s*o.flip:0),z,s,(o.flip||0)*Math.PI,ang,0,o.c||null)};
const PALE=new THREE.Color(.60,.56,.55),SICK=new THREE.Color(1,.72,.78);
const AS=.105,NS=.040;
// ổ trong chân tủ: con lớn, con nhỏ, trên sàn và trên vách
const NA=[],NN=[];for(let i=0;i<13;i++)NA.push({x:-1.02+(i%7)*.215+.05*hsh(i),z:-.30+(i>6?.17:0)+.05*hsh(i*3),a:hsh(i*5)*6.28,w:0});for(let i=0;i<9;i++)NA.push({x:-.98+i*.18+.04*hsh(i),y:FY+.17+.13*hsh(i*2),a:hsh(i*11)*6.28,w:1});
for(let i=0;i<22;i++)NN.push({x:-1.05+hsh(i*13)*1.45,z:-.33+hsh(i*17)*.32,a:hsh(i*19)*6.28,w:0});for(let i=0;i<14;i++)NN.push({x:-1.02+hsh(i*23)*1.4,y:FY+.10+.24*hsh(i*29),a:hsh(i*31)*6.28,w:1});
const nest=(t,o={})=>{const f=(L_,P,s,k0,n)=>L_.slice(0,n).forEach((q,i)=>{const dead=o.dead?sm(0,1,o.dead*L_.length*1.3-((i*7)%L_.length)):0;if(o.leave&&o.leave(i,k0))return;const j=.006*Math.sin(t*2.1+i*1.7)*(1-dead),c=dead>.55?PALE:o.c||null;if(q.w){const y=mix(q.y,FY+.03,dead);if(dead>.5)ro(P,i+k0,t,q.x,FY+.005,-.2+.1*hsh(i),s,q.a,{flip:1,c});else ro(P,i+k0,t,q.x+j,y,HZ+.004,s,q.a+.12*Math.sin(t*1.4+i),{wall:1,c})}else ro(P,i+k0,t,q.x+j,FY+.002,q.z,s,q.a+.12*Math.sin(t*1.7+i)*(1-dead),{flip:dead>.5?1:0,c})});if(o.a!==0)f(NA,RA,AS,0,o.a??NA.length);if(o.n!==0)f(NN,RN,NS,100,o.n??NN.length)};
// phân đen lấm tấm
const dirt=Array.from({length:90},(_,i)=>{const w=i%3===0,m=add(S,sp(.0075+.006*hsh(i),1.4,.7,1,8),mat('phan',0x20130b),-1.08+hsh(i*3.3)*1.6,w?FY+.12+.38*hsh(i*5.1):FY+.005,w?HZ+.003:-.36+hsh(i*7.7)*.29,0,hsh(i)*3,0,null);return m});
const SEEN=dirt.filter((m,i)=>i%3).map(m=>m.position).filter(q=>q.x>-.7&&q.x<-.1&&q.z>-.3).sort((a,b)=>{const d=q=>Math.min(...NA.slice(0,13).map(n=>Math.hypot(n.x-q.x,n.z-q.z)));return d(b)-d(a)})[0];
// con cái mang bọc trứng
const mom=grp();{const m=new THREE.Mesh(roachG(-1,false),new THREE.MeshLambertMaterial({vertexColors:true}));m.material.name='gian';m.castShadow=true;mom.add(m);const o=grp(mom);for(let i=0;i<9;i++)add(o,sp(1,.055,.125,.155,16),mat('boctrung',i%2?0x6e3420:0x86452a),-1.0-i*.066,.2,0,0,0,0,null);mom.o=o}
const bad=Array.from({length:18},(_,i)=>add(S,sp(.013+.006*hsh(i),1.5,.7,1,10),mat('ba',0xc2476b),0,0,0,0,hsh(i)*3,0,null));
// ===== bàn tay và dụng cụ
const slip=grp();{const s=new THREE.Shape();s.moveTo(-.34,0);s.bezierCurveTo(-.36,.17,-.12,.17,.02,.115);s.bezierCurveTo(.16,.08,.33,.14,.33,0);s.bezierCurveTo(.33,-.13,.16,-.08,.02,-.105);s.bezierCurveTo(-.12,-.16,-.36,-.16,-.34,0);const g=new THREE.ExtrudeGeometry(s,{depth:.055,bevelEnabled:true,bevelSize:.012,bevelThickness:.012,bevelSegments:3,curveSegments:24}).rotateX(-Math.PI/2);add(slip,g,mat('caosu',0x4f7cac));for(const k of[1,-1]){const c=new THREE.CatmullRomCurve3([[-.17,.06,0],[-.1,.13,k*.05],[.02,.12,k*.11],[.08,.05,k*.105]].map(p=>new THREE.Vector3(...p)));add(slip,new THREE.TubeGeometry(c,20,.018,10),mat('caosu',0xf4d35e),0,0,0,0,0,0,O2)}const h=mkGrip(.05,.38,0,0xe07a5f);h.rotation.set(Math.PI/2,0,0);h.position.set(.25,.03,0);h.scale.setScalar(.95);slip.add(h);slip.h=h}
const can=grp();add(can,cy(.13,.46),mat('son',0xd9534f),0,0,0);add(can,cy(.132,.16),mat('son',0xfff3dc),0,0,0,0,0,0,null);add(can,sp(.13,1,.45,1),mat('kimloai',0xd9d9d9),0,.23,0);add(can,cy(.045,.09),mat('nhua',0x4a4540),0,.32,0);{const k=mkGrip(.13,.35,-.45,0xe07a5f);k.position.set(0,-.03,0);can.add(k)}
const cloth=grp();{bx(cloth,.5,.05,.36,mat('vai',0xf4d35e),-.06,.025,-.05,.02,O2);const h=mkHand(0xe07a5f);h.rotation.set(-1.25,0,-.5);h.position.set(.02,.11,.02);h.scale.setScalar(.9);cloth.add(h);cloth.h=h}
const wrench=grp();{bx(wrench,.6,.05,.03,mat('kimloai',0xaab4ba),.42,0,0,.015);for(const s of[1,-1])bx(wrench,.2,.05,.05,mat('kimloai',0xaab4ba),0,s*.112,0,.015,O2);bx(wrench,.05,.27,.05,mat('kimloai',0xaab4ba),.12,0,0,.015,O2);const h=mkGrip(.03,.2,0,0xe07a5f);h.position.set(.62,0,0);h.rotation.x=-Math.PI/2;wrench.add(h)}
const gel=grp();{add(gel,cy(.075,.62),mat('ly',0xe8f0f2),0,.35,0);add(gel,cy(.079,.34),mat('ba',0xc98a3c),0,.26,0,0,0,0,null);add(gel,cy(.012,.12,.03),mat('nhua',0xf3ece0),0,-.01,0,Math.PI,0,0,O2);add(gel,cy(.095,.025),mat('nhua',0x4f7cac),0,.67,0,0,0,0,O2);add(gel,cy(.022,.2),mat('nhua',0x4f7cac),0,.77,0,0,0,0,O2);const h=mkGrip(.075,.55,-.5,0xe07a5f);h.position.set(0,.56,0);h.scale.setScalar(.95);gel.add(h)}
const GZ=CZ-.06,GX=[-.95,-.62,-.29,.04,.37],gels=GX.map((x,i)=>add(S,sp(.034,1.15,.6,1),mat('ba',0xc98a3c),x,FY+.012,GZ,0,0,0,O2));
const trap=grp();bx(trap,.52,.02,.34,mat('giay',0xf4d35e),0,.01,0,.008);bx(trap,.44,.008,.26,mat('keodinh',0xd8c98a),0,.024,0,.003,null);trap.position.set(1.12,FY,.42);
const vac=grp();{bx(vac,.4,.08,.13,mat('nhua',0x4a4540),0,.04,0,.03);add(vac,cy(.04,.95),mat('kimloai',0xaab4ba),0,.5,.16,.35,0,0);add(vac,cy(.10,.30),mat('nhua',0x4f7cac),0,.44,.14,.35,0,0);add(vac,cy(.104,.12),mat('kinh',0xbfe0ea),0,.33,.10,.35,0,0);const h=mkGrip(.045,.35,-.35,0xe07a5f);h.position.set(0,.78,.26);vac.add(h)}
const gunS=grp();{bx(gunS,.10,.10,.72,mat('son',0xf3ece0),0,0,0,.03);bx(gunS,.105,.105,.2,mat('son',0x4f7cac),0,0,-.12,.02,null);add(gunS,new THREE.ConeGeometry(.035,.2,14),mat('nhua',0xf4d35e),0,0,-.46,-Math.PI/2,0,0,O2);const h=mkGrip(.06,.3,-.35,0xe07a5f);h.rotation.x=-Math.PI/2;h.position.set(0,0,.24);gunS.add(h)}
const carton=grp();{const m=()=>mat('carton',0xc79a63);bx(carton,.62,.03,.46,m(),0,.015,0,.004);for(const s of[1,-1]){bx(carton,.62,.42,.025,m(),0,.22,s*.22,.004);bx(carton,.025,.42,.46,m(),s*.3,.22,0,.004)}carton.f=[1,-1].map(s=>{const g=grp(carton);g.position.set(s*.3,.43,0);bx(g,.3,.02,.44,m(),-s*.15,0,0,.004);g.s=s;return g});bx(carton,.1,.012,.47,mat('bangkeo',0xe3c48e),0,.45,0,.003,null);carton.tape=carton.children[carton.children.length-1];bx(carton,.62,.4,.006,mat('carton',0xb98a54),0,.22,.236,.002,null)}
const carry=[-1,1].map(s=>{const h=mkHand(0xe07a5f);h.scale.setScalar(.95);h.s=s;add(h,cy(.2,3.2,.24),mat('tay_ao',0xe07a5f),0,-4.2,0);return h});
// vạch mùi, bọt sáng
const scent=Array.from({length:7},(_,i)=>{const c=new THREE.CatmullRomCurve3(Array.from({length:9},(_,k)=>new THREE.Vector3(.03*Math.sin(k*1.5+i),k*.055,.015*Math.cos(k+i))));return add(S,new THREE.TubeGeometry(c,30,.009,8),mat('mui',0xf6a5c0),0,0,0,0,0,0,null)});
// ===== phòng tắm (nhà bên, cách xa)
const BX=9,bath=grp();bath.position.x=BX;{bx(bath,3.34,.16,2.14,mat('go',0xb87a45),0,.08,.05,.03);bx(bath,3.2,.26,2,mat('betong',0xcfc4b4),0,.29,.05,.01);const t=tex(768,512,(g,w,h)=>{const s=64;for(let i=0;i<12;i++)for(let j=0;j<8;j++){g.fillStyle=(i+j)%2?'#eef4f6':'#9fc4d6';g.fillRect(i*s,j*s,s-3,s-3)}});add(bath,new THREE.BoxGeometry(3.2,.08,2),mat('gachtam',0xffffff,{map:t}),0,FY-.04,.05);bx(bath,3.2,3.1,.12,mat('tuong',0xcfe3ea),0,FY+1.55,Z0+.06,.02);bx(bath,.12,3.1,1.5,mat('tuong',0xc0d8e2),X0+.06,FY+1.55,-.15,.02);
 for(let i=0;i<12;i++)for(let j=0;j<5;j++)bx(bath,.252,.252,.02,mat('men',j===4?0x6aa2bd:0xf5f9fa),-1.42+i*.26,FY+.14+j*.26,WZ+.012,.012,O2);
 bx(bath,1.5,.62,.8,mat('su',0xfbfaf6),.72,FY+.36,-.4,.16);bx(bath,1.28,.03,.58,mat('su',0xd5dee2),.72,FY+.665,-.4,.012,O2);add(bath,cap(.03,.2),mat('kimloai',0xdfe5e8),.1,FY+.98,-.74,0,0,0,O2);add(bath,cap(.026,.18),mat('kimloai',0xdfe5e8),.1,FY+1.08,-.64,Math.PI/2,0,0,O2);
 add(bath,cy(.09,.6,.13),mat('su',0xfbfaf6),-.85,FY+.3,-.5);add(bath,sp(.32,1,.42,.8),mat('su',0xfbfaf6),-.85,FY+.68,-.48);bx(bath,.6,.8,.04,mat('guong',0xbcd3dc),-.85,FY+1.75,WZ+.04,.03);bx(bath,.62,.05,.36,mat('vai',0xe07a5f),-.85,FY+.02,.02,.02,O2)}
// ===== chuyển động
const dyn=[...bad,slip,can,cloth,wrench,gel,trap,vac,gunS,carton,mom,drop,pool,bath,bin,glass,...foods,...crumb,...gels,...scent,...carry];
const CW=[[1.0,3.7,11.4],[0,1.62,0]],CF=[[.5,2.7,6.2],[-.2,.72,.25]],CN=[[-.15,2.30,2.95],[-.38,.60,-.10]],CNC=[[-.42,1.85,1.95],[-.46,.57,-.13]];
// e > 0: hướng lấy theo đoạn đường u-e..u+e nên con vật xoay dần ở chỗ rẽ thay vì bật hướng trong một khung
const path=(P,u,e=0)=>{if(e){const[x,z]=path(P,u),[ax,az]=path(P,cl(u-e)),[bx_,bz]=path(P,cl(u+e));return[x,z,Math.atan2(az-bz,bx_-ax)]}u=cl(u)*(P.length-1);const i=Math.min(P.length-2,Math.floor(u)),k=u-i,a=P[i],b=P[i+1];return[mix(a[0],b[0],k),mix(a[1],b[1],k),Math.atan2(-(b[1]-a[1]),b[0]-a[0])]};
const runR=(P,id,t,pts,a,b,s,o={})=>{const u=lin(a,b,t);if(u>=1&&!o.stay)return;const[x,z,g]=path(pts,u,o.e);const go=u>0&&u<1;ro(P,id,t,x,FY+.002,z,s,g+(go?.10*Math.sin(t*17+id):0),{go:go?(o.go||15):0,...o})};
// cả ổ bỏ chạy: xoay người tại chỗ rồi chạy dạt ra hai bên, con ngoài cùng đi trước nên không con nào dính vào con nào
const flee=(t,t0,skip=()=>false)=>{for(const[L_,P,s,k0]of[[NA,RA,AS,0],[NN,RN,NS,100]])L_.forEach((q,i)=>{if(skip(q,i,k0))return;const l=q.x<-.3,st=t0+.45*(l?q.x+1.1:.55-q.x),tn=sm(st,st+.22,t),x=q.x+.006*Math.sin(t*2.1+i*1.7)*(1-tn)+(l?-1:1)*1.5*Math.max(0,t-st-.14);if(Math.abs(x)>1.95)return;const to=l?Math.PI:0,d=Math.atan2(Math.sin(to-q.a),Math.cos(to-q.a)),a=q.a+d*tn+.12*Math.sin(t*(q.w?1.4:1.7)+i)*(1-tn)+.08*tn*Math.sin(t*17+i),go=t>st&&{go:16};q.w?ro(P,i+k0,t,x,q.y,HZ+.004,s,a,{wall:1,...go}):ro(P,i+k0,t,x,FY+.002,q.z,s,a,{...go})})};
const light=(k)=>{hemi.intensity=mix(.62,2.05,k);lampL.intensity=k<1?mix(0,2.6,k):2.6;sun.intensity=mix(.25,1.6,k);S.background.set(0x3b4470).lerp(new THREE.Color(0xf6e8d2),k)};
const spark=(t,a,ui)=>{const k=t-a;if(k<0||k>1.6)return ui;return()=>{ui();for(let i=0;i<7;i++){const q=proj(-1+i*.36,FY+.02,.25+.5*hsh(i)),r=26*Math.sin(cl((k-i*.09)/.7)*Math.PI);if(r<=1)continue;X.save();X.translate(...q);X.fillStyle='#fffbe0';X.strokeStyle='#3a2a22';X.lineWidth=4;X.beginPath();for(let j=0;j<8;j++){const a=j*Math.PI/4,R_=j%2?r*.32:r;X[j?'lineTo':'moveTo'](Math.cos(a)*R_,Math.sin(a)*R_)}X.closePath();X.stroke();X.fill();X.restore()}}};

run(t=>{cloth.h.rotation.x=-1.25;dyn.forEach(o=>o.visible=false);puffReset();sw.forEach(s=>s.begin());let ui=()=>{};light(1);
  kick.scale.y=1;kick.visible=true;seal.visible=false;nut.rotation.y=0;doorL.rotation.y=doorR.rotation.y=0;dirt.forEach(d=>d.visible=true);glass.visible=true;glass.position.set(-.18,CT+.09,-.1);
  let n=TM.lines.length;while(n>1&&t<T0(n)-.12)n--;const a=T0(n)-.12,b=TE(n),k=lin(a,b,t);
  const open_=()=>{kick.visible=false};
  if(n===1){const on=WD(1,'đèn')+.05,hit=WD(1,'bốp')-.02,sw_=WD(1,'hất')-.05,bed=WD(1,'ngủ');light(sm(on-.05,on+.12,t)*(1-sm(bed+.1,bed+.5,t)));
    const run_=[[-.1,.42],[.02,.52],[-.05,.62]];
    if(t<hit){const u=lin(on+.35,hit-.35,t),q=path(run_,u);ro(RA,1,t,q[0],FY+.002,q[1],.12,q[2],{go:u>0&&u<1?14:0})}
    else{const f=lin(sw_,sw_+.8,t);ro(RA,1,t,-.05+f*1.9,FY+.01+Math.sin(f*Math.PI)*.9,.62+f*.9,.12*(1-sm(.85,1,f)),.6+f*9,{flip:1,c:PALE});for(let i=0;i<6;i++){const u=lin(hit,hit+.5,t);puff(-.05+(i-2.5)*.1*(1+u*2),FY+.05+.2*u,.72,.12+.18*u,t<hit+.5?.7*(1-u):0,0xf0e6d6)}}
    if(t>on+.5&&t<sw_+.75){slip.visible=true;slip.h.position.set(.25,.03,0);const d=sm(hit-.14,hit,t),up=sm(hit+.12,hit+.4,t)*(1-sm(sw_-.25,sw_-.05,t)),out_=sm(sw_+.05,sw_+.7,t),in_=1-pop(on+.55,t,.45);slip.position.set(mix(.18,-.02,d)+in_*1.8-.45*sm(sw_-.25,sw_-.05,t)+out_*2.6,FY+.03+(1-d)*.75+up*.45+in_*.4,.62);slip.rotation.set(0,0,mix(.55,0,d)+up*.35)}
    C(CW[0],CW[1],[.5,2.9,7.0],[.05,.78,.35],sm(on+.1,hit-.3,t),28)}
  else if(n===2){const on=WD(2,'sáng')-.05,go=WD(2,'túa')-.05,in_=WD(2,'tọt');light(t<a+.35?0:sm(on-.04,on+.1,t));
    [[[-.1,.50],[-.45,.38],[-.9,.22],[-1.05,-.02],[-1.0,-.2]],[[.12,.58],[.24,.42],[.15,.22],[.3,-.02],[.3,-.2]],[[-.42,.60],[-.62,.48],[-.3,.3],[-.42,-.02],[-.4,-.2]]].forEach((p,i)=>runR(RA,i+1,t,p,go+i*.07,in_+.28+i*.1,.12,{e:.09}));
    const h=WD(2,'dép')-.75,e=1-sm(h,h+.8,t);slip.visible=true;slip.position.set(.72,FY+.03,.80);slip.rotation.set(0,-.12,0);slip.h.position.set(.60+e*1.7,.21,0);
    C([.5,2.9,7.0],[.05,.78,.35],CF[0],CF[1],sm(go,b,t),28);ui=()=>timeTag('Đêm sau',a+.1,a+1.5,t)}
  else if(n===3){const w=WD(3,'nửa')-.1,ct=WD(3,'cắt')-.05,o=WD(3,'ổ')-.25,v=TM.lines[2].words.some(q=>/^vạch/.test(q[0]))?WD(3,'vạch')-.35:1e9,ph=WD(3,'phân',1)-.1;light(mix(1,.72,sm(ct,ct+.6,t)));kick.scale.y=Math.max(.001,1-sm(ct,ct+.55,t));kick.visible=kick.scale.y>.02;nest(t);
    if(t<w+1.6){const u=.5+.5*Math.sin((t-a)*2.2);const x_=sm(a,v,t)*(1-sm(w-.6,w,t));ro(RA,0,t,-.36+.03*u,FY+.002,-.10+.13*u+.17*x_,.12,-1.45,{go:x_>0&&x_<1?6:0})}
    if(v<ct&&t<w-.2)C([-.1,1.6,4.2],[-.36,.72,0],[-.28,1.66,1.30],[-.36,.50,.16],sm(a,v+.2,t),28);else if(t<ct)C(v<ct?[-.28,1.66,1.30]:[-.1,1.6,4.2],v<ct?[-.36,.50,.16]:[-.36,.72,0],[-.2,1.15,2.7],[-.36,.60,0],v<ct?sm(w-.2,w+.8,t):sm(a,ct,t),28);else C([-.2,1.15,2.7],[-.36,.60,0],CN[0],CN[1],sm(ct,ct+.7,t),28);if(t>o)C(CN[0],CN[1],CNC[0],CNC[1],sm(o,b,t),28);
    ui=()=>{if(v<ct)tag('Gián Đức',[-.36+.03*(.5+.5*Math.sin((t-a)*2.2)),FY+.05,.20],330,-250,pop(v+.1,t)*(1-sm(w-.5,w-.3,t)),{bg:'#ffd45e',s:52});tag('Kẽ 5 mm',[-.62,FY+.035,CZ],-60,-330,pop(w,t)*(1-sm(ct-.15,ct,t)),{bg:'#ffd45e',s:50});tag('Phân gián',SEEN.toArray(),150,-560,pop(ph,t),{s:48})}}
  else if(n===4){light(.72);open_();nest(t);const m=WD(4,'mùi')-.05,g=WD(4,'con')-.1,l=WD(4,'lần');scent.forEach((c,i)=>{const u=(t*.38+i/7)%1;c.visible=t>m&&t<g+.6;c.position.set(-.98+i*.2,FY+.06+u*.32,-.12+.05*(i%2));c.scale.setScalar(Math.max(.001,.62*Math.sin(u*Math.PI)*sm(m,m+.4,t)*(1-sm(g+.2,g+.6,t))))});
    runR(RA,3,t,[[1.0,.72],[.75,.55],[.82,.38],[.55,.3],[.4,.12],[.1,.02],[-.05,-.12]],g,b+.1,.115,{go:11,stay:1});
    for(let i=0;i<9;i++)if(t>g-.2){const u=i/8;const q=path([[.75,.55],[.82,.38],[.55,.3],[.4,.12],[.1,.02]],u);puff(q[0]+.02*Math.sin(t*3+i),FY+.05+.015*Math.sin(t*4+i),q[1],.10,.55*sm(g-.2,g+.2,t),0xf6a5c0)}
    if(t<g-.1)C(CNC[0],CNC[1],[-.35,2.1,2.6],[-.42,.66,-.15],k,28);else C([1.15,1.05,2.7],[.55,.50,.25],[.35,1.0,2.3],[.08,.54,-.05],sm(g-.1,b,t),28);ui=()=>tag('Mùi gọi bầy',[scent[3].position.x,scent[3].position.y+.12,scent[3].position.z],200,-400,pop(WD(4,'gọi')-.1,t)*(1-sm(g-.25,g-.1,t)),{bg:'#ffd45e',s:50})}
  else if(n===5){const p=WD(5,'phòng')-.25,x0=WD(5,'xịt',1)-.1,r=WD(5,'rớt')-.15,e=WD(5,'né')-.55;
    if(t<p-.35){open_();light(.85);const ch=WD(5,'chê')-.25,hit=(i,k0)=>!k0&&i%5===1;if(t<ch)nest(t,{leave:(i,k0)=>t>r&&hit(i,k0)});else flee(t,ch,(q,i,k0)=>hit(i,k0));
      if(t>r)NA.forEach((q,i)=>{if(i%5!==1)return;const f=lin(r+i*.02,r+.38+i*.02,t),z=.18+.14*(i%2);ro(RA,i,t,q.x,(q.w?mix(q.y,FY+.005,f*f):FY+.003+.16*Math.sin(f*Math.PI)),mix(q.w?HZ+.05:q.z,z,f),AS,q.a+f,{flip:q.w?mix(.5,1,f):f,c:f>.9?PALE:null})});
      can.visible=true;const in_=1-pop(a+.15,t,.5);can.position.set(.42+in_*1.6,FY+.52,.62);can.rotation.set(0,0,.95);
      if(t>x0&&t<e+.3)for(let i=0;i<20;i++){const u=(t*2.1+i/20)%1;puff(.12-u*.95+.05*Math.sin(i*3),FY+.70-u*.46+.05*Math.sin(i*5),.5-u*.62,.10+.34*u,.62*(1-u*.8),0xeaf4f0)}
      C([.35,2.6,4.6],[-.16,.80,.1],[.3,3.0,5.2],[-.1,.82,.15],k,28)}
    else{bath.visible=true;light(1);[[[-.4,.85],[-.1,.5],[.3,.60],[.75,.42]],[[1.25,.75],[1.0,.62],[.6,.80],[.2,.68]],[[-1.2,.62],[-.95,.45],[-.7,.62],[-.35,.42]]].forEach((q,i)=>runR(RA,i+2,t,q.map(([x,z])=>[x+BX,z]),p-.2+i*.18,b+.2+i*.1,.165,{go:12,stay:1}));C([BX+.7,3.0,8.4],[BX,1.05,0],[BX+.4,2.8,6.6],[BX,.80,.2],sm(p-.35,b,t),28);ui=()=>timeTag('Vài bữa sau',p-.45,p+1.3,t)}}
  else if(n===6){const l=WD(6,'tối')-.05,c=WD(6,'cột')-.05,h=WD(6,'cất')-.1,z=WD(6,'ấy')-.02;const w=lin(l,c-.1,t);glass.position.set(-.45,CT+.09,-.66);crumb.forEach((q,i)=>{q.visible=t<l+(c-l)*(.25+.6*lin(-.5,.6,q.position.x))});
    if(t>l-.4&&t<c-.08){cloth.visible=true;const e=1-pop(l-.4,t,.4)+sm(c-.05,c+.25,t);cloth.position.set(mix(-.55,.55,w)+.0+e*.2,CT+.095+e*.9,-.12+.09*Math.sin(t*9))}
    bin.visible=t>l-1;bin.bag.scale.set(1,1,1);const kn=pop(c+.1,t,.4);bin.bag.children.forEach((q,i)=>{q.visible=i<1||kn>0;if(i&&kn>0)q.scale.setScalar(kn)});bin.bag.scale.y=t<c?.8:.8+.2*kn;
    foods.forEach((f,i)=>{const s=pop(h+i*.14,t,.35);f.visible=s>0;f.scale.setScalar(Math.max(.001,s));f.lid.position.y=.19+(1-sm(h+.35+i*.14,h+.55+i*.14,t))*.28});
    if(t>z){open_();light(.8);nest(t*1.7);C([-.1,2.4,3.6],[-.36,.70,-.1],CNC[0],CNC[1],sm(z,b,t),28)}else if(t>c-.08&&t<h-.1)C([-.75,2.1,5.2],[-1.05,.95,.4],[-.8,1.9,4.7],[-1.1,.92,.4],lin(c-.12,h,t),28);else C([.3,3.1,6.4],[-.05,2.0,-.2],[.25,3.0,5.8],[-.02,1.98,-.2],lin(a,z,t),28);
    ui=()=>pill('Vẫn khỏe re',W/2-30,430,pop(WD(6,'tỉnh')-.1,t),{bg:'#ffd45e',s:54})}
  else if(n===7){const m=WD(7,'mà')-.35,o=WD(7,'ống')-.45,s=WD(7,'siết')-.35,l=WD(7,'lau')-.05;
    if(t<m){open_();light(.8);nest(t);C(CNC[0],CNC[1],[-.4,2.1,2.8],[-.42,.68,-.15],k*2,28)}
    else{const op=sm(m,m+.5,t);doorL.rotation.y=-2.0*op;doorR.rotation.y=1.75*op;const tight=sm(s+.1,l-.3,t),dry=t>l-.35;pool.visible=!dry||t<l+.6;pool.scale.setScalar(Math.max(.01,(dry?1-sm(l,l+.6,t):mix(.75,1,sm(m,s,t)))));const u=((t-WD(7,'giọt'))*1.5+60.3)%1;drop.visible=t<l-.45;drop.position.set(SX,mix(CT-.53,BY+.07,u*u),PZ+.03);
      if(t>s-.1){wrench.visible=t<l-.12;const e=1-pop(s-.1,t,.3);wrench.position.set(SX+e*1.6,CT-.44,PZ);const tw=.34*Math.sin((t-s)*7)*(t>s-.2?1:0);wrench.rotation.set(Math.PI/2,0,.30+tw);nut.rotation.y=-tw}
      if(t>l-.1){cloth.visible=true;const e=1-pop(l-.1,t,.4);cloth.position.set(SX+.16*Math.sin((t-l)*5),CT+.115+e*.9,-.30+.06*Math.cos((t-l)*5))}
      if(t<l-.12)C([-.35,2.0,4.6],[-.80,1.42,-.1],[-.55,1.75,3.5],[-.83,1.36,-.15],sm(m,s,t),28);else C([-.3,3.1,5.0],[-.72,1.95,-.3],[-.35,3.0,4.6],[-.76,1.95,-.3],lin(l-.12,b,t),28);
      ui=()=>tag('Rịn nước',[SX,CT-.55,PZ+.06],300,-250,pop(o,t)*(1-sm(s-.12,s+.03,t)),{bg:'#ffd45e',s:50})}}
  else if(n===8){const on=WD(8,'đèn')+.1;light(t<a+.3?1-sm(a,a+.3,t):sm(on,on+.15,t));{const c=WD(8,'cất')-.1,o=sm(c+.05,c+.8,t);slip.visible=o<1;slip.position.set(.02+o*2.4,FY+.03+.55*sm(0,.5,o),.88);slip.rotation.set(0,-.12,0);slip.h.position.set(.25+1.9*(1-sm(c-.6,c,t)),.21-.18*sm(c-.6,c,t),0)}C(CF[0],CF[1],[.4,2.5,6.0],[-.1,.85,.2],k,28);const e=WD(8,'êm')-.1;ui=()=>{timeTag('Tuần sau',a+.05,a+1.3,t);mark(true,W/2,470,pop(e,t))}}
  else if(n===9){const g=WD(9,'túa')-.1,nb=WD(9,'nở')-.9,o=WD(9,'kẽ')-.3,w=WD(9,'bọc',1)-.1,m=WD(9,'ba')-.15;
    if(t<o){light(.62);let baby=[-.3,FY+.03,.4],near=9;for(let i=0;i<34;i++){const x=-1.15+hsh(i*3)*1.6,dx=(hsh(i*7)-.5)*1.1;{const q=path([[x,-.15],[x+dx*.25,.12],[x+dx*.7,.38],[x+dx,.62+.35*hsh(i*5)]],1),d=Math.hypot(q[0]+.4,q[1]-.7);if(d<near){near=d;const v=path([[x,-.15],[x+dx*.25,.12],[x+dx*.7,.38],[x+dx,.62+.35*hsh(i*5)]],lin(g+.9*hsh(i*2),g+1.9+1.6*hsh(i*2),t));baby=[v[0],FY+.02,v[1]]}}runR(RN,i,t,[[x,-.15],[x+dx*.25,.12],[x+dx*.7,.38],[x+dx,.62+.35*hsh(i*5)]],g+.9*hsh(i*2),g+1.9+1.6*hsh(i*2),.046,{go:18,stay:1})}C([.3,2.9,4.6],[-.3,.72,.25],[0,2.7,3.5],[-.34,.62,.32],sm(a,o,t),28);ui=()=>tag('Con non 3 mm',baby,190,-420,pop(WD(9,'mè')-.25,t),{bg:'#ffd45e',s:50})}
    else{open_();light(.8);nest(t,{a:5,n:10});mom.visible=true;mom.position.set(-.36+.05*sm(o,b,t),FY+.004,-.06);mom.rotation.set(0,.22+.05*Math.sin(t*2),0);mom.scale.setScalar(.22);C([-.35,2.0,2.2],[-.44,.64,-.1],[-.38,1.75,1.62],[-.40,.50,-.04],sm(o,b,t),28);ui=()=>{tag('Bọc trứng',[-.62,FY+.06,0],30,-400,pop(w,t)*(1-sm(m-.15,m,t)),{bg:'#ffd45e',s:50});tag('30–40 trứng',[-.62,FY+.06,0],30,-400,pop(m,t),{bg:'#ffd45e',s:54})}}}
  else if(n===10){const kh=WD(10,'khoan')-.05,nr=WD(10,'né')-.5,ct=WD(10,'cất')-.1,l=WD(10,'lau')-.3,ba=WD(10,'mua')-.1,c=WD(10,'chấm')-.15,tr=WD(10,'tránh')-.2;open_();light(1);if(t<nr)nest(t,{n:20});else{nest(t,{n:0,leave:i=>i<13});flee(t,nr,(q,i,k0)=>k0?i>19:q.w)}dirt.forEach((q,i)=>{if(i%3&&t>l&&q.position.x<mix(-1.05,.4,lin(l,ba-.25,t))+(t>ba-.3?1:0))q.visible=false});
    if(t<l+.1){can.visible=true;const e=1-pop(a+.1,t,.45)+sm(ct,ct+.5,t);can.position.set(.46+e*1.7,FY+.55,.62);can.rotation.set(0,0,.95+.06*Math.sin(t*22)*(t<kh?1:0))}
    if(t>l-.15&&t<ba+.10){cloth.visible=true;const e=1-pop(l-.15,t,.35);cloth.position.set(mix(-1.05,.4,lin(l,ba-.25,t))-3*sm(ba-.25,ba+.10,t),FY+.01+e*.8,.16+.05*Math.sin(t*11));cloth.h.rotation.x=-1.66}
    const step=(tr+.2-c)/GX.length;gels.forEach((g,i)=>{const s=pop(c+step*(i+.35),t,.25);g.visible=s>0;g.scale.setScalar(Math.max(.001,s))});
    if(t>ba){gel.visible=true;const e=1-pop(ba,t,.45)+sm(tr+.25,tr+.7,t),i=cl((t-c)/step,0,GX.length-.001),j=Math.floor(i),f=i-j,x=t<c?GX[0]:mix(GX[j],GX[Math.min(GX.length-1,j+1)],sm(.6,1,f));const hd=1-sm(c-.45,c,t);gel.position.set(mix(x+.05,-.30,hd)+e*1.3,FY+.10+(t<c?.40*hd:.07*Math.abs(Math.sin(f*Math.PI)))+e*.5,GZ+.03);gel.rotation.set(.5,0,-.4)}
    if(t<l)C([.4,2.6,4.9],[-.12,.86,.1],[.35,2.5,4.7],[-.12,.84,.1],k,28);else if(t<tr)C([.1,2.6,4.3],[-.28,.76,.1],[-.1,2.3,3.4],[-.3,.70,.05],sm(l,c,t),28);else C([-.1,2.3,3.4],[-.3,.70,.05],[.3,2.6,5.4],[-.12,.92,.1],sm(tr,b,t),28);
    ui=()=>{mark(false,W/2,440,pop(kh,t)*(1-sm(ct+.2,ct+.4,t)));if(t<c)tag('Bả gián',[-.225,FY+.75,CZ+.18],-250,-330,pop(ba+.15,t)*(1-sm(c-.4,c-.2,t)),{bg:'#ffd45e',s:52});tag('Bả gián',[GX[1],FY+.03,GZ],120,-430,pop(c+step*1.6,t)*(1-sm(tr,tr+.2,t)),{bg:'#ffd45e',s:52});pill('Xa đồ ăn, trẻ con, chó mèo',W/2-40,430,pop(tr+.15,t),{bg:'#fffaf0',s:46})}}
  else if(n===11){const e=WD(11,'ăn')-.5,l=WD(11,'lết')-.25,p=WD(11,'phân')-.2,d=WD(11,'đám')-.1,x=WD(11,'lịm')-.15;open_();light(.62);dirt.forEach((q,i)=>{if(i%3)q.visible=false});gels.forEach((g,i)=>{g.visible=true;g.scale.setScalar(1-.35*sm(e,l,t)*(i%2))});nest(t,{n:0,leave:i=>i<13});
    GX.forEach((gx,i)=>{const t1=l+i*.06;if(t<t1)return runR(RA,i+40,t,[[gx+.07,-.265],[gx+.17,-.16],[gx+.20,-.08],[gx+.145,GZ+.006]],a+.05+i*.08,e+.2+i*.06,.115,{stay:1,go:12,e:.16});
      const A=path([[gx+.20,-.08],[gx+.145,GZ+.006]],.5)[2],B=path([[gx+.145,GZ],[gx+.05,-.265]],.5)[2],tn=sm(t1,t1+.45,t),v=sm(t1+.2,p+.3+i*.06,t);ro(RA,i+40,t,mix(gx+.145,gx+.05,v)+.006*tn*Math.sin(t*9+i),FY+.002,mix(GZ+.006,-.265,v),.115,A+Math.atan2(Math.sin(B-A),Math.cos(B-A))*tn+.15*tn*Math.sin(t*5+i),{go:v<1?4:0,c:SICK})});
    bad.forEach((m,i)=>{const g=i%GX.length,j=Math.floor(i/GX.length),h=1,s=pop(p+.08*j+.03*g,t,.25);m.visible=s>0;m.scale.setScalar(Math.max(.001,s));m.position.set(GX[g]-.05-.03*j,FY+.008,-.075+.032*((j*7)%3-1))});
    NN.forEach((q,i)=>{if(i===20||i===21)return;if(q.w)return ro(RN,i,t,q.x,q.y,HZ+.004,NS*1.15,q.a,{wall:1});const g=GX[i%5],j=Math.floor(i/5),W_=[[[-.165,-.36],[-.205,-.065]],[[-.125,-.28],[-.135,-.185]],[[-.20,-.28],[-.225,-.05],[-.17,.02],[-.10,.03]],[[-.085,-.36],[-.045,-.175]]][j].map(([x,z])=>[g+x,z]),s0=d+[.22,.1,0,.12][j]+.03*(i%5),u=sm(s0,s0+[.4,.35,.8,.4][j],t),[x_,z_]=path(W_,u),e_=[g-.095,-.07],run=path(W_,u,.12)[2],eat=Math.atan2(z_-e_[1],e_[0]-x_),tn=sm(.8,1,u);
      const dead=i%3!==0?sm(x+.03*i,x+.3+.03*i,t):0;ro(RN,i,t,x_,FY+.002,z_,NS*1.15,run+Math.atan2(Math.sin(eat-run),Math.cos(eat-run))*tn,{go:u>0&&u<1?16:0,flip:dead,c:dead>.5?PALE:null})});
    if(t<l)C([0,2.6,4.1],[-.3,.72,.05],[-.15,2.35,3.2],[-.3,.66,0],sm(a,l,t),28);else C([-.15,2.35,3.2],[-.3,.66,0],[-.36,1.45,1.62],[-.36,.50,-.06],sm(l,d,t),28);
    ui=()=>tag('Phân dính thuốc',bad[7].position.toArray(),-60,370,pop(p+.15,t)*(1-sm(x-.1,x+.1,t)),{bg:'#ffd45e',s:50})}
  else if(n===12){const d=WD(12,'dính')-.2,m=WD(12,'tháng')-.5,h=WD(12,'hút')-.35,s=WD(12,'trám')-.25;light(1);
    // tay đặt bẫy xuống; dính con nào thì tay lấy bẫy đó đi, đặt bẫy mới xong trước chữ "trống trơn"
    const pd=WD(12,'đặt')+.15,q=WD(12,'tiếp'),fresh=t>q+.17,e=1-sm(a+.1,pd,t),sw_=fresh?1-sm(q+.2,q+.58,t):sm(q-.3,q+.15,t),far=e+sw_;trap.visible=true;trap.position.set(1.0+1.7*far,FY+.55*Math.sin(Math.min(1,far)*Math.PI*.5),.5);
    {const H=carry[1],o=fresh?sm(q+.62,q+1.0,t):t<q-.6?sm(pd+.08,pd+.5,t):1-sm(q-.6,q-.3,t);H.visible=t<pd+.5||t>q-.6&&t<q+1.0;H.position.set(trap.position.x+.27+.9*o,trap.position.y+.17+.8*o,.52);H.rotation.set(.25,0,2.45)}
    if(t<h){if(t>d-.9&&!fresh){const v=lin(d-.9,d,t);ro(RA,3,t,mix(.42,.94,v)+1.7*sw_,trap.position.y+.002+.028*sm(.55,.7,v),mix(1.02,.52,v),.12,.77+(v<1?.10*Math.sin(t*17):.06*Math.sin(t*14)),v<1?{go:13}:{})}gels.forEach((g,i)=>g.visible=true);kick.visible=true;C([1.35,2.9,4.2],[.82,.76,.35],[1.25,2.7,3.6],[.88,.68,.4],k*2,28)}
    else{const v=lin(h,s-.1,t);dirt.forEach((q,i)=>q.visible=q.position.x>mix(-1.2,.7,v));kick.visible=t>s-.25;const cl_=sm(s-.25,s+.05,t);kick.scale.y=Math.max(.02,cl_);
      if(t<s){vac.visible=true;const e2=1-pop(h,t,.35)+sm(s-.3,s,t);vac.position.set(mix(-1.0,.5,v)+e2*.5,FY+.01+e2*.7,.02);vac.rotation.set(0,0,.05*Math.sin(t*20))}
      const w=lin(s+.1,b-.1,t);seal.visible=w>0;seal.scale.set(1,Math.max(.01,w),1);seal.position.x=mix(CX0+.03,(CX0+CX1)/2,w);if(w>0){gunS.visible=true;gunS.position.set(mix(CX0+.05,CX1-.05,w),FY+.345,.49);gunS.rotation.set(-.6,0,0)}
      C([.4,2.0,5.4],[-.25,.88,.15],[.2,1.8,4.8],[-.28,.84,.15],sm(h,b,t),28)}
    ui=()=>{tag('Bẫy keo',[1.0,FY+.03,.5],-240,-360,pop(WD(12,'bẫy')-.1,t)*(1-sm(d-.1,d+.1,t)),{bg:'#ffd45e',s:50});timeTag('Cả tháng trống trơn',m,h+.1,t)}}
  else if(n===13){const on=WD(13,'đèn')+.12;seal.visible=true;seal.scale.set(1,1,1);seal.position.x=(CX0+CX1)/2;dirt.forEach(d=>d.visible=false);light(sm(on,on+.12,t));glass.position.y=CT+.09+.35*sm(WD(13,'uống')-.2,on,t)*(1-sm(on+.3,on+.8,t));C(CF[0],CF[1],CW[0],CW[1],sm(on+.3,b,t),28);ui=spark(t,WD(13,'sáng')-.05,()=>{})}
  else{const c=WD(14,'khiêng')-.2,p=WD(14,'để')+.05,g=WD(14,'nếp')-.4,nh=WD(14,'nhúc')-.1,r=WD(14,'và')-.05;seal.visible=true;seal.scale.set(1,1,1);seal.position.x=(CX0+CX1)/2;dirt.forEach(d=>d.visible=false);light(1-sm(r-.1,r+.35,t));
    carton.visible=true;const e=1-sm(c,p,t);carton.position.set(-.55+e*2.4,FY+e*.9,.62);carton.rotation.y=.18;const op=.95*sm(g,nh,t)+.05*Math.sin(t*19)*(t>nh?1:0);carton.f.forEach(q=>q.rotation.z=-q.s*(q.s>0?op*2.25:.12*sm(g,nh,t)));carton.tape.visible=t<g;
    carry.forEach(h=>{const o=sm(p+.15,p+.6,t);h.visible=t<p+.6;h.position.set(carton.position.x+h.s*(.36+.3*o),carton.position.y+.24+.9*o,carton.position.z+.05);h.rotation.set(.25,0,h.s*2.75)});
    if(t>nh-.2){const u=sm(nh-.1,nh+.5,t),w=sm(nh+.55,nh+1.35,t);RA[t<nh+1.35?Math.floor(t*14)&1:Math.floor(t*3)%5===0?1:0].put(mix(-.39,-.69,w),FY+mix(.18,.42,u)+.055*sm(0,.4,w),mix(.58,.64,w),.135,0,mix(1.75,4.0,w)+.06*Math.sin(t*5),mix(1.0,.03,sm(0,.45,w)));}
    if(t<g)C(CW[0],CW[1],[.4,2.6,7.0],[-.2,1.2,.3],sm(p-.3,g,t),28);else C([.35,2.8,4.0],[-.42,.84,.55],[.12,2.75,2.9],[-.46,.84,.6],sm(g,r-.15,t),28);if(t>r-.15)C([.12,2.75,2.9],[-.46,.84,.6],CW[0],CW[1],sm(r-.15,b-.04,t),28);ui=()=>{}}
  if(kick.visible&&kick.scale.y>.9)dirt.forEach(d=>d.visible=false);sw.forEach(s=>s.end());
  // tên kênh: trên gạch ốp bếp ở câu 1, 8, 13 và trên thùng giấy ở câu 14
  const lit=cl((sun.intensity-.25)/1.35,0,1),box=n===14?sm(WD(14,'để')+.3,WD(14,'để')+.7,t):0;
  return()=>{if(n===1||n===8||n===13)sign([.26,CT+.24,WZ+.03],.62,.85*lit,{c:'#2f6f64'});if(box)sign([carton.position.x+.24*Math.sin(.18),carton.position.y+.22,carton.position.z+.24*Math.cos(.18)],.42,box*.9,{ry:.18,c:'#6b4423'});ui()}},
 {keep:['con gián','cái bốp','ba ngả','kẽ tủ','chiếc dép','nửa phân','chân tủ','cả ổ','lớn nhỏ','lấm tấm','tiêu xay','cả bầy','bình xịt','lộp độp','mùi thuốc','phòng tắm','bỏ đói','lau bếp','bịch rác','đồ ăn','hộp kín','tỉnh queo','bồn rửa','ống nước','từng giọt','êm ru','nhỏ xíu','hạt mè','bọc trứng','hạt gạo','mạnh tay','khoan đã','bả gián','trẻ con','chó mèo','gián con','bẫy keo','tủ lạnh','trống trơn','cả tháng','sàn nhà','sáng bóng','thùng giấy','góc bếp','nếp giấy','nhúc nhích']});
