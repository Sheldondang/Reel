# Tiếng động của tập mối. Dùng các hàm có sẵn trong lib/mix.py; WD(n,'từ') là giây đọc tới từ đó ở câu n.
bird=loop('4-187769-A',END);put(amb,bird*env(N,[(0,1),(P(6),.6),(P(6)+1.5,.12),(P(13),.12),(P(13)+.3,.9),(P(14)-.2,.6),(P(14)+.3,0),(WD(14,'rồi'),0),(WD(14,'rồi')+.8,1),(END,1)]),0,.030,-.4)
# 1 quét
s=WD(1,'quét')-.12;put(sfx,whoosh(.6),0,.05);x=flt(noise(1.4),900,7000)*(.55+.45*np.sin(np.arange(int(1.4*SR))/SR*2*np.pi*2.6));put(sfx,fade(x),s,.15);put(sfx,rocks(1.6,90,e=[.6,1,.7,.5,.1]),s+.15,.20);ding(WD(1,'sạch'))
# 2
chime(WD(2,'sáng'));m1=WD(2,'mọc')-.6;put(sfx,rocks(1.7,70),m1,.10)
for i in range(9):popS(m1+i*.17,.045,300+i*45)
b=WD(2,'bẻ');put(sfx,knock(300,.25,1.3),b,.3);put(sfx,rocks(.8,120,e=[1,.4,.1]),b,.2);patter(b+.2,T0(3)-.3,.05)
# 3
w=WD(3,'gió')-.35;bd=WD(3,'trộn')-.4;x=flt(noise(bd-w+.2),250,1100);put(sfx,fade(x*(.6+.4*np.sin(np.arange(len(x))/SR*4)),.3,.3),w,.24);put(sfx,thud(110,.2,.3),WD(3,'chết')+.35,.15);popS(WD(3,'mất'),.08,500)
for i in range(15):put(sfx,knock(240+30*rng.random()*(i%4),.10,.6),bd+i*.21+rng.uniform(-.05,.05),.10*rng.uniform(.7,1.2),rng.uniform(-.3,.3))
popS(WD(3,'đường'),.12)
# 4
a=WD(4,'xịt',1)-.1;put(sfx,rocks(.7,110,e=[1,.4,.1]),a+.15,.15);d=WD(4,'rụng')-.1;put(sfx,whoosh(.35),WD(4,'lấy')-.1,.07);x=flt(noise(d+.35-a),2500,12000);put(sfx,fade(x,.03,.08),a,.075)
for i in range(10):put(sfx,knock(420,.09,.5),d+.21+i*.055+rng.uniform(-.015,.015),.08*rng.uniform(.7,1.2),rng.uniform(-.5,.5))
ding(WD(4,'xong'))
# 5
chime(WD(5,'hai'),1.12);q=WD(5,'lõm')-.05;put(sfx,verb(thud(80,.35,1.)+.6*modal([190,420],[.05,.03],.35),.15),q,.5);put(sfx,rocks(.35,150,e=[1,.3]),q,.15);o=WD(5,'trong')-.08;put(sfx,knock(260,.3,1.2),o,.18);patter(o+.3,T0(6)-.2,.05);popS(o+.3,.10)
# 6
d6=WD(6,'dưới')-.15;put(sfx,whoosh(1.2,False),d6-.7,.15);put(sfx,flt(noise(.9),80,500)*np.sin(np.linspace(0,np.pi,int(.9*SR))),d6+.2,.14);put(sfx,rocks(.9,90),d6+.2,.12);patter(d6+.8,T0(7),.035,34);popS(WD(6,'đó'),.13)
# 7
patter(T0(7),T0(8),.035,34);put(sfx,whoosh(.9),P(7),.08);popS(WD(7,'chúa'),.12);e0=WD(7,'đẻ')-.2
for i in range(22):
    tt=e0+(P(8)+.1-.2-e0)*(i+rng.uniform(-.3,.3))/24
    if tt<P(8):popS(tt,.05,700+rng.uniform(-120,160),-.4)
# 8
for i in range(3):
    tt=P(8)+(i+1)*.604
    if tt<WD(8,'chưa')-.1:put(sfx,verb(clank(.55,.3)*.4+thud(90,.3,.9),.1),tt,.26)
buzz(WD(8,'chưa'));put(sfx,thud(60,.5,.2),WD(8,'chết'),.25);popS(WD(8,'con')+.5,.13,520);patter(WD(8,'con')-.3,WD(8,'con')+.7,.12,24)
# 9
buzz(WD(9,'đừng'));buzz(WD(9,'phá')-.05);q=WD(9,'đặt')-.2;put(sfx,whoosh(.4),q-.1,.07);put(sfx,knock(170,.3,.9),q+.13,.35);popS(q+.55,.10);k=WD(9,'vài')-.1;chime(k,1.26);put(sfx,rocks(.8,60),k-.7,.10);patter(k,P(10),.05,30)
# 10
patter(P(10),WD(10,'ăn')-.1,.045,30);patter(WD(10,'ăn')-.1,WD(10,'về')-.2,.07,46);popS(WD(10,'mớm')+.05,.09,480);q=WD(10,'đặt')-.2;put(sfx,knock(210,.2,.5),q-.5,.16);put(sfx,thud(110,.2,.3),WD(10,'nhẹ')-.08,.2);popS(WD(10,'nhẹ')+.15,.1);g=WD(10,'về')-.2;put(sfx,whoosh(1.1,False),g,.1);patter(g+.6,P(11),.035,34)
for i in range(8):popS(g+.8+i*.22,.05,430+i*22,.3*(-1)**i)
popS(WD(10,'đó'),.13)
# 11
chime(P(11)+.05,.89);m=WD(11,'nhưng')-.1;st=WD(11,'kẹt')-.1;d=WD(11,'thợ')-.15
for i in range(14):
    tt=m+.2+i*(d-m-.3)/14;x=flt(noise(.12),900,5000);put(sfx,fade(x,.02,.05),tt,.05)
buzz(st,.07)
for i in range(16):put(sfx,knock(380,.09,.4),d+(i+rng.uniform(-.3,.3)*(i>0))*(P(12)-d)/16,.06*rng.uniform(.6,1.2),rng.uniform(-.5,.5))
# 12
chime(P(12)+.05,.75);x=flt(loop('3-117504-A',TE12-P(12)) ,None,900) if False else flt(noise(T0(13)-P(12)),80,300);put(sfx,fade(x,.6,.4),P(12),.035);put(sfx,thud(55,.6,.1),WD(12,'lịm'),.3)
# 13
c=WD(13,'trám')-.25;x=flt(noise(1.2),400,2200)*(.7+.3*np.sin(np.arange(int(1.2*SR))/SR*40));put(sfx,fade(x),c,.13);f=WD(13,'khung')-.2;put(sfx,whoosh(.35),f,.08);k=WD(13,'gõ')-.05
for z in(0,.32):put(sfx,knock(230,.3,.9)*1.2,k+z,.32)
ding(WD(13,'chắc'))
# 14
w=WD(14,'mối')-.4;yr=WD(14,'rồi')-.15;D=w+.5-P(14);r=loop('4-161127-A',D);put(amb,r*env(len(r),[(0,0),(.4,1),(max(.5,D-1.2),1),(D,0)]),P(14),.055);sh=WD(14,'rụng')-.1
q=np.arange(int((sh+.6-w)*SR))/SR;x=sum(np.sin(2*np.pi*f*q+3*np.sin(2*np.pi*5*q+f)) for f in(352,404,466));x=flt(np.tanh(x),250,3500);put(sfx,fade(x,.4,.5),w,.05)
for i in range(9):put(sfx,knock(500,.07,.3),sh+.5+i*.06,.06)
patter(WD(14,'cặp')-.1,yr,.07,34)
chime(yr,1.12);mr=WD(14,'một',1)-.25;put(sfx,rocks(1.2,60),mr-.4,.10)
for i in range(7):popS(mr-.4+i*.17,.05,300+i*45)
lp=lambda k:env(N,[(0,1),(P(12)-.3,1),(P(12)+.2,.25),(P(13)-.2,.25),(P(13)+.2,1),(P(14),.8),(P(14)+.3,.45),(WD(14,'rồi'),.45),(WD(14,'rồi')+.4,1),(END,1)])
# nền trầm rất khẽ khi ở dưới đất
u0,u1=WD(6,'dưới'),P(13);put(amb,fade(flt(noise(u1-u0),50,260),1.,1.),u0,.018)
mus*=lp(0)[:,None]
