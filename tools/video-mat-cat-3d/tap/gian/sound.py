# Tiếng động của tập gián. Dùng các hàm có sẵn trong lib/mix.py; WD(n,'từ') là giây đọc tới từ đó ở câu n.
night=loop('4-161127-A',END);put(amb,night*env(N,[(0,1),(P(5),1),(P(5)+.3,.5),(P(6),.8),(P(12),.8),(P(12)+.3,.1),(P(13),.1),(P(13)+.2,1),(P(14),.8),(P(14)+.3,.1),(WD(14,'và'),.1),(END,1)]),0,.028)
click=lambda t:put(sfx,knock(900,.09,1.1),t,.30)
def scurry(a,b,g=.05,r=46):patter(a,b,g,r)
def drip(t,g=.16):
    q=np.arange(int(.16*SR))/SR;put(sfx,verb(np.sin(2*np.pi*(900*q+2600*q*q))*np.exp(-q*30),.35),t,g)
# 1
click(WD(1,'đèn')+.03);scurry(WD(1,'đèn')+.4,WD(1,'bốp')-.3,.04);h=WD(1,'bốp')-.02;put(sfx,whoosh(.3),h-.3,.10);put(sfx,thud(85,.4,1.3)+.5*knock(210,.5,1.6)[:int(.4*SR)],h,.62);s=WD(1,'hất')-.05;put(sfx,whoosh(.5),s,.12);ding(WD(1,'ngon'));click(WD(1,'ngủ')+.12)
# 2
click(WD(2,'sáng')-.04);scurry(WD(2,'túa')-.05,WD(2,'tọt')+.3,.09,80);popS(WD(2,'tọt'),.10,520);buzz(WD(2,'dép'),.06)
# 3
popS(WD(3,'nửa')-.1,.11);c=WD(3,'cắt')-.05;put(sfx,whoosh(.8),c-.1,.12);put(sfx,rocks(.7,90,e=[.4,1,.3]),c,.16);put(sfx,thud(60,.6,.2),WD(3,'ổ')-.2,.34);scurry(c+.4,T0(4),.04,40);popS(WD(3,'phân',1)-.1,.09)
# 4
for i in range(4):popS(WD(4,'mùi')+i*.16,.045,330+i*60)
popS(WD(4,'gọi')-.1,.10);scurry(WD(4,'con')-.1,P(5),.055,34)
# 5
put(sfx,whoosh(.35),P(5)+.1,.08);a=WD(5,'xịt',1)-.1;b=WD(5,'né')-.25;x=flt(noise(b-a),2500,12000);put(sfx,fade(x,.03,.08),a,.075)
for i in range(6):put(sfx,knock(430,.09,.6),WD(5,'rớt')+.15+i*.09,.10,rng.uniform(-.4,.4))
scurry(WD(5,'rớt'),WD(5,'phòng')-.4,.08,70);chime(WD(5,'phòng')-.5);scurry(WD(5,'phòng')+.1,P(6),.05)
# 6
l=WD(6,'tối')-.05;c=WD(6,'cột')-.05;x=flt(noise(c-l),700,4500);put(sfx,fade(x*(.5+.5*np.abs(np.sin(np.arange(len(x))/SR*9))),.05,.1),l,.07);put(sfx,rocks(.5,160,e=[1,.6,.2]),c,.18)
for i in range(3):put(sfx,knock(260+40*i,.16,.8),WD(6,'cất')+.28+i*.14,.24)
scurry(WD(6,'ấy'),P(7),.045);popS(WD(6,'tỉnh')-.1,.12,480)
# 7
m=WD(7,'mà')-.35;put(sfx,knock(150,.35,.5),m,.2);put(sfx,whoosh(.4),m,.06);t_=m+.7
while t_<WD(7,'lau')-.45:drip(t_);t_+=1/1.5
popS(WD(7,'ống')-.15,.11);s=WD(7,'siết')-.2
for i in range(4):put(sfx,clank(1.5,.25),s+.1+i*.2,.05);put(sfx,knock(700,.25,.4),s+.1+i*.2,.10)
l=WD(7,'lau')-.05;x=flt(noise(1.1),900,5200);put(sfx,fade(x*(.5+.5*np.abs(np.sin(np.arange(len(x))/SR*5)))),l,.07)
# 8
chime(P(8)+.1,.9);click(WD(8,'đèn')+.1);ding(WD(8,'êm')-.05)
# 9
put(sfx,thud(52,.8,.1),WD(9,'túa')-.15,.3);scurry(WD(9,'túa')-.1,WD(9,'kẽ')-.3,.075,120);popS(WD(9,'mè')-.2,.10,700);put(sfx,whoosh(.4),WD(9,'kẽ')-.4,.07);popS(WD(9,'bọc',1)-.1,.12);popS(WD(9,'ba')-.15,.13,540)
# 10
put(sfx,whoosh(.35),P(10)+.1,.07);put(sfx,clank(1.8,.3),P(10)+.5,.05);put(sfx,knock(500,.3,.4),P(10)+.5,.14);buzz(WD(10,'khoan')-.03);put(sfx,whoosh(.45,False),WD(10,'cất')-.1,.09);l=WD(10,'lau')-.3;b=WD(10,'mua')-.1;x=flt(noise(b-l),700,4500);put(sfx,fade(x*(.5+.5*np.abs(np.sin(np.arange(len(x))/SR*11)))),l,.06)
ding(WD(10,'bả'),.06);c=WD(10,'chấm')-.15;st=(WD(10,'tránh')-c)/5
for i in range(5):popS(c+st*(i+.35),.12,360+i*30,-.4+i*.2)
popS(WD(10,'tránh')-.05,.10,560)
# 11
scurry(P(11),WD(11,'ăn')-.2,.05);put(sfx,rocks(1.1,60,e=[.5,1,.8]),WD(11,'ăn')-.3,.10);put(sfx,thud(58,.6,.1),WD(11,'lết')-.2,.2);scurry(WD(11,'lết'),WD(11,'phân'),.022,12);popS(WD(11,'phân')-.05,.10,300);scurry(WD(11,'đám'),WD(11,'ăn',1),.05,60)
for i in range(9):put(sfx,knock(420,.09,.4),WD(11,'lịm')-.1+i*.08,.05,rng.uniform(-.4,.4))
# 12
put(sfx,whoosh(.4),WD(12,'đặt')-.3,.07);put(sfx,knock(200,.25,.7),WD(12,'đặt')+.13,.28);put(sfx,whoosh(.4,False),WD(12,'tiếp')-.3,.08);put(sfx,knock(200,.25,.7),WD(12,'tiếp')+.56,.24);popS(WD(12,'bẫy')-.1,.10);buzz(WD(12,'dính')-.1,.07);chime(WD(12,'tháng')-.5,1.12);h=WD(12,'hút')-.35;s=WD(12,'trám')-.25;q=np.arange(int((s-h)*SR))/SR;x=flt(noise(s-h),200,3500)[:len(q)]+.5*np.sin(2*np.pi*170*q);put(sfx,fade(x,.12,.12),h,.06);x=flt(noise(P(13)-s-.3),300,1500);put(sfx,fade(x),s+.15,.045)
# 13
click(WD(13,'đèn')+.12);ding(WD(13,'sáng')-.05,.10);chime(WD(13,'sáng')+.25,1.12)
# 14
put(sfx,whoosh(.6),WD(14,'khiêng')-.1,.08);put(sfx,thud(75,.5,.8),WD(14,'để')+.05,.5);g=WD(14,'nếp')-.4;put(sfx,rocks(.9,45,e=[.3,1,.3]),g,.13);scurry(WD(14,'nhúc')-.1,WD(14,'và')-.1,.075,40);put(sfx,thud(48,.9,.1),WD(14,'nhúc'),.28);click(WD(14,'và')+.05)
mus*=env(N,[(0,1),(P(8)-.1,1),(P(8)+.15,.35),(P(9),.35),(WD(9,'túa')-.3,.15),(WD(9,'túa')+.4,1),(P(11),.7),(P(12),1),(WD(14,'nếp')-.5,1),(WD(14,'nếp'),.25),(END,.4)])[:,None]
