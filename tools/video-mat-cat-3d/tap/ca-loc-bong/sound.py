# Tiếng động của tập cá lóc bông. Dùng các hàm có sẵn trong lib/mix.py; WD(n,'từ') là giây đọc tới từ đó ở câu n.
night=loop('4-161127-A',END);out_=env(N,[(0,.05),(WD(7,'nửa')-.4,.05),(WD(7,'nửa'),.8),(WD(7,'nằm')-.1,.8),(WD(7,'nằm')+.2,.05),(WD(11,'nuôi')-.6,.05),(WD(11,'nuôi')-.2,.6),(P(12),.6),(WD(14,'nhà')-.4,.6),(WD(14,'nhà')-.1,.05),(END,.05)]);put(amb,night*out_,0,.03)
# máy sục khí nhỏ trong phòng khách: tiếng nước rì rầm
def murmur(a,b,g=.02):
    q=np.arange(int((b-a)*SR))/SR;put(amb,fade(flt(noise(b-a),300,1300)[:len(q)]*(.7+.3*np.sin(2*np.pi*3.1*q)),.3,.3),a,g)
murmur(0,WD(11,'nuôi')-.5);murmur(WD(14,'nhà')-.3,END)
def wet(t,g=.3,d=.7,pan=0.):
    # nước văng: tiếng đập trầm rồi rào xuống
    q=np.arange(int(d*SR))/SR;put(sfx,flt(noise(d),350,5200)[:len(q)]*np.exp(-q*6.5)*np.minimum(1,q/.012)+.8*thud(85,d,.3)[:len(q)],t,g,pan)
    for i in range(6):drip(t+.12+i*.07+rng.random()*.05,g*.16,520+rng.random()*600)
def drip(t,g=.06,f=760):popS(t,g,f,rng.uniform(-.4,.4))
def bub(a,b,g=.05,r=7):
    for q in np.sort(rng.random(max(1,int((b-a)*r))))*(b-a):popS(a+q,g*rng.uniform(.4,1),rng.uniform(300,620),rng.uniform(-.4,.4))
def swish(t,g=.07,d=.35):put(sfx,flt(noise(d),200,1800)*np.sin(np.pi*np.linspace(0,1,int(d*SR)))**1.4,t,g,rng.uniform(-.3,.3))
# 1
put(sfx,whoosh(.6),WD(1,'tiệm')-.45,.08);popS(WD(1,'ngón')-.1,.10);chime(WD(1,'sọc')-.2,1.12);v=WD(1,'thả')-.55;wet(v+.38,.20);bub(v+.5,P(2),.05)
# 2
ding(P(2)+.1,.05);popS(WD(2,'bụng')-.1,.11,420);swish(WD(2,'nhìn')-.45);popS(WD(2,'tỉnh'),.10,330)
# 3
put(sfx,whoosh(.4),WD(3,'miệng')-.3,.08);popS(WD(3,'mắt')-.3,.10,500);w=WD(3,'nuốt')-.12;swish(w-.5,.06);put(sfx,thud(120,.25,.5),w,.34);popS(w+.05,.16,260);bub(w+.1,P(4),.05,6)
# 4
for i in range(8):drip(P(4)+.05+i*.06,.05,700)
for i in range(5):swish(P(4)+.6+i*.5,.05)
buzz(WD(4,'bỏ')-.2,.09);d=WD(4,'đổi')-.1
for i in range(5):drip(d+.45+i*.10,.09,520)
put(sfx,whoosh(.4),WD(4,'kẹp')-.45,.06);b=WD(4,'bốp')-.08;put(sfx,knock(260,.2,1.),b-.02,.30);wet(b,.34);wet(WD(4,'ướt')-.2,.30,.6,.2)
# 5
put(sfx,whoosh(.9),WD(5,'thổi')-.6,.09);r=WD(5,'trồi')-.35
for i in range(3):popS(r+i*.55+.5,.13,300);bub(r+i*.55+.5,r+i*.55+.9,.05,8)
a=WD(5,'đổ')-.05;e=WD(5,'nắp')-.05;x=flt(noise(e-a),400,3600);put(sfx,fade(x,.1,.15),a,.09);bub(a,e,.06,12);c=WD(5,'đậy')-.15;put(sfx,whoosh(.4,False),c,.07);put(sfx,thud(95,.3,.7),c+.43,.36)
# 6
t=P(6)+.1
while t<WD(6,'chết')-.35:put(sfx,knock(150+rng.random()*40,.14,.6),t,.15,rng.uniform(-.4,.4));t+=.30+rng.random()*.12
bub(P(6),WD(6,'chết'),.05,8);popS(WD(6,'hít')-.2,.11);buzz(WD(6,'chết')-.1,.08);m=WD(6,'múc')-.45;put(sfx,whoosh(.45),m-.5,.10)
for i in range(3):wet(m+.24+i*.75,.16,.5)
ding(WD(6,'gang')-.1,.07)
# 7
r=WD(7,'rầm')-.05;swish(r-.7,.10,.5);wet(r+.04,.34);put(sfx,thud(60,.7,.9),r,.62);put(sfx,clank(.7,1.0),r+.05,.13);re=min(r+1.15,WD(7,'nằm')-.05);wet(re,.22,.5);put(sfx,thud(110,.2,.5),re,.4);put(sfx,thud(75,.4,.8),re+.25,.32,.4)
for i in range(int((WD(7,'quấn')-.3-re-.2)/.31)):put(sfx,knock(210,.12,.9),re+.2+i*.31,.20)
q=WD(7,'quấn')-.35;put(sfx,whoosh(.4,False),q,.07);put(sfx,rocks(.5,40,250,900)*.4,q+.4,.10);wet(WD(7,'hồ',1)+.13,.18,.5);l=WD(7,'thay')+.10;put(sfx,clank(1.5,.4),l+.48,.09);k=WD(7,'khóa')-.1
for i in range(4):put(sfx,knock(900,.08,.8),k+i*.16,.17,[-.4,.4,-.3,.3][i])
# 8, 9
put(sfx,whoosh(1.2,False),WD(8,'phai')-.4,.07);popS(WD(8,'xỉn'),.11,300);put(sfx,whoosh(.4),WD(8,'thuốc')-.75,.07);popS(WD(8,'bệnh')-.1,.09,380)
ding(P(9)+.2,.07);put(sfx,whoosh(.4,False),P(9)+.15,.06);popS(WD(9,'áo')-.1,.10,560);n_=WD(9,'thay')-.35;chime(n_,1.12);bub(n_,n_+.7,.06,14)
for w_,f in(('xanh',520),('bụng',600),('vệt',460)):popS(WD(9,w_)-.2,.10,f)
# 10
x=WD(10,'xúm')-.3
for i in range(8):
    if x+i*.42<WD(10,'vớt')-.5:swish(x+i*.42,.09,.32)
for i in range(3):put(sfx,knock(240,.14,1.),WD(10,'vây')-.3+i*.45,.18)
vt=WD(10,'vớt')-.45;wet(vt+.45,.20,.5);wet(vt+1.05,.22);put(sfx,whoosh(.4,False),WD(10,'gửi')-.2,.08);wet(WD(10,'gửi')+.42,.30)
# 11
d=WD(11,'đụng')-.05
for i in range(2):put(sfx,thud(130,.25,.4),d+i*1.0,.36,.5)
popS(WD(11,'nửa')-.1,.10);popS(WD(11,'mét',1)-.1,.13,430);wet(WD(11,'thả')+.14,.32);buzz(WD(11,'đừng')-.1,.13);l=WD(11,'lạ')
t=l
while t<P(12)-.4:swish(t,.08,.3);put(sfx,thud(150,.16,.4),t+.1,.18);t+=.6
# 12
g=WD(12,'đào')-.3;t=g
while t<WD(12,'đắp')-.2:put(sfx,rocks(.32,80,e=[1,.6,.1]),t+.2,.20);put(sfx,thud(100,.2,.6),t+.2,.24);t+=.42
put(sfx,thud(70,.4,.6),WD(12,'đắp')+.2,.34);f=WD(12,'rào')-.2
for i in range(3):put(sfx,knock(330,.14,.8),f+.2+i*.14,.18)
x=flt(noise(1.),400,2600);put(sfx,fade(x,.2,.3),f+.1,.06)
for i in range(6):drip(WD(12,'tép')+.3+i*.09,.09,560)
c=WD(12,'cuộn')-.25;h=WD(12,'đầu')-.35;t=c
while t<h+.3:wet(t,.12,.35,rng.uniform(-.3,.3));t+=.28
wet(h+.35,.28);put(sfx,thud(48,.9,.1),h+.4,.30)
# 13
chime(WD(13,'đỏ')-.2,1.12);bub(WD(13,'đỏ'),WD(13,'bầy'),.03,5);popS(WD(13,'bầy')-.2,.10);popS(WD(13,'cặp')-.4,.10,420);put(sfx,whoosh(.4),WD(13,'cúi')-.2,.05);n_=WD(13,'ầm')-.08
wet(n_+.10,.44,.9,.1);v_=WD(13,'phóng')-.25;wet(v_+.10,.46,.9,-.1);put(sfx,whoosh(.8),v_+.1,.16);put(sfx,thud(56,.8,.6),v_+.12,.45)
put(sfx,thud(52,.9,.7),n_+.06,.6);wet(n_+1.05,.26)
# 14
x_=WD(14,'xin')-.35;put(sfx,whoosh(.4,False),x_-.7,.06);wet(x_-.08,.20,.5);popS(x_+.75,.12);swish(WD(14,'nhà')-.4,.08,.4)
mus*=env(N,[(0,1),(WD(3,'đút')-.2,1),(WD(3,'đút'),.3),(P(4),.3),(P(4)+.3,1),(WD(6,'hóa')-.2,.8),(WD(6,'chết'),.35),(WD(6,'múc'),.9),(WD(7,'nửa')-.3,.9),(WD(7,'nửa'),.15),(WD(7,'quấn'),.15),(WD(7,'quấn')+.4,1),(WD(11,'thả'),1),(WD(11,'đừng'),.3),(P(12),.35),(P(12)+.3,1),(WD(12,'cuộn')-.3,1),(WD(12,'cuộn'),.35),(P(13),.8),(WD(13,'mặt')-.3,.8),(WD(13,'mặt'),.15),(P(14),.3),(P(14)+.4,1),(END,1)])[:,None]
