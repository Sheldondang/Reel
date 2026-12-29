// Tập: Khi bạn nuôi cá lóc bông làm cảnh. Hình bản nháp và bản cuối do Blender vẽ (phim.blend, tạo từ chính cảnh này bằng
// lib/tao-blend.mjs). mat(tên, màu) đặt tên chất liệu cho Blender. Thêm hay bớt vật thì chạy lại lib/tao-blend.mjs.
import {THREE,L,S,add,grp,rb,bx,sp,cap,cy,tex,Swarm,mkHand,mkGrip,hemi,sun,T0,TE,WD,TM,cl,mix,sm,lin,pop,hsh,C,tag,sign,pill,mark,timeTag,puff,puffReset,run,O2,W} from '/lib/engine.js';
const mat=(k,c,o={})=>{const m=L(c,o);m.name=k;return m},see=(k,c,a)=>mat(k,c,{transparent:true,opacity:a,depthWrite:false});
const PI=Math.PI,F2=THREE.DoubleSide;
// ===== phòng khách: sàn FY, tủ, hồ kính. Lòng hồ x -TX..TX, y TB..TY, z ZB..ZF; sỏi tới SY
const FY=.30,TX=.98,TB=1.42,SY=1.53,TY=2.66,ZB=-.62,ZF=.40,ZC=-.10,WZ=-.86;
const room=grp();
bx(room,3.5,.20,2.6,mat('go',0xb87a45),0,.10,.12,.03);
bx(room,3.4,.10,2.5,mat('go',0xd9a066),0,FY-.05,.12,.01);
bx(room,3.4,3.7,.12,mat('tuong',0xa9cfc4),0,FY+1.85,WZ-.06,.02);
bx(room,.12,3.7,1.7,mat('tuong',0x98c1b5),-1.64,FY+1.85,-.10,.02);
bx(room,3.4,.14,.05,mat('go',0xf3e9d8),0,FY+.07,WZ+.02,.01);
// tranh, kệ sách, chậu cây
{const p=grp(room);bx(p,.62,.46,.04,mat('go',0x8a5a35),-.95,3.42,WZ+.03,.01);bx(p,.52,.36,.02,mat('giay',0xf4e3c1),-.95,3.42,WZ+.055,.004,null);add(p,sp(.09,1,1,.12),mat('son',0xe07a5f),-.86,3.47,WZ+.066,0,0,0,null);bx(p,.52,.10,.012,mat('la',0x6fa06a),-.95,3.29,WZ+.066,.004,null);
 bx(p,1.1,.05,.24,mat('go',0xb87a45),.78,3.22,WZ+.13,.01);[0xe07a5f,0xf2cc8f,0x3d6f8e,0x81b29a,0xd9a441].forEach((c,i)=>bx(p,.075,.30-.03*(i%3),.18,mat('giay',c),.40+.085*i,3.245+(.30-.03*(i%3))/2,WZ+.13,.008,O2));add(p,cy(.08,.13,.06),mat('su',0xf3ece0),1.12,3.31,WZ+.13,0,0,0,O2);for(let i=0;i<6;i++)add(p,sp(.07,.45,1.5,.45),mat('la',0x5d9a57),1.12+.06*Math.cos(i*1.05),3.44+.02*(i%2),WZ+.13+.05*Math.sin(i*1.05),0,0,-.5*Math.cos(i*1.05),null)}
{const p=grp(room);add(p,cy(.16,.30,.12),mat('su',0xe9dcc6),1.38,FY+.15,.55);for(let i=0;i<9;i++)add(p,sp(.17,.28,1.5,.12),mat('la',0x4f8f57),1.38+.12*Math.cos(i*.7),FY+.50+.05*(i%3),.55+.10*Math.sin(i*.7),0,i*.7,-.55*Math.cos(i*.7),O2)}
// tủ
{const c=grp(room);bx(c,2.2,TB-FY-.12,1.16,mat('go',0x9c6a40),0,(TB+FY)/2-.02,ZC,.03);for(const x of[-.55,.55]){bx(c,1.02,TB-FY-.26,.04,mat('go',0xb87a45),x,(TB+FY)/2-.03,ZF+.10,.02,O2);add(c,sp(.032),mat('kimloai',0xd9d2c4),x-.40*Math.sign(x),(TB+FY)/2+.10,ZF+.14,0,0,0,O2)}bx(c,2.3,.07,1.24,mat('go',0xb87a45),0,TB-.075,ZC,.02)}
// hồ: đáy, sỏi, vách sau, khung, kính trong
const tank=grp();const FR=()=>mat('nhua',0x3b3f45);
bx(tank,2*TX+.08,.05,ZF-ZB+.08,FR(),0,TB-.015,ZC,.008);
bx(tank,2*TX,SY-TB,ZF-ZB-.01,mat('dat',0xc9a876),0,(TB+SY)/2,ZC,.02,null);
bx(tank,2*TX,TY-TB,.02,mat('son',0x4f9fc0),0,(TB+TY)/2,ZB+.01,.002,null);
for(const x of[-TX-.02,TX+.02])for(const z of[ZB-.0,ZF+.0])bx(tank,.035,TY-TB+.03,.035,FR(),x,(TB+TY)/2,z,.006,O2);
for(const z of[ZB,ZF])bx(tank,2*TX+.08,.045,.04,FR(),0,TY+.01,z,.008,O2);for(const x of[-TX-.02,TX+.02])bx(tank,.04,.045,ZF-ZB,FR(),x,TY+.01,ZC,.008,O2);
for(let i=0;i<34;i++)add(tank,sp(.030+.022*hsh(i),1.3,.7,1,10),mat('da',[0xe7d7b8,0xb9a68a,0x8f9aa0,0xd4b483][i%4]),-TX+.06+hsh(i*3)*(2*TX-.12),SY+.008,ZB+.08+hsh(i*7)*(ZF-ZB-.16),0,0,0,null);
add(tank,sp(.17,1.35,.75,.8,18),mat('da',0x7d858a),-.62,SY+.07,-.36,0,.3,0,O2);add(tank,sp(.11,1.2,.8,.9,16),mat('da',0x98a0a2),-.38,SY+.04,-.28,0,0,0,O2);
{const c=new THREE.CatmullRomCurve3([[.30,SY,-.40],[.46,SY+.20,-.36],[.66,SY+.26,-.40],[.86,SY+.46,-.42]].map(p=>new THREE.Vector3(...p)));add(tank,new THREE.TubeGeometry(c,24,.045,10),mat('vocay',0x7a5236),0,0,0,0,0,0,O2)}
const weeds=[[-.84,.62],[-.76,.80],[-.68,.55],[.14,.50],[.22,.66],[.86,.50],[.78,.36],[-.12,.34]].map(([x,h],i)=>{const g=grp(tank);g.position.set(x,SY,-.44+.10*(i%2));for(let j=0;j<4;j++)add(g,sp(.032,1,h/.064,.35,10),mat('la',i%2?0x5fae5a:0x3f8f55),.03*(j-1.5),h/2*(1-.12*j),.02*(j%2),0,0,.10*(1.5-j),null);return g});
const glassF=bx(tank,2*TX,TY-TB,.012,see('kinhho',0xdff3f6,.08),0,(TB+TY)/2,ZF+.004,.002,null),glassS=bx(tank,.012,TY-TB,ZF-ZB,see('kinhho',0xdff3f6,.08),-TX-.008,(TB+TY)/2,ZC,.002,null);
const water=bx(tank,2*TX-.01,1,ZF-ZB-.03,see('nuocho',0x7cc8de,.16),0,0,ZC,.001,null),wtop=bx(tank,2*TX-.01,.012,ZF-ZB-.03,see('matnuoc',0xc4ecf4,.55),0,0,ZC,.001,null);
const setW=y=>{water.scale.y=y-SY;water.position.y=(y+SY)/2;wtop.position.y=y};
// nắp kín, nắp lưới, khóa góc
const lid=grp();bx(lid,2*TX+.10,.05,ZF-ZB+.10,mat('nhua',0x56616b),0,0,0,.015);bx(lid,.30,.04,.05,mat('nhua',0x3b3f45),0,.04,.40,.01,O2);
const net=grp();for(const z of[-1,1])bx(net,2*TX+.10,.05,.05,mat('kimloai',0xaab4ba),0,0,z*(ZF-ZB)/2,.01,O2);for(const x of[-1,1])bx(net,.05,.05,ZF-ZB,mat('kimloai',0xaab4ba),x*(TX+.025),0,0,.01,O2);for(let i=1;i<18;i++)bx(net,.010,.010,ZF-ZB,mat('kimloai',0xc9d2d6),-TX+i*2*TX/18,0,0,.003,null);for(let i=1;i<9;i++)bx(net,2*TX,.010,.010,mat('kimloai',0xc9d2d6),0,.004,-(ZF-ZB)/2+i*(ZF-ZB)/9,.003,null);
const clips=[[-1,1],[1,1],[-1,-1],[1,-1]].map(([x,z])=>{const g=grp();bx(g,.09,.16,.06,mat('son',0xe0584a),0,0,0,.012,O2);bx(g,.05,.05,.07,mat('kimloai',0xd9d2c4),0,-.05,.01,.01,O2);g.p=[x*(TX-.30),TY-.01,z>0?ZF+.05:ZB-.03];return g});
// ===== cá: thân nhiều vòng, uốn theo pha bơi; màu sơn thẳng lên đỉnh
const key=(k,s)=>{let i=0;while(i<k.length-2&&s>k[i+1][0])i++;const[a,u]=k[i],[b,v]=k[i+1],q=cl((s-a)/(b-a));return mix(u,v,q*q*(3-2*q))};
const K=h=>new THREE.Color(h),blend=(a,b,k)=>a.clone().lerp(b,cl(k));
const PAINT={
 non:(v,s)=>{const o=K(0xff3a12),d=K(0x1d1310);let c=v>.62?K(0x9a4a28):v>.20?d:v>-.22?o:v>-.52?d:K(0xf6c79a);if(s<.10)c=blend(K(0x8a3a22),c,s/.10);return c},
 nho:(v,s,a)=>{const n=hsh(Math.round(s*34)*7+Math.round(a*9)*3);let c=v>-.30?blend(K(0x4f4a3c),K(0x2c2a25),n):K(0xb3a78f);if(v>-.18&&v<.24)c=blend(c,K(0x6e3a26),.45);return c},
 lon:(v,s,a)=>{const n=hsh(Math.round(s*40)*7+Math.round(a*10)*3);if(v<-.30)return K(0xf4f1e8);if(v<-.15)return K(0xc9cfca);if(v<.44)return K(0x070b0e);return blend(K(0x4f9298),K(0x2a5c66),n)},
};
const FIN={non:0x6b2a1c,nho:0x3a342b,lon:0x1d3038};
const HK=[[0,.020],[.05,.044],[.14,.066],[.30,.082],[.50,.080],[.75,.060],[.92,.038],[1,.030]],WK=[[0,.032],[.05,.062],[.14,.080],[.30,.080],[.50,.068],[.75,.042],[1,.012]];
const fishGeo=(st,ph,{jaw=0,fat=0,amp=1,tear=0}={})=>{
 const P=[],N=[],Cc=[],X=s=>.46-.80*s,bend=s=>amp*(.085*Math.pow(s,1.5)*Math.sin(ph-3.9*s)+.010*Math.sin(ph+.6)),kH=st==='non'?1.10:1;
 const tri=(a,b,c,ca,cb,cc)=>{P.push(...a,...b,...c);Cc.push(...ca.toArray(),...cb.toArray(),...cc.toArray())};
 const quad=(a,b,c,d,x)=>{tri(a,b,c,x[0],x[1],x[2]);tri(a,c,d,x[0],x[2],x[3])};
 const M=28,RN=36,red=K(0xc8433c),JS=.17;
 // vòng thân; phần đầu trước JS bị cắt phẳng ở hàm để miệng mở ra được
 const ring=(s,low)=>{const h=key(HK,s)*kH,w=key(WK,s),z0=bend(s),b=fat*Math.exp(-Math.pow((s-.42)/.17,2)),out=[];for(let i=0;i<=M;i++){const a=i/M*2*PI,c=Math.cos(a),n=Math.sin(a);let y=n*h*(n<0?1+1.1*b:1),z=c*w*(1+.55*b),co=PAINT[st](n,s,a);
   const cut=-.30*h;if(low){if(y>cut){y=cut;co=red}y+=0}else if(s<JS&&y<cut){y=cut;co=jaw>.05?red:co}
   if(low){const px=X(JS),d=X(s)-px,q=-jaw*.62;const yy=cut+(y-cut);out.push([[px+d*Math.cos(q)-(yy-cut)*Math.sin(q),cut+d*Math.sin(q)+(yy-cut)*Math.cos(q),z+z0],co])}
   else{const px=X(.24),d=X(s)-px,q=s<.24?jaw*.16*(1-s/.24)*1.4:0;out.push([[px+d*Math.cos(q)-y*Math.sin(q),d*Math.sin(q)+y*Math.cos(q),z+z0],co])}}return out};
 const skin=(ss,low)=>{const R_=ss.map(s=>ring(s,low));for(let r=0;r<R_.length-1;r++)for(let i=0;i<M;i++){const a=R_[r][i],b=R_[r][i+1],c=R_[r+1][i+1],d=R_[r+1][i];quad(a[0],d[0],c[0],b[0],[a[1],d[1],c[1],b[1]])}for(const[q,f]of[[R_[0],1],[R_.at(-1),-1]]){const m=[0,1,2].map(k=>q.slice(0,M).reduce((s,x)=>s+x[0][k],0)/M);for(let i=0;i<M;i++)f>0?tri(m,q[i][0],q[i+1][0],q[i][1],q[i][1],q[i+1][1]):tri(m,q[i+1][0],q[i][0],q[i][1],q[i+1][1],q[i][1])}};
 skin(Array.from({length:RN+1},(_,i)=>Math.pow(i/RN,1.25)),false);skin([0,.012,.03,.06,.10,.14,JS+.02],true);
 // mắt
 {const s=.105,h=key(HK,s)*kH,q=jaw*.09;for(const e of[1,-1])for(const[r,c,o]of[[.021,0xe9b23c,0],[.0135,0x0c0c0e,.0115],[.0042,0xffffff,.0225]]){const g=new THREE.SphereGeometry(r,10,8).toNonIndexed(),p=g.attributes.position;const k=K(c);for(let i=0;i<p.count;i++){P.push(p.getX(i)+X(s)+(r<.01?.005:0),p.getY(i)+h*.52+q*.12+(r<.01?.005:0),p.getZ(i)+bend(s)+e*(key(WK,s)*.80+o));Cc.push(...k.toArray())}}}
 // vây: lưng, hậu môn, đuôi, ngực
 const fc=K(FIN[st]),fe=blend(fc,K(st==='non'?0xff6a3a:0x6f8a90),.45),strip=(s0,s1,sg,hh)=>{const n=22;for(let i=0;i<n;i++){const f=j=>{const u=j/n,s=mix(s0,s1,u),y=sg*key(HK,s)*kH*.93,e=hh*Math.min(1,u*6,(1-u)*5+.35)*(tear?[1,.95,.18,.3,.9,.12,.5][j%7]:.92+.08*(j%2)),b=bend(s),b2=bend(Math.min(1,s+.05));return[[X(s),y,b],[X(s)-.022,y+sg*e,b*.4+b2*.6]]};const[a,d]=f(i),[b,c]=f(i+1);quad(a,b,c,d,[fc,fc,fe,fe])}};
 strip(.29,.95,1,.052);strip(.50,.95,-1,.042);
 {const n=12,o=[X(.97),0,bend(.97)],pt=i=>{const a=PI/2+PI*(i/n),r=.125*(tear?[1,.35,.95,.9,.25,1,.5][i%7]:.94+.06*(i%2));return[X(1)+r*Math.cos(a)*1.10,r*Math.sin(a)*.72,bend(1)*1.0+(bend(1)-bend(.88))*(-Math.cos(a))*1.0]};for(let i=0;i<n;i++)tri(o,pt(i),pt(i+1),fc,fe,fe)}
 for(const e of[1,-1]){const s=.25,o=[X(s),-key(HK,s)*.45,bend(s)+e*key(WK,s)*.92],n=8,pt=i=>{const a=-.5+1.5*(i/n);return[o[0]-.095*Math.cos(a),o[1]-.075*Math.sin(a),o[2]+e*(.050+.018*Math.sin(ph))]};for(let i=0;i<n;i++)tri(o,pt(i),pt(i+1),fc,fe,fe)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(Cc,3));g.computeVertexNormals();return g};
const guppyGeo=ph=>{const P=[],Cc=[],bd=s=>.10*Math.pow(s,1.5)*Math.sin(ph-3*s),tri=(a,b,c,x,y,z)=>{P.push(...a,...b,...c);for(const k of[x,y,z])Cc.push(...k.toArray())},hh=[[0,.02],[.2,.085],[.45,.105],[.8,.055],[1,.04]],w=K(0xffffff),sil=K(0xe8e4d6),dk=K(0x8f8a78),M=12,R_=[];
 for(let r=0;r<=12;r++){const s=r/12,h=key(hh,s);R_.push(Array.from({length:M+1},(_,i)=>{const a=i/M*2*PI;return[[.45-.55*s,Math.sin(a)*h,Math.cos(a)*h*.55+bd(s)],Math.sin(a)>.3?dk:sil]}))}
 for(let r=0;r<12;r++)for(let i=0;i<M;i++){const[a,b,c,d]=[R_[r][i],R_[r+1][i],R_[r+1][i+1],R_[r][i+1]];tri(a[0],b[0],c[0],a[1],b[1],c[1]);tri(a[0],c[0],d[0],a[1],c[1],d[1])}
 const o=[-.08,0,bd(1)],pt=i=>{const a=PI*.60+PI*.80*(i/14),r=.42*(.93+.07*(i%2));return[-.08+r*Math.cos(a),r*Math.sin(a)*.95,bd(1)+(-Math.cos(a))*.13*Math.sin(ph-3.8)+.02*Math.sin(i+ph)]};for(let i=0;i<14;i++)tri(o,pt(i),pt(i+1),w,i%3?w:K(0x57515a),w);
 for(let i=0;i<4;i++){const f=j=>[.16-.05*j,.095+.0*j,bd(.5)],e=j=>[.06-.07*j,.095+.13*Math.sin((j+1)*.65),bd(.6)];tri(f(i),e(i),e(i+1),w,w,w);tri(f(i),e(i+1),f(i+1),w,w,w)}
 for(const e of[1,-1]){const g=new THREE.SphereGeometry(.024,8,6).toNonIndexed(),p=g.attributes.position;for(let i=0;i<p.count;i++){P.push(p.getX(i)+.36,p.getY(i)+.02,p.getZ(i)+e*.038);Cc.push(.02,.02,.02)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(Cc,3));g.computeVertexNormals();return g};
const solid=(g,f)=>{const q=g.index?g.toNonIndexed():g,p=q.attributes.position,a=[];for(let i=0;i<p.count;i++)a.push(...f(p.getX(i),p.getY(i),p.getZ(i)).toArray());q.setAttribute('color',new THREE.Float32BufferAttribute(a,3));return q};
const sw=[],pool=(g,n,k='ca')=>{const s=new Swarm(g,n);s.a.material.name=k;s.a.material.side=F2;sw.push(s);return s};
const NP=8,phs=Array.from({length:NP},(_,i)=>i/NP*2*PI);
const FP={non:phs.map(p=>pool(fishGeo('non',p),4)),no:phs.map(p=>pool(fishGeo('non',p,{fat:1,amp:.6}),4)),nho:phs.map(p=>pool(fishGeo('nho',p),4)),lon:phs.map(p=>pool(fishGeo('lon',p),4)),rach:phs.map(p=>pool(fishGeo('lon',p,{tear:1}),2))};
const FO={non:[.5,1].map(j=>pool(fishGeo('non',.4,{jaw:j,amp:.4}),4)),lon:[.5,1].map(j=>pool(fishGeo('lon',.4,{jaw:j,amp:.4}),4))};
const GP=phs.filter((_,i)=>!(i%2)).map(p=>pool(guppyGeo(p),30)),FRY=[0,PI].map(p=>pool(fishGeo('non',p,{amp:1.3}),170));
const SHR=pool((()=>{const c=new THREE.CatmullRomCurve3([[.5,.05,0],[.3,.16,0],[0,.18,0],[-.28,.04,0],[-.36,-.20,0]].map(p=>new THREE.Vector3(...p)));const g=new THREE.TubeGeometry(c,16,.10,8);return solid(g,x=>Math.floor(x*14)%2?K(0xf2a08a):K(0xe07f6a))})(),14,'trung');
const MEAT=pool(solid(rb(1,.7,.8,.15),(x,y)=>y>0?K(0xf6b7a8):K(0xe8897c)),8,'trung'),DROP=pool(solid(sp(1,1,1.15,1,8),()=>K(0xc9eef6)),90,'giotnuoc'),BUB=pool(solid(sp(1,1,1,1,8),()=>K(0xf2fcff)),40,'giotnuoc'),BIT=pool(solid(sp(1,1.4,.9,.12,6),()=>K(0x1d3038)),24,'ca');
// cá thứ i: pha bơi theo f vòng một giây; jaw 0..1 mở miệng
const fi=(st,i,t,x,y,z,s,yaw,o={})=>{const j=o.jaw||0,p=j>.25&&FO[st]?FO[st][j>.7?1:0]:FP[st][Math.floor((((t*(o.f??1.5)+hsh(i*3))%1)+1)%1*NP)];p.put(x,y,z,s,o.r||0,yaw,o.p||0,o.c||null)};
// bơi vòng bầu dục: thân tự xoay theo đường đi, không lật
const el=(t,i,cx,cy,cz,ax,az,w,ph=0)=>{const a=w*t+ph+i*2.1;return{x:cx+ax*Math.sin(a),y:cy+.035*Math.sin(t*1.1+i*1.9),z:cz+az*Math.cos(a),yaw:Math.atan2(az*w*Math.sin(a),ax*w*Math.cos(a))}};
const ang=(a,b,k)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k,go=(p,q,k)=>({x:mix(p.x,q.x,k),y:mix(p.y,q.y,k),z:mix(p.z,q.z,k),yaw:ang(p.yaw,q.yaw,k)});
const GC=[0xff7a3c,0x4fb0ff,0xffd23c,0xd66bff,0x4fe0b0,0xff5c8a].map(K),GG=new THREE.Color(.40,.50,.58),NAT=new THREE.Color(.80,.48,.16),HOT=new THREE.Color(1.7,1.0,.8),SICK=new THREE.Color(.95,.95,.88);
const guppy=(i,t,x,y,z,s,yaw,c,o={})=>GP[Math.floor((((t*(o.f??2.6)+hsh(i*5))%1)+1)%1*GP.length)].put(x,y,z,s,o.r||0,yaw,o.p||0,c||GC[i%6]);
const guppies=(t,n=11)=>{for(let i=0;i<n;i++){const q=el(t,i,-.30+.62*hsh(i*3),1.80+.50*hsh(i*7+1),ZC+.02,.30+.18*hsh(i),.16+.08*hsh(i*2),(i%2?-1:1)*(.55+.35*hsh(i*11)),i*1.3);guppy(i,t,q.x,q.y,q.z,.20,q.yaw)}};
const splash=(x,y,z,t0,t,n=26,pw=1,sd=0,T_=.95)=>{const u=t-t0;if(u<0||u>T_)return;for(let i=0;i<n;i++){const a=hsh(i*3+sd)*2*PI,v=pw*(.35+.75*hsh(i*5+sd)),h=pw*(1.3+1.5*hsh(i*7+sd)),yy=y+h*u-2.9*u*u;if(yy<y-.5)continue;DROP.put(x+Math.cos(a)*v*u,yy,z+Math.sin(a)*v*u*.8,(.012+.022*hsh(i*11+sd))*pw*(1-sm(T_-.25,T_,u)))}};
const bubbles=(x,y,z,top,t,n=6,s=.012,sd=0)=>{for(let i=0;i<n;i++){const u=((t*.7+i/n+hsh(i+sd))%1+1)%1,yy=mix(y,top,u);BUB.put(x+.03*Math.sin(u*9+i),yy,z+.03*Math.cos(u*7+i),s*(.6+.6*hsh(i*3+sd))*(1-sm(.92,1,u)))}};
// ===== đồ dùng
const RED=0xe07a5f;
const bag=grp();{add(bag,sp(.27,1,1.12,.85,24),see('baoni',0xe8fbff,.25),0,0,0,0,0,0,null);add(bag,sp(.255,1,.80,.84,22),see('nuocho',0x7cc8de,.22),0,-.07,0,0,0,0,null);add(bag,cy(.045,.14,.09),see('baoni',0xe8fbff,.4),0,.34,0,0,0,0,null);add(bag,new THREE.TorusGeometry(.055,.016,8,18),mat('son',0xe0584a),0,.31,0,PI/2,0,0,O2);const h=mkGrip(.05,.75,-.3,RED);h.position.set(0,.41,0);h.scale.setScalar(.9);bag.add(h);bag.h=h}
const bagK=grp();{add(bagK,sp(.27,1,1.12,.85,24),see('baoni',0xe8fbff,.25),0,0,0,0,0,0,null);add(bagK,sp(.255,1,.80,.84,22),see('nuocho',0x7cc8de,.22),0,-.07,0,0,0,0,null);add(bagK,cy(.045,.14,.09),see('baoni',0xe8fbff,.4),0,.34,0,0,0,0,null);add(bagK,new THREE.TorusGeometry(.055,.016,8,18),mat('son',0x3d6f8e),0,.31,0,PI/2,0,0,O2);const h=mkGrip(.05,.75,-.3,0xf2cc3c);h.position.set(0,.41,0);h.scale.setScalar(.74);bagK.add(h)}
const tong=grp();{for(const s of[1,-1]){bx(tong,.03,.95,.022,mat('kimloai',0xc9d2d6),s*.045,.50,0,.008,O2).rotation.z=s*.045}bx(tong,.10,.06,.05,mat('kimloai',0xaab4ba),0,.97,0,.01,O2);const h=mkGrip(.06,.55,-.35,RED);h.position.set(0,.76,0);tong.add(h)}
const jug=grp();{add(jug,cy(.17,.34,.14),mat('nhua',0x4f7cac),0,0,0);add(jug,cy(.150,.02),mat('nuoc',0x8fd0f0),0,.155,0,0,0,0,null);bx(jug,.05,.24,.05,mat('nhua',0x3f6791),.24,0,0,.02,O2);bx(jug,.10,.04,.05,mat('nhua',0x3f6791),.20,.12,0,.01,O2);bx(jug,.10,.04,.05,mat('nhua',0x3f6791),.20,-.12,0,.01,O2);const h=mkGrip(.045,.25,0,RED);h.position.set(.24,0,0);jug.add(h)}
const stream=add(S,cy(.032,1,.022,12),mat('nuoc',0x9fdcf2),0,0,0,0,0,0,null);
const med=grp();{add(med,cy(.10,.26),mat('nhua',0xf3ece0),0,0,0);add(med,cy(.103,.13),mat('giay',0x6fbf9a),0,-.02,0,0,0,0,null);add(med,cy(.055,.10),mat('nhua',0xf3ece0),0,.18,0,0,0,0,O2);bx(med,.03,.08,.01,mat('son',0xffffff),0,-.02,.104,.002,null);bx(med,.08,.03,.01,mat('son',0xffffff),0,-.02,.105,.002,null);const h=mkGrip(.10,.4,-.25,RED);h.position.set(0,-.13,0);h.scale.setScalar(.72);med.add(h);med.scale.setScalar(1.3)}
const vot=grp();{add(vot,new THREE.TorusGeometry(.33,.016,8,30),mat('kimloai',0xaab4ba),0,0,0,PI/2,0,0,O2);const g=new THREE.SphereGeometry(.325,26,12,0,2*PI,PI/2,PI/2);add(vot,g,mat('luoi',0xdfeee6,{transparent:true,opacity:.45,side:F2,depthWrite:false}),0,0,0,0,0,0,null);add(vot,cy(.018,1.0),mat('go',0xb87a45),.72,.32,0,0,0,-.98,O2);const h=mkGrip(.03,.5,-.2,RED);h.position.set(.95,.47,0);vot.add(h)}
const towel=grp();{add(towel,sp(.17,2.3,.95,1.0,22),mat('vai',0xf2cc8f),0,0,0);for(const x of[-.2,0,.2])add(towel,new THREE.TorusGeometry(.168*(1-.25*Math.abs(x)/.2),.010,6,24),mat('vai',0xe0584a),x,0,0,0,PI/2,0,null)}
const hands=[-1,1].map(s=>{const h=mkHand(RED);h.scale.setScalar(.95);h.s=s;add(h,cy(.2,3.2,.24),mat('tay_ao',RED),0,-4.2,0);return h});
const puddle=add(S,cy(.34,.012,.36,30),see('nuocho2',0xa9dcec,.5),0,FY+.008,1.05,0,0,0,null);
// ===== cái ao sau nhà (cũng là khúc sông ở câu 11), cách xa phòng khách
const PX=12,GY=1.90,WL=1.72,pond=grp();pond.position.x=PX;
const basin=y=>{const s=new THREE.Shape();s.moveTo(-1.22,y);s.bezierCurveTo(-1.12,1.1,-.95,.62,-.45,.56);s.lineTo(.45,.56);s.bezierCurveTo(.95,.62,1.12,1.1,1.22,y);s.lineTo(-1.22,y);return s};
{const s=new THREE.Shape();s.moveTo(-1.85,0);s.lineTo(1.85,0);s.lineTo(1.85,GY);s.lineTo(1.24,GY);s.bezierCurveTo(1.12,1.1,.95,.60,.45,.54);s.lineTo(-.45,.54);s.bezierCurveTo(-.95,.60,-1.12,1.1,-1.24,GY);s.lineTo(-1.85,GY);s.lineTo(-1.85,0);const g=new THREE.ExtrudeGeometry(s,{depth:1.55,bevelEnabled:false,curveSegments:22});add(pond,g,mat('dat',0xa9683a),0,0,-.80,0,0,0,O2)}
bx(pond,3.7,GY,.24,mat('dat',0x8f5630),0,GY/2,-.92,.01,null);
const lawn=grp(pond);for(const s of[-1,1]){bx(lawn,.66,.10,1.80,mat('co',0x7fb35a),s*1.555,GY+.03,-.12,.03,O2)}bx(lawn,3.76,.10,.50,mat('co',0x7fb35a),0,GY+.03,-1.02,.03,O2);
const bank=grp(pond);for(const s of[-1,1])for(let i=0;i<6;i++)add(bank,sp(.17,1,.75,1,14),mat('dat',0xb87a48),s*(1.36+.03*(i%2)),GY+.10,-.72+i*.28,0,i,0,O2);for(let i=0;i<9;i++)add(bank,sp(.17,1,.75,1,14),mat('dat',0xb87a48),-1.1+i*.275,GY+.10,-.92,0,i,0,O2);
const dig=add(pond,new THREE.ExtrudeGeometry(basin(GY),{depth:1.50,bevelEnabled:false,curveSegments:22}),mat('dat',0xa9683a),0,0,-.78,0,0,0,null);
const pwater=add(pond,new THREE.ExtrudeGeometry(basin(WL),{depth:1.50,bevelEnabled:false,curveSegments:22}),see('nuocao',0x2f8a80,.24),0,0,-.77,0,0,0,null),ptop=bx(pond,2.38,.012,1.50,see('matnuoc',0xa9dccb,.5),0,WL,-.02,.001,null);
const fence=grp(pond);for(let i=0;i<7;i++)bx(fence,.07,1.05,.07,mat('go',0xb87a45),-1.68+i*.56,GY+.55,-1.12,.015,O2);for(const y of[.22,.92])bx(fence,3.6,.05,.04,mat('go',0xc98d55),0,GY+y,-1.12,.01,O2);for(let i=0;i<40;i++)bx(fence,.008,.72,.008,mat('kimloai',0xc9d2d6),-1.64+i*.084,GY+.57,-1.12,.002,null);for(let i=0;i<8;i++)bx(fence,3.36,.008,.008,mat('kimloai',0xc9d2d6),0,GY+.24+i*.092,-1.12,.002,null);
bx(fence,1.16,.27,.045,mat('go',0xe0b070),0,GY+.60,-1.065,.02,O2);
const bush=grp(pond);[[-1.5,.24],[-.8,.30],[.1,.26],[.9,.32],[1.55,.25]].forEach(([x,r],i)=>{for(let j=0;j<4;j++)add(bush,sp(r*(1-.12*j),1,1,.8,16),mat('la',[0x6fa85a,0x5d9a57,0x7fb35a][(i+j)%3]),x+(j-1.5)*r*.7,GY+r*.8+.10*(j%2),-1.55,0,0,0,O2)});
const reeds=[-1.02,-.94,1.0,.92,-.86].map((x,i)=>{const g=grp(pond);g.position.set(x,1.25,-.55+.12*(i%3));for(let j=0;j<3;j++)add(g,sp(.022,1,18-3*j,.5,8),mat('la',0x5d9a57),(j-1)*.05,.32-.04*j,0,0,0,(1-j)*.14,null);return g});
const pads=[[-.62,-.35,.15],[.55,-.52,.12],[.78,-.18,.10]].map(([x,z,r])=>add(pond,cy(r,.012,r,20),mat('la',0x6fae5a),x,WL+.012,z,0,0,0,O2));
const rocks=grp(pond);for(let i=0;i<12;i++)add(rocks,sp(.05+.05*hsh(i),1.2,.7,1,12),mat('da',0x9aa0a0),-.75+1.5*hsh(i*3),.60,-.5+1.0*hsh(i*5),0,i,0,null);
const boots=[0,1].map(i=>{const g=grp();add(g,cy(.13,.44,.12),mat('caosu',0x2f6f64),0,.30,0);add(g,sp(.13,1.65,.72,.95,18),mat('caosu',0x2f6f64),-.09,.085,0);add(g,cy(.138,.05),mat('caosu',0xf2cc3c),0,.50,0,0,0,0,O2);add(g,cy(.125,3.6,.125),mat('vai',0x4a5a78),0,2.3,0);return g});
const spade=grp();{bx(spade,.26,.34,.03,mat('kimloai',0xaab4ba),0,0,0,.05,O2);add(spade,cy(.022,1.15),mat('go',0xb87a45),0,.72,0,0,0,0,O2);for(const y of[.62,1.02]){const h=mkGrip(.03,.45,-.3,RED);h.position.set(0,y,0);spade.add(h)}}
const clod=add(S,sp(.12,1.2,.8,1,14),mat('dat',0xa9683a),0,0,0,0,0,0,O2);
const bucket=grp();{add(bucket,cy(.24,.36,.19),mat('nhua',0xe0584a),0,0,0);add(bucket,cy(.225,.02),mat('nuoc',0x8fd0f0),0,.17,0,0,0,0,null);const h=mkGrip(.05,.7,-.2,0x5a5f66);h.position.set(.25,.12,0);bucket.add(h)}
// ===== chuyển động
const dyn=[lid,net,...clips,bag,bagK,tong,jug,stream,med,vot,towel,...hands,puddle,dig,bank,fence,lawn,...boots,spade,clod,bucket,...pads,...reeds,pwater,ptop];
const CA=[[.28,2.62,8.4],[0,2.02,-.05]],CB=[[.10,2.40,5.0],[0,2.08,-.05]];
const light=k=>{hemi.intensity=mix(.62,2.05,k);sun.intensity=mix(.25,1.6,k);S.background.set(0x3b4470).lerp(new THREE.Color(0xf6e8d2),k)};
const put=(o,x,y,z)=>{o.visible=true;o.position.set(x,y,z);return o};
const W0=2.42,WF=TY-.03,W1=2.24;
const near=x=>-260*x;

run(t=>{dyn.forEach(o=>o.visible=false);puffReset();sw.forEach(s=>s.begin());let ui=()=>{};light(1);setW(W0);
  wtop.rotation.z=0;let n=TM.lines.length;while(n>1&&t<T0(n)-.12)n--;const a=T0(n)-.12,b=TE(n),k=lin(a,b,t);
  // mỗi câu có đồng hồ riêng (lib/khung.js): chỗ hai câu liền một góc máy, vật bơi phải tính từ cuối câu trước (t-b) và đầu câu sau (t-a)
  const lien=n===1||n===14||n>4&&n<10,yen=lien?sm(a,a+.6,t)*(1-sm(b-.6,b,t)):1;weeds.forEach((g,i)=>g.rotation.z=.05*Math.sin(t*1.3+i)*yen);
  const B5=(t,i)=>el(t,i,0,1.80+.12*(i-1),ZC+.20-.22*i,.46,.09,(i%2?-1:1)*.8,i*.7),B6=(t,i)=>el(t,i,0,1.80+.10*(i-1),ZC+.16*(i-1),.46,.10,(i%2?-1:1)*.8,i*.7),B7=(t,i)=>el(t,i,0,1.80+.14*(i-1),ZC,.44,.20,(i%2?-1:1)*.8,i*.7),B8=(t,i)=>el(t,i,0,1.80+.17*(i-1),ZC,.40,.20,(i%2?-1:1)*.62,i*.7);
  const POND=()=>{pwater.visible=ptop.visible=lawn.visible=true;pads.forEach(p=>p.visible=true);reeds.forEach((g,i)=>{g.visible=true;g.rotation.z=.05*Math.sin(t*1.5+i)})};
  const S8=.72,NETON=()=>{setW(W1);put(net,0,TY+.05,ZC);clips.forEach(g=>{put(g,...g.p);g.scale.setScalar(1)})};
  if(n===1){const d=WD(1,'tiệm')-.45,z=WD(1,'sọc')-.35,m=WD(1,'mê')-.1,v=WD(1,'thả')-.55;guppies(t-a+.09);
    if(t>d){const e=1-sm(d,d+.75,t),dn=sm(v-.15,v+.35,t),up=sm(v+1.0,v+1.4,t),bx_=.16+1.9*e,by=mix(3.18,2.62,dn)+1.6*up;put(bag,bx_,by,mix(.45,-.02,dn));bag.rotation.z=.05*Math.sin(t*2.3)+.55*dn*(1-up);
      for(let i=0;i<3;i++){const r=v+.26+i*.10,q=el(t,i,.08,.0,0,.10,.10,(i%2?-1:1)*1.5,i),in_={x:bx_-.0+q.x-.08,y:by-.08+(i-1)*.085,z:bag.position.z+q.z,yaw:q.yaw};const w=el(t,i,-.02,1.92+.17*(i-1),ZC+.05,.52,.20,(i%2?-1:1)*1.0,i*.7),u=sm(r,r+.6,t),p=go(in_,w,u);fi('non',i,t,p.x,p.y,p.z,mix(.30,.30,u),p.yaw,{f:u>0&&u<1?3.2:2,p:u>0&&u<1?-.6*Math.sin(u*PI):0})}splash(-.05,W0,0,v+.42,t,18,.6)}
    if(t<m)C(CA[0],CA[1],[.24,2.95,3.6],[.14,3.05,.42],sm(z-.5,z+.45,t),28);else C([.24,2.95,3.6],[.14,3.05,.42],CB[0],CB[1],sm(m,v+.3,t),28);ui=()=>tag('Cá con, bằng ngón tay',[bag.position.x-.05,3.10,.62],-190,300,pop(WD(1,'ngón')-.2,t)*(1-sm(z+.75,z+.95,t)),{bg:'#ffd45e',s:46})}
  else if(n===2){const c=WD(2,'chỉ')-.2,g=WD(2,'bụng')-.1,l=WD(2,'nhìn')-.45;light(mix(.30,1,sm(a,a+.7,t)));
    for(let i=0;i<3;i++){const q=el(t,i,.0,1.90+.20*(i-1),ZC+.06,.40,.16,(i%2?-1:1)*.55,i*1.2),f={x:(i-1)*.27,y:1.95+[-.10,.13,-.05][i]+.02*Math.sin(t*1.6+i),z:.12,yaw:-PI/2+(1-i)*.22},p=go(q,f,sm(l,l+.6,t));fi('no',i,t,p.x,p.y,p.z,.46,p.yaw,{f:1})}
    if(t<c)C(CA[0],CA[1],CB[0],CB[1],.9*lin(a,c+.6,t),28);else C(CB[0],CB[1],[.02,2.10,3.1],[0,1.97,.05],mix(.15*0,1,sm(c,l+.6,t)),28);if(t<c)C(CA[0],CA[1],CB[0],CB[1],sm(a,c,t),28);
    ui=()=>{timeTag('Sáng hôm sau',a+.05,c+.2,t);tag('No căng',[el(t,1,0,1.90,ZC+.06,.40,.16,-.55,1.2).x,1.88,.0],210,-360,pop(g,t)*(1-sm(l-.15,l,t)),{bg:'#ffd45e',s:50})}}
  else if(n===3){const m=WD(3,'miệng')-.25,s=WD(3,'mắt')-.1,e=WD(3,'đút')-.15,w=WD(3,'nuốt')-.12;const x=-.10+.05*Math.sin(t*1.2),lg=.95,j=t<w+.10?sm(m,m+.35,t)*(1-sm(s+.35,s+.65,t))+sm(e-.35,e-.1,t):1-sm(w+.10,w+.2,t),lun=.10*sm(w-.12,w,t)*(1-sm(w+.1,w+.6,t));fi('non',0,t,x+lun,1.98,.10,lg,0,{jaw:j,f:1.1});
    if(t>e-.95&&t<w+.14){const u=lin(e-.95,w+.08,t);guppy(1,t,mix(1.0,x+.27,u*u*(1.6-.6*u)),2.00-.03*u,.10,.17*(1-.5*sm(w-.10,w+.05,t)),PI,null,{f:4})}if(t>w)bubbles(x+.48,2.02,.12,W0,t,5,.012);
    C([.55,2.10,2.9],[.12,1.99,.1],[.50,2.04,2.25],[.24,1.98,.1],k,28);ui=()=>{tag('Miệng xẻ quá con mắt',[x+.30,1.965,.19],-60,-430,pop(s-.25,t)*(1-sm(e-.1,e+.1,t)),{bg:'#ffd45e',s:48});timeTag('Cá lóc bông',a+.1,m+.1,t)}}
  else if(n===4){const c=WD(4,'rượt')-.9,s=WD(4,'bệnh')-.35,g=WD(4,'bỏ')-.2,d=WD(4,'đổi')-.2,kp=WD(4,'kẹp')-.45,bt=WD(4,'bốp')-.08,wt=WD(4,'ướt')-.2;const S4=.40;
    const ill=sm(s,s+.6,t)*(1-sm(d,d+.5,t));
    for(let i=0;i<8;i++){if(t>d+.3)break;const born=a+.05+i*.06,q=el(t,i,.0,1.95+.05*(i%5),ZC,.62,.24,(i%2?-1:1)*(t<s?1.5:1.5),i*.8),k_=sm(s,s+.9,t),y=mix(q.y,mix(2.26,1.60,hsh(i*3)),k_);if(t<born)continue;if(i>4&&t>s-.3)continue;GP&&guppy(i,t,q.x,mix(W0+.02,y,sm(born,born+.5,t)),q.z,.15*(1-sm(d,d+.3,t)),q.yaw,k_>.5?SICK:GG,{f:t<s?4.5:1.2,r:1.2*k_*(i%2?1:-1)})}
    const mouth={x:.18,y:W0-.10,z:.10,yaw:0};
    for(let i=0;i<3;i++){const q=el(t,i,0,1.95+.16*(i-1),ZC,.56,.22,(i%2?-1:1)*(1.5-.1*i),i*.7),r={x:(i-1)*.50,y:SY+.12,z:.02+.08*(i%2),yaw:[.3,PI-.4,PI+.2][i]};let p=go(q,r,ill);let o={f:mix(3,.6,ill),p:-.12*ill};
      if(i===0&&t>d){const up=sm(kp+.35,bt,t)*(1-sm(bt+.35,bt+1.1,t));p=go(p,{...mouth,x:mouth.x-.30*S4},up);o.p=.75*up;if(t>bt-.22&&t<bt+.12)o.jaw=t<bt?1:.5}
      fi('non',i,t,p.x,p.y,p.z,S4,p.yaw,o)}
    if(t>kp){tong.visible=true;const e=1-sm(kp,kp+.5,t)+sm(bt+.25,bt+.8,t);tong.position.set(.30+e*1.2,W0-.02+e*.7,.12);tong.rotation.z=-.35;if(t<bt)MEAT.put(tong.position.x-.01,tong.position.y+.01,.12,.085,0,.4,.2)}
    if(t>d+.1&&t<kp+.4)for(let i=0;i<5;i++){const u=lin(d+.1+i*.10,d+.9+i*.10,t);if(u<=0||u>=1)continue;(i%2?MEAT:SHR).put(-.5+i*.25,mix(3.0,1.95,u*u),.05,i%2?.085:.13,t*2+i,i,t*3)}
    splash(.20,W0,.12,bt,t,34,1.0,3);if(t>wt&&t<wt+.9)splash(.35,W0,.30,wt,t,22,1.15,9);
    if(t<kp)C(CB[0],CB[1],[-.05,2.30,4.4],[0,2.02,0],lin(a,kp,t),28);else C([-.05,2.30,4.4],[0,2.02,0],[.35,2.55,3.4],[.20,2.36,.1],sm(kp,bt,t),28);
    ui=()=>{{const x=el(t,2,0,2.05,ZC,.62,.24,1.5,1.6).x;tag('Cá mồi bệnh',[x,mix(2.26,1.60,hsh(6)),0],near(x),-380,pop(s+.35,t)*(1-sm(g+.5,g+.7,t)),{s:48})}mark(false,W/2,430,pop(g,t)*(1-sm(d-.2,d,t)))}}
  else if(n===5){const g=WD(5,'thổi')-.5,r=WD(5,'trồi')-.35,h=WD(5,'hớp')-.15,ad=WD(5,'đổ')-.25,full=WD(5,'nắp')-.1,cv=WD(5,'đậy')-.15;const S5=mix(.40,.62,sm(a+.2,g+.7,t)),wl=mix(W0,WF,sm(ad+.2,full+.2,t));setW(wl);
    for(let i=0;i<3;i++){const q=B5(t-b,i),st=r+i*.55,up=sm(st,st+.5,t)*(1-sm(st+.75,st+1.35,t)),p=go(q,{x:(i-1)*.32-.04,y:wl-.10,z:.18-.22*i,yaw:i===2?PI:0},up);const dr=i===2?-1:1;if(up>.02)p.x+=0;fi('non',i,t-b,p.x,p.y,p.z,S5,p.yaw,{f:1.6,p:.62*up,jaw:up>.85?1:0});if(t>st+.5&&t<st+1.5)splash(p.x+dr*.25,wl,p.z,st+.5,t,7,.4,i),bubbles(p.x+dr*.25,wl-.14,p.z,wl,t,4,.010,i)}
    if(t>ad&&t<cv+.3){const e=1-sm(ad,ad+.4,t)+sm(full+.1,full+.55,t);put(jug,.62+e*1.5,3.10+e*.3,.0);jug.rotation.z=1.05*sm(ad+.25,ad+.5,t)*(1-sm(full-.05,full+.2,t));if(t>ad+.35&&t<full+.1){const y1=wl,y0=3.10;stream.visible=true;stream.position.set(.40,(y0+y1)/2,.0);stream.scale.y=y0-y1;splash(.40,wl,0,ad+.35+Math.floor((t-ad-.35)/.4)*.4,t,8,.35,Math.floor(t/.4))}}
    if(t>cv){const e=1-sm(cv,cv+.45,t);put(lid,0,TY+.055+e*1.1,ZC);hands.forEach(H=>{const o=sm(cv+.55,cv+.9,t);if(o<1){H.visible=true;H.position.set(H.s*(.55+.5*o),TY+.16+e*1.1+1.0*o,ZC+.42);H.rotation.set(.25,0,H.s*2.75)}})}
    if(t<ad)C(CB[0],CB[1],[.05,2.42,4.0],[0,2.14,0],sm(a,r+.6,t),28);else C([.05,2.42,4.0],[0,2.14,0],[.18,2.85,5.6],[0,2.30,0],sm(ad-.1,ad+.7,t)*.9+.1*lin(ad,b,t),28);
    ui=()=>tag('Hớp gió',[-.16,W0,.1],-20,-400,pop(h,t)*(1-sm(h+.75,h+.95,t)),{bg:'#ffd45e',s:52})}
  else if(n===6){const x_=WD(6,'hít')-.2,nz=WD(6,'chết')-.3,m=WD(6,'múc')-.45,cr=WD(6,'trống')-.3,S6=.62;const open=sm(m-.55,m-.1,t),wl=mix(WF,W1,sm(m+.15,cr+.2,t));setW(wl);const calm=sm(m,m+.7,t),faint=sm(nz,nz+.6,t)*(1-calm);
    for(let i=0;i<3;i++){const bump=Math.abs(Math.sin(t*(4.2+i*.4)+i*1.7)),dr=1,tr={x:(i-1)*.42+.05*Math.sin(t*3+i)-.12*dr,y:mix(WF-.36,WF-.22,bump)+(-.26+.17*(i-1))*faint,z:-.06+.22*(i-1),yaw:dr>0?0:PI},q=B6(t-b,i),v0=sm(a,a+.55,t),up=sm(cr+.1+i*.15,cr+.6+i*.15,t)*(i===1?1:0);const w=go(q,{x:.0,y:wl-.10,z:.10,yaw:PI},up);const p=go(go(B5(t-a,i),tr,v0),w,calm);fi('non',i,t,p.x,p.y,p.z,S6,p.yaw,{f:mix(4,1.4,Math.max(calm,faint)),p:v0*mix(mix(mix(.55,.95,bump),[-.30,.16,-.12][i],faint),.62*up,calm),r:.5*faint*(i%2?1:-1),jaw:up>.85?1:0})}
    if(calm<.5)bubbles(-.2,WF-.25,.05,WF,t,8,.012),bubbles(.4,WF-.25,.05,WF,t,6,.012,3);
    if(open<1){put(lid,.0+1.9*open,TY+.055+.012*Math.abs(Math.sin(t*13))*(1-open)*(t<nz?1:0)+.9*open,ZC);lid.rotation.z=-.25*open;if(open>0)hands.forEach(H=>{H.visible=true;H.position.set(lid.position.x+H.s*.55,lid.position.y+.14,ZC+.42);H.rotation.set(.25,0,H.s*2.75)})}else lid.rotation.z=0;
    if(t>m){const cyc=((t-m)/.75),j=Math.floor(cyc),u=cyc-j,last=t>cr+.3,e=last?sm(cr+.3,cr+.8,t):0;if(e<1){const dp=Math.sin(PI*cl(u*1.4)),in0=1-sm(m,m+.25,t);put(jug,.36+e*1.6+in0*1.4+.5*sm(.6,1,u)*(last?0:1)*(1-0),mix(2.98,wl+.02,dp)+e*.6,.02);jug.rotation.z=.35*dp;if(u>.30&&u<.62)splash(.30,wl,.05,m+(j+.32)*.75,t,8,.4,j)}}
    if(t<nz)C([.18,2.85,5.6],[0,2.30,0],[.05,2.50,3.6],[0,2.36,0],sm(a,x_,t),28);else C([.05,2.50,3.6],[0,2.36,0],[.15,2.62,4.9],[0,2.18,0],sm(nz+.2,m+.3,t)*.9+.1*lin(nz,b,t),28);
    ui=()=>{tag('Phải hít khí trời',[.0,WF+.0,.38],-160,-420,pop(x_,t)*(1-sm(nz-.15,nz,t)),{bg:'#ffd45e',s:50});tag('Chừa một gang tay',[.28,(W1+TY)/2,ZF],-60,-400,pop(cr+.15,t),{bg:'#ffd45e',s:50})}}
  else if(n===7){const nd=WD(7,'nửa')-.25,r=WD(7,'rầm')-.05,lg=WD(7,'nằm')-.3,qn=WD(7,'quấn')-.35,om=WD(7,'ôm')-.1,ve=WD(7,'hồ',1)-.25,tl=WD(7,'thay')+.10,kh=WD(7,'khóa')-.1,S7=.74;setW(W1);const re=Math.min(r+1.15,lg+.25),J=lin(r-.05,re,t),PF={x:.12,y:FY+.075,z:1.02};const i1=1,wake=sm(re+.30,re+.85,t);light(mix(mix(1,.16,sm(nd-.4,nd+.1,t)),1,wake));
    
    for(let i=0;i<3;i++){const v0=sm(a,a+.9,t),q0=i===1?{x:0,y:W1-.10,z:.10,yaw:PI}:B6(t-a,i),q=go(q0,B7(t-b,i),v0),s7=mix(.62,S7,v0);if(i!==1||t<r-.6){fi('non',i,t-b,q.x,q.y,q.z,s7,q.yaw,{f:1.4,p:i===1?.62*(1-v0):0,jaw:i===1&&v0<.2?1:0});continue}
      if(t<r-.05){const u=sm(r-.6,r-.05,t),p=go(q,{x:.10,y:1.92,z:.0,yaw:-.7},u);fi('non',i,t,p.x,p.y,p.z,S7,p.yaw,{f:4,p:1.1*u});continue}
      if(J<1){const y=1.92+5.79*J-7.335*J*J;fi('non',i,t,mix(.10,PF.x,J),mix(y,PF.y,sm(.9,1,J)),mix(0,PF.z,sm(.05,.8,J)),S7,-.7-1.2*J*0,{f:6,p:mix(1.1,0,sm(0,.6,J))-0.9*sm(.5,.9,J)*(1-sm(.9,1,J)),r:.6*J});continue}
      if(t<om){const f_=Math.abs(Math.sin((t-r)*10))*(1-sm(qn,qn+.4,t));if(sm(qn,qn+.45,t)<=.95)fi('non',i,t,PF.x+.03*Math.sin(t*7),PF.y+.10*f_,PF.z,S7,-.7+.25*Math.sin(t*9)*(f_>0?1:0),{f:6,r:.6+.5*Math.sin(t*10)*f_,p:.18*Math.sin(t*20)*f_});}
      if(t>ve+.35){const u=sm(ve+.35,ve+1.0,t),p=go({x:.10,y:W1+.09,z:-.02,yaw:-.7},q,u);fi('non',i,t-b,p.x,p.y,p.z,S7,p.yaw,{f:1.4,p:-.5*Math.sin(u*PI)})}}
    splash(.10,W1,0,r+.04,t,34,1.15,5);splash(PF.x,FY+.03,PF.z,re,t,16,.5,7);
    if(t<tl){if(t<r)put(lid,0,TY+.055,ZC),lid.rotation.z=0;else{const u=t-r,yy=TY+.055+3.4*u-4.2*u*u;put(lid,.75*Math.min(u,1.05),Math.max(FY+.45,yy),ZC+.25*Math.min(u,1.05)+.75*sm(.3,1.05,u));lid.rotation.set(.0,.0,-Math.min(1.28,3*u));lid.position.x=mix(0,1.36,sm(-.1,.8,u))}}else lid.rotation.z=0;
    if(t>re&&t<tl+.2){puddle.visible=true;puddle.position.set(PF.x,FY+.008,PF.z);puddle.scale.setScalar(sm(re,re+.5,t))}
    if(t>qn&&t<ve+.45){const w=sm(qn,qn+.45,t),l=sm(om-.05,ve+.05,t),d=sm(ve+.1,ve+.42,t);const x=mix(PF.x,.10,l),y=mix(mix(FY+1.5,FY+.14,w),mix(3.05,W1+.10,d),l)+.0,z=mix(PF.z,-.02,sm(.35,1,l));if(w>.95&&t<=ve+.35)fi('non',i1,t,x,y-.01,z,S7,-.7+.05*Math.sin(t*14),{f:2.5});put(towel,x,y,z);towel.rotation.set(0,-.7,.06*Math.sin(t*16)*(1-l));towel.scale.set(.60,.60,.66);hands.forEach(H=>{H.visible=true;H.position.set(x+H.s*.17,y+.17,z+.02);H.rotation.set(.35,0,H.s*2.75)})}
    if(t>ve+.45&&t<ve+.85){const u=sm(ve+.45,ve+.85,t);put(towel,.10+1.2*u,W1+.10+1.4*u,-.02);hands.forEach(H=>{H.visible=true;H.position.set(.10+1.2*u+H.s*.17,W1+.27+1.4*u,.0);H.rotation.set(.35,0,H.s*2.75)})}splash(.10,W1,0,ve+.38,t,14,.55,11);
    if(t>tl){const e=1-sm(tl,tl+.5,t);put(net,0,TY+.05+e*1.2,ZC);hands.forEach(H=>{const o=sm(tl+.6,tl+.95,t);if(o<1){H.visible=true;H.position.set(H.s*(.60+.5*o),TY+.15+e*1.2+1.0*o,ZC+.45);H.rotation.set(.25,0,H.s*2.75)}});clips.forEach((g,i)=>{const s=pop(kh+i*.16,t,.25);if(s>0){put(g,...g.p);g.scale.setScalar(Math.max(.01,s))}})}
    if(t<r-.1)C([.15,2.62,4.9],[0,2.18,0],[.45,2.70,7.6],[.12,1.95,.2],sm(nd-.2,r-.25,t),28);else if(t<qn)C([.45,2.70,7.6],[.12,1.95,.2],[.42,1.95,4.9],[.14,.42,.8],sm(re-.45,re+.45,t)*.93+.07*lin(re-.45,qn,t),28);else C([.42,1.95,4.9],[.14,.42,.8],[.22,2.85,6.2],[0,2.10,.0],sm(om-.1,ve+.1,t),28);
    ui=()=>timeTag('Nửa đêm',nd,r-.1,t)}
  else if(n===8){NETON();const f=WD(8,'màu')-.1,x=WD(8,'xỉn')+.1,th=WD(8,'thuốc')-.75;for(let i=0;i<3;i++){const v0=sm(a,a+1.1,t),q=go(B7(t-a,i),B8(t-b,i),v0),u=lin(f+i*.2,x+i*.2,t),v=cl(u/.62),w=lin(.62,1,u),c=u<.62?new THREE.Color(mix(1,.16,v),mix(1,.75,v),mix(1,1.0,v)):new THREE.Color(mix(.62,1,w),mix(.45,1,w),mix(.42,1,w));fi(u<.62?'non':'nho',i,t-b,q.x,q.y,q.z,mix(.74,S8,v0),q.yaw,{f:1.2,c})}
      if(t>th){const e=1-sm(th,th+.55,t);put(med,.42+e*1.5,3.02+e*.5,.12);med.rotation.z=.95*sm(th+.5,th+.95,t)}
      C([.22,2.62,6.0],[0,2.10,0],[.06,2.22,3.7],[0,1.98,0],sm(a,x,t)*.92+.08*lin(a,b,t),28);if(t>th-.2)C([.06,2.22,3.7],[0,1.98,0],[.20,2.62,4.9],[.08,2.34,0],sm(th-.2,th+.6,t),28);ui=()=>tag('Bệnh hả?',[B8(t-b,1).x,1.84,.1],160,-380,pop(x+.2,t)*(1-sm(th+.1,th+.3,t)),{s:52})}
  else if(n===9){NETON();const l=WD(9,'lớn')-.35,o=WD(9,'áo')-.3,n_=WD(9,'thay')-.35,xd=WD(9,'xanh')-.2,bt=WD(9,'bụng')-.2,vs=WD(9,'vệt')-.2;if(t<l){const e=sm(a+.15,a+.65,t);put(med,.42+e*1.7,3.02+e*.8,.12);med.rotation.z=.95*(1-e)}
      const X9=-.08+.05*Math.sin(t*.9);const old=t<n_;for(let i=0;i<3;i++){const q=B8(t-a,i),f=sm(l+.05,l+.9,t),bk=el(t,i,i?.34:-.36,1.66,-.44,.10,.04,(i%2?-1:1)*.4,i),u=sm(n_,n_+.45,t),p=go(q,i===1?{x:X9,y:1.80,z:.06,yaw:0}:bk,f);fi(old?'nho':'lon',i,t-a,p.x,p.y,p.z,i===1?(old?mix(S8,.92,f):mix(.92,1.08,u)*(1+.12*Math.sin(u*PI))):S8,p.yaw,{f:1.1})}
        if(t>o){const u=pop(o,t,.4)*(1-sm(n_+.15,n_+.5,t));if(u>.02)fi('non',5,t,X9+.10,2.10,.10,.42*u,0,{f:1.6})}
        if(!old)for(let i=0;i<8;i++){const q=(t-n_)/.8;if(q<1)BUB.put(X9+Math.cos(i*.8)*.55*(.6+.5*q),1.80+Math.sin(i*.8)*.22*(.8+.8*q),.16,.022*(1-q))}
      if(t<l+.5)C([.20,2.62,4.9],[.08,2.34,0],[.10,2.05,3.3],[.04,1.94,0],sm(l-.5,l+.5,t),28);else C([.10,2.05,3.3],[.04,1.94,0],[.02,1.98,3.35],[.04,1.70,0],sm(l+.5,b,t),28);
      ui=()=>{tag('Áo con nít',[X9+.10,2.11,.14],-190,-310,pop(o+.25,t)*(1-sm(n_-.1,n_+.1,t)),{s:46});tag('Lưng xanh đen',[X9-.05,1.88,.13],-200,-400,pop(xd,t),{bg:'#ffd45e',s:46});tag('Vệt sẫm',[X9+.24,1.815,.13],90,-330,pop(vs,t),{bg:'#fffaf0',s:46});tag('Bụng trắng',[X9+.02,1.735,.13],150,190,pop(bt,t),{bg:'#ffd45e',s:46})}}
  else if(n===10){let VP={x:0,y:1.9,z:0};const x=WD(10,'xúm')-.35,v=WD(10,'vây')-.2,vt=WD(10,'vớt')-.45,gu=WD(10,'gửi')-.03,S10=.80;setW(W1);const op=sm(vt-.35,vt+.1,t);if(op<1){put(net,1.9*op,TY+.05+1.0*op,ZC)}clips.forEach((g,i)=>{if(t>gu)return;const s=1-sm(vt-.7+i*.06,vt-.5+i*.06,t);if(s>.02){put(g,...g.p);g.scale.setScalar(s)}});
    const A=(i,y)=>{const a_=.55*t+1.15*Math.max(0,t-x-.2)+i;return{x:.50*Math.sin(a_),y:y+.03*Math.sin(t*1.7+i),z:ZC+.22*Math.cos(a_),yaw:Math.atan2(.22*Math.sin(a_),.50*Math.cos(a_))}};
    const vic=A(0,2.00),h1=A(-1.75,1.84),h2=A(-2.95,1.68),calm=sm(vt+.2,vt+.7,t);
    const lift=sm(vt+.62,vt+1.15,t),vx=.10,vy=mix(1.78,3.15,lift);
    if(t<gu){if(t>vt){const e=1-sm(vt,vt+.5,t);put(vot,vx+e*1.3,mix(vy+.13,3.4,e),.02);vot.rotation.z=0}
    const vp=go(vic,{x:vx,y:vy-.10,z:.02,yaw:.25},sm(vt+.15,vt+.7,t));VP=vp;fi(t>v-.1?'rach':'lon',0,t,vp.x,vp.y,vp.z,.54,vp.yaw,{f:mix(t>x?3.6:1.4,2.4,calm),r:.25*calm,p:.10*lift*Math.sin(t*9)});
    for(const[q,i]of[[h1,1],[h2,2]]){const p=go(q,{x:(i*2-3)*.42,y:1.70+.08*i,z:ZC-.12,yaw:i===1?0:PI},calm);const bite=t>x+.3&&t<vt&&i===1?Math.max(0,Math.sin((t-x)*7)):0;fi('lon',i,t,p.x,p.y,p.z,.72,p.yaw,{f:mix(t>x?3.4:1.4,1.1,calm),jaw:bite>.4?bite:0})}}
    // ao của người quen: con bị rượt được thả ra đó
    else{POND();const u=lin(gu+.1,gu+.8,t),q=el(t,0,PX,1.20,.12,.45,.22,.8,0),p=go({x:PX-.35,y:mix(2.6,1.35,u*u),z:.2,yaw:0},q,sm(gu+.75,gu+1.3,t));fi('rach',0,t,p.x,p.y,p.z,.70,p.yaw,{f:2.2,p:-.8*Math.sin(u*PI)*(u<1?1:0)});splash(PX-.30,WL,.2,gu+.62,t,26,.85,8)}
    if(t>x+.3)for(let i=0;i<14;i++){const s=x+.35+i*.16,u=(t-s)/2.4;if(u<0||u>1||s>vt||t>gu)continue;const q=.55*s+1.15*(s-x-.2);BIT.put(.50*Math.sin(q)-.2*Math.cos(q)+.05*Math.sin(u*8+i),2.00-.26*u+.06*hsh(i),ZC+.24*Math.cos(q)+.05,.026*(1-sm(.8,1,u)),t*2+i,i,t+i)}
    if(t<gu){splash(.10,W1,0,vt+.5,t,12,.5,3);splash(.10,W1,0,vt+1.1,t,16,.6,5)}
    if(t<vt)C([.10,2.28,4.3],[0,1.98,0],[-.06,2.14,4.2],[0,1.88,0],sm(a,v,t)*.85+.15*lin(a,vt,t),28);else if(t<gu)C([-.06,2.14,4.2],[0,1.88,0],[.25,2.80,5.9],[.05,2.36,0],sm(vt-.2,vt+.8,t)*.92+.08*lin(vt,b,t),28);else C([PX-.2,3.0,6.0],[PX-.05,1.70,0],[PX,2.5,4.9],[PX,1.48,0],lin(gu,b,t),28);
    ui=()=>tag('Vây rách',[VP.x,VP.y+.05,VP.z+.05],near(VP.x),-360,pop(v+.1,t)*(1-sm(vt-.1,vt+.1,t)),{bg:'#ffd45e',s:50})}
  else if(n===11){const q=WD(11,'quay')-.3,dg=WD(11,'đụng')-.05,lo=WD(11,'loài')-.1,nu=WD(11,'nuôi')-.55,th=WD(11,'thả')-.3,dn=WD(11,'đừng')-.12,l=WD(11,'lạ')-.4,sn=WD(11,'săn')-.4,cn=WD(11,'cạn')-.2;
    if(t<nu){setW(W1);put(net,0,TY+.05,ZC);clips.forEach(g=>{put(g,...g.p);g.scale.setScalar(1)});const A=sm(q,dg,t)*(1-sm(dg+.06,dg+.55,t)),B=sm(dg+.6,dg+1.0,t)*(1-sm(dg+1.06,dg+1.6,t)),hit=Math.exp(-Math.pow((t-dg-.02)/.07,2))+Math.exp(-Math.pow((t-dg-1.02)/.07,2));
      fi('lon',0,t,-.12+.10*Math.sin(t*.7)*(1-A)*(1-B)+.46*B,2.02,.08,1.25,-.62*A+.05*Math.sin(t*1.1),{f:1.0+2*(A+B)});fi('lon',1,t,.08-.10*Math.sin(t*.8),1.70,-.30,1.15,PI-.08*Math.sin(t),{f:.9});
      if(hit>.1){const B_=t>dg+.5;for(let j=0;j<5;j++)puff(B_?.95:.36+.04*j,2.02+(j-2)*.07,B_?.15:ZF+.04,.12*hit,.55*hit,0xffffff)}
      const sk=.022*hit*Math.sin(t*90);wtop.rotation.z=.03*Math.sin(t*14)*Math.exp(-Math.max(0,t-dg)*1.6)*(t>dg?1:0);C([.10+sk,2.45,7.3],[sk,2.02,0],[-.05+sk,2.25,5.9],[sk,1.94,0],.25*lin(a,dg+1.6,t)+.75*sm(dg+1.4,nu,t),28);ui=()=>{tag('Hơn nửa mét',[-.05,2.05,.18],40,-440,pop(WD(11,'nửa')-.1,t)*(1-sm(lo-.1,lo+.05,t)),{bg:'#ffd45e',s:50});pill('Có con dài 1,3 m, nặng 20 kg',W/2-40,430,pop(WD(11,'mét',1)-.1,t),{bg:'#ffd45e',s:46})}}
    else{POND();pads.forEach(p=>p.visible=false);let MO={x:PX,y:1.2,z:.1};const nat=9,eat=i=>l+.75+i*Math.min(.32,(b-.35-l-.75)/7);
      const u=sm(th+.15,th+.85,t),e=1-sm(nu,nu+.5,t)+sm(dn+.2,dn+.8,t);if(e<1){put(bucket,PX+.74+e*1.2,2.62+e*.6,.15);bucket.scale.setScalar(1.6);bucket.rotation.z=1.35*sm(th-.1,th+.25,t)}
      const hx=t<l?{x:PX+.05+.30*Math.sin(t*.9),y:1.12+.05*Math.sin(t*1.3),z:.18,yaw:PI}:(()=>{const s=1.35*(t-l)+.6,x=.36*Math.sin(s),z=.10+.26*Math.cos(s);return{x:PX+x,y:1.16+.18*Math.sin(t*1.9),z,yaw:Math.atan2(.26*Math.sin(s),.36*Math.cos(s))}})(),st={x:PX+.50,y:2.58,z:.15,yaw:PI-.0};
      if(t>th+.1){const p=go(st,{x:PX+.05+.30*Math.sin(t*.9),y:1.12+.05*Math.sin(t*1.3),z:.18,yaw:PI},u),w=t<l?p:go({x:PX+.05+.30*Math.sin(t*.9),y:1.12+.05*Math.sin(t*1.3),z:.18,yaw:PI},hx,sm(l,l+.6,t));let sn_=false;for(let i=0;i<8;i++)if(t>eat(i)-.16&&t<eat(i)+.02)sn_=true;MO={x:w.x+.44*Math.cos(w.yaw),y:w.y-.02,z:w.z-.44*Math.sin(w.yaw)};fi('lon',0,t,w.x,w.y,w.z,1.05,w.yaw,{f:t<l?1.4:3,p:-.9*Math.sin(u*PI)*(t<l?1:0),jaw:sn_?1:0})}splash(PX+.28,WL,.15,th+.42,t,30,1.0,2);
      for(let i=0;i<nat;i++){const ti=eat(i);if(i<8&&t>ti)continue;const pull=i<8?sm(ti-.45,ti,t):0,s0=el(t,i,PX,.92+.62*hsh(i*3+2),.05,.62,.34,(i%2?-1:1)*(t<l?.7:.7),i*.9),s=pull>0?go(s0,{...MO,yaw:s0.yaw},pull):s0;guppy(i,t,s.x,s.y,s.z,.19*(1-.55*sm(ti-.08,ti,t)*(i<8?1:0)),s.yaw,NAT,{f:3})}
      if(t<l)C([PX+.3,2.85,6.6],[PX,1.75,0],[PX+.1,2.35,5.2],[PX,1.45,0],sm(nu,th+.6,t)*.9+.1*lin(nu,l,t),28);else C([PX+.1,2.35,5.2],[PX,1.45,0],[PX,1.75,4.2],[PX,1.18,.1],sm(l-.1,l+1,t)*.8+.2*lin(l,b,t),28);
      ui=()=>{mark(false,W/2,430,pop(dn,t)*(1-sm(l+.2,l+.4,t)));pill('Cá ở đó cạn dần',W/2,430,pop(cn,t),{bg:'#ffd45e',s:52})}}}
  else if(n===12){const dg=WD(12,'đào')-.3,bo=WD(12,'đắp')-.2,rl=WD(12,'rào')-.2,ch=WD(12,'chiều')-.10,tp=WD(12,'tép')-.35,cu=WD(12,'cuộn')-.25,hd=WD(12,'đầu')-.35;const dep=sm(dg+.1,bo+.1,t),fill=sm(rl-.1,ch,t);lawn.visible=true;bank.visible=t>bo-.1;bank.scale.y=1;bank.position.y=-.24*(1-sm(bo,bo+.45,t));fence.visible=t>rl;fence.position.y=-1.15*(1-sm(rl,rl+.5,t));
    if(dep<1){dig.visible=true;dig.scale.y=1-dep*.98;dig.position.y=.56*(dep*.98)}if(fill>0){pwater.visible=ptop.visible=true;pwater.scale.y=Math.max(.02,fill);pwater.position.y=.56*(1-Math.max(.02,fill));ptop.position.y=mix(.62,WL,fill);ptop.scale.x=mix(.45,1,fill)}if(t>ch){POND();pwater.scale.y=1;pwater.position.y=0;ptop.position.y=WL;ptop.scale.x=1}
    if(t<bo+.2){const c=((t-dg)/.42),j=Math.floor(c),u=c-j,e=1-sm(dg-.3,dg,t)+sm(bo-.1,bo+.2,t);const y=mix(GY+.1,.75,dep);put(spade,PX-.55+.35*(((j%3)+3)%3)+e*.4,y+.42*Math.abs(Math.sin(u*PI))+e*1.6,.35);spade.rotation.z=-.35;if(t>dg&&t<bo)put(clod,spade.position.x+.9*u,y+.35+1.9*u-1.4*u*u,.35)}
    boots.forEach((g,i)=>{if(t>ch-.2)put(g,PX+1.36+.03*i,GY+.08+1.4*(1-sm(ch-.2,ch+.3,t)),.10+.34*i)});
    if(t>tp&&t<cu+.8)for(let i=0;i<9;i++){const s=tp+i*.07,u=lin(s,s+.7,t);if(u<=0||u>=1)continue;SHR.put(PX+mix(1.25,.45-.18*(i%4),u),2.75+.7*u-1.75*u*u,.25+.08*(i%3),.10,t*3+i,i,t*4)}
    if(t>ch){const boil=sm(cu,cu+.4,t)*(1-sm(hd+.5,hd+1.2,t));if(boil>.05)for(let j=0;j<4;j++){const s=cu+Math.floor((t-cu)/.28)*.28-j*.28*0;splash(PX+.35+.35*Math.sin(j*2.1+Math.floor(t/.28)),WL,.2,s,t,10,.95*boil,j*7+Math.floor(t/.28))}
      const up=sm(hd,hd+.55,t),A={x:PX+.05+.45*Math.sin(t*1.5),y:1.22,z:.12+.2*Math.cos(t*1.5),yaw:Math.atan2(.2*Math.sin(t*1.5),.45*Math.cos(t*1.5))},p=go(A,{x:PX+.72,y:1.62,z:.28,yaw:0},up);fi('lon',0,t,p.x,p.y,p.z,1.15,p.yaw,{f:mix(2.4,.8,up),p:.85*up,jaw:t>hd+.6&&t<hd+.95?1:0});const B=el(t,1,PX-.15,.98,-.12,.45,.2,-1.2,1);fi('lon',1,t,B.x,B.y,B.z,1.05,B.yaw,{f:1.8});splash(PX+1.0,WL,.28,hd+.35,t,20,.7,4)}
    if(t<ch)C([PX+.5,3.6,8.0],[PX,1.75,-.1],[PX+.35,3.3,7.2],[PX,1.80,-.1],lin(a,ch,t),28);else C([PX-.15,2.75,5.6],[PX+.05,1.62,.1],[PX+.90,2.75,5.5],[PX+.84,1.80,.1],sm(ch+.5,hd+.3,t)*.93+.07*lin(ch,b,t),28);
    ui=()=>tag('Đầu y như đầu rắn',[PX+1.04,2.02,.30],-260,-400,pop(hd+.55,t),{bg:'#ffd45e',s:50})}
  else if(n===13){POND();bank.visible=fence.visible=true;bank.position.y=fence.position.y=0;bank.scale.y=1;pwater.scale.y=1;pwater.position.y=0;ptop.position.y=WL;ptop.scale.x=1;const r=WD(13,'đỏ')-.3,bb=WD(13,'bầy')-.2,cp=WD(13,'cặp')-.5,cu=WD(13,'cúi')-.3,no=WD(13,'ầm')-.08,ph=WD(13,'phóng')-.25;
    const back=sm(ph+.15,ph+.6,t);boots.forEach((g,i)=>{const s=sm(cu-.2,cu+.3,t);if(s>0)put(g,PX+1.36+.03*i+.10*back,GY+.08+1.4*(1-s)+.25*Math.sin(back*PI),.10+.34*i)});
    const bx_=PX-.05+.10*Math.sin((t-a)*.5),rs=sm(a+.9,r+.5,t),sc=1+1.6*sm(no,no+.6,t);for(let i=0;i<260;i++){if(hsh(i*13)*.92>rs)continue;const a_=hsh(i*3)*2*PI+t*(.7+.5*hsh(i)),q=Math.sqrt(hsh(i*5+1)),R_=.36*q*sc*mix(.35,1,rs),yy=1.745-(i%3?.02*hsh(i*7):.16*hsh(i*7))-.25*(sc-1)*hsh(i);FRY[Math.floor(t*6+hsh(i)*2)&1].put(bx_+R_*Math.cos(a_),yy,.22+R_*.75*Math.sin(a_),.125+.03*hsh(i*9),0,-a_-PI/2,.1,HOT)}
    const S13=1.15;for(let i=0;i<2;i++){const A=el(t,i,PX-.02,1.02+.27*i,.10,.42,.24,(i?-1:1)*.7,i*1.4),s0=i?no-.35:ph-.30,x0=PX+(i?.10:.30);if(t<s0){fi('lon',i,t,A.x,A.y,A.z,S13,A.yaw,{f:1.2});continue}
      if(t<s0+.35){const u=sm(s0,s0+.35,t),p=go(A,{x:x0,y:1.40,z:.30,yaw:i?-.25:-1.35},u);fi('lon',i,t,p.x,p.y,p.z,S13,p.yaw,{f:4,p:.95*u});continue}
      // con cha vọt về phía đôi ủng rồi rớt lại xuống ao; con mẹ há miệng lao thẳng vô ống kính
      if(i){const J=(t-s0-.35)/1.15;if(J<1)fi('lon',i,t,x0+.75*J,1.40+4.3*J-4.55*J*J,.30,S13,-.25,{f:4,p:mix(1.0,-1.15,sm(.1,.95,J)),jaw:J>.08&&J<.6?1:0});else{const q=el(t,3,PX+.30,1.0,.0,.35,.2,1.1,0),p=go({x:x0+.75,y:1.15,z:.30,yaw:-.25},q,sm(1,1.7,J));fi('lon',i,t,p.x,p.y,p.z,S13,p.yaw,{f:2.5,p:-1.0*(1-sm(1,1.5,J))})}splash(x0+.25,WL,.32,s0+.42,t,40,1.35,5);splash(x0+.68,WL,.32,s0+1.38,t,26,1.0,14)}
      else{const J=cl((t-s0-.35)/Math.max(.5,b-.02-s0-.35)),q=J*J*.55+J*.45;fi('lon',i,t,mix(x0,PX+.585,q),mix(1.40,2.62,q)+.55*Math.sin(PI*Math.min(1,J*1.02))*(1-.4*J),mix(.30,4.95,q),S13*1.1,mix(-1.35,-PI/2,sm(0,.4,J)),{f:5,p:mix(.95,-.05,sm(.05,.75,J)),jaw:J>.12?1:0});splash(x0,WL,.35,s0+.42,t,40,1.4,23);if(J>.45)for(let j=0;j<12;j++){const v=lin(.45,1,J);DROP.put(PX+.58+Math.cos(j*2.4)*(.2+.9*v)*(.5+.5*hsh(j)),2.6+Math.sin(j*2.4)*(.3+1.1*v)*(.5+.5*hsh(j)),mix(2.5,4.8,v),.03+.02*hsh(j*3))}}}
    if(t<cu)C([PX+.45,3.5,6.6],[PX,1.85,0],[PX+.10,2.70,4.1],[PX,1.42,.2],sm(a+.3,bb+.3,t)*.9+.1*lin(a,cu,t),28);else C([PX+.10,2.70,4.1],[PX,1.42,.2],[PX+.60,2.70,7.0],[PX+.52,1.95,.1],sm(cu-.1,no-.1,t)*.94+.06*lin(cu,b,t),28);
    ui=()=>{tag('Cả bầy cá con',[bx_,1.70,.4],-30,-430,pop(bb,t)*(1-sm(cp,cp+.2,t)),{bg:'#ffd45e',s:50});tag('Cha mẹ',[el(t,1,PX-.02,1.29,.10,.42,.24,-.7,1.4).x,1.33,.2],90,-190,pop(cp+.1,t)*(1-sm(cu-.1,cu+.1,t)),{s:50})}}
  else{const x=WD(14,'xin')-.35,nh=WD(14,'nhà')-.30;if(t<nh){POND();bank.visible=fence.visible=true;bank.position.y=fence.position.y=0;bank.scale.y=1;pwater.scale.y=1;pwater.position.y=0;ptop.position.y=WL;ptop.scale.x=1;boots.forEach((g,i)=>put(g,PX+1.40+.03*i,GY+.08,.10+.34*i));let c1=null;
      for(let i=0;i<200;i++){const a_=hsh(i*3)*2*PI+t*(.7+.5*hsh(i)),q=Math.sqrt(hsh(i*5+1)),R_=.32*q;FRY[Math.floor(t*6+hsh(i)*2)&1].put(PX-.32+R_*Math.cos(a_),1.745-(i%3?.02*hsh(i*7):.16*hsh(i*7)),.18+R_*.75*Math.sin(a_),.125+.03*hsh(i*9),0,-a_-PI/2,.1,HOT)}
      for(let i=0;i<2;i++){const A=el(t,i,PX-.05,1.00+.26*i,.05,.42,.24,(i?-1:1)*.6,i*1.4);fi('lon',i,t,A.x,A.y,A.z,1.15,A.yaw,{f:1.1})}
      const dp=sm(x-.7,x-.1,t)*(1-sm(x+.15,x+.75,t)),y=mix(2.72,1.86,dp),e=1-sm(a+.1,a+.7,t);put(bagK,PX+.42+e*1.5,y,.42);bagK.rotation.z=.5*dp;if(t>x)for(let i=0;i<3;i++){const u=sm(x,x+.35,t),q=el(t,i,0,0,0,.10,.10,(i%2?-1:1)*1.6,i),p=go({x:PX+.05,y:1.60,z:.3,yaw:0},{x:PX+.42+q.x,y:y-.08+(i-1)*.085,z:.42+q.z,yaw:q.yaw},u);fi('non',i,t,p.x,p.y,p.z,mix(.14,.34,u),p.yaw,{f:2.4});if(i===2)c1=[p.x,p.y+.03,p.z+.05]}splash(PX+.35,WL,.4,x-.1,t,14,.5,3);
      C([PX+.35,2.95,5.4],[PX+.05,1.95,.1],[PX+.42,2.75,3.4],[PX+.36,2.45,.35],sm(x-.2,x+1.1,t)*.9+.1*lin(a,nh,t),28);ui=()=>c1&&tag('Đúng ba con',c1,-60,-420,pop(x+.75,t),{bg:'#ffd45e',s:50})}
    // nhà thằng nhỏ: đúng khung mở đầu, bầy bảy màu về đúng chỗ lúc đầu video
    else{guppies(t-b);C([.20,2.45,6.6],[0,2.02,-.05],CA[0],CA[1],sm(nh-.6,b-.05,t),28)}}
  sw.forEach(s=>s.end());
  return()=>{const v=n===1?1:n===2?1:n===14&&t>WD(14,'nhà')-.30?1:0;if(v)sign([0,.60,ZF+.17],.95,.8*v,{c:'#6b4423'});const ch=n===12?sm(WD(12,'chiều'),WD(12,'chiều')+.4,t)*(1-sm(WD(12,'đầu')-.35,WD(12,'đầu'),t)):n===13?1-sm(WD(13,'cúi')-.4,WD(13,'cúi')+.1,t):0;if(ch>0)sign([PX,GY+.60,-1.04],.92,.8*ch,{c:'#6b4423'});ui()}},
 {keep:['bảy màu','hồ kính','một đêm','ngón tay','than hồng','thả chung','sáng ra','vắng hoe','căng tròn','lơ lửng','tỉnh bơ','cá lóc','lóc bông','con mắt','cá mồi','ít bữa','bỏ ăn','cá tươi','tận miệng','lâu lâu','miếng gió','kín bưng','cuống cuồng','hóa ra','khí trời','chết ngộp','gang tay','nửa đêm','nắp hồ','đành đạch','sống nhăn','khăn ướt','nắp lưới','bốn góc','thời gian','màu đỏ','lốm đốm','con nít','xanh đen','bụng trắng','vệt sẫm','đổi tính','tả tơi','người quen','ao riêng','nửa mét','hai chục','chỗ lạ','cạn dần','sau nhà','bờ cao','rào lưới','chiều chiều','mặt nước','đầu rắn','sát chân','đỏ rực','lững lờ','cục than','cá con','cha mẹ','tụi nhỏ','thằng nhỏ','hàng xóm','ba con','khỏi lo']});
