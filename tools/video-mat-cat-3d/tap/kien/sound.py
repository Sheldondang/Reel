# Tiếng động của tập kiến chúa. Dùng các hàm có sẵn trong lib/mix.py; WD(n,'từ') là giây đọc tới từ đó ở câu n.
night=loop('4-161127-A',END);out_=env(N,[(0,.9),(P(3)+.8,.9),(P(4)+1,.25),(P(5),.8),(WD(5,'trong'),.8),(WD(5,'trong')+.5,.12),(WD(10,'bò'),.12),(WD(10,'bò')+.4,.9),(WD(10,'bữa'),.9),(WD(10,'bữa')+.4,.2),(P(12),.6),(P(13),.6),(P(13)+1,.15),(P(14),.15),(P(14)+.4,1),(END,1)]);put(amb,night*out_,0,.03)
def scurry(a,b,g=.05,r=46):patter(a,b,g,r)
def dig(a,b,g=.13):
    t=a
    while t<b:put(sfx,rocks(.28,70,e=[1,.6,.1]),t,g,rng.uniform(-.2,.2));t+=.42
def rain_(a,b,g=.10):x=flt(noise(b-a),1200,9000);put(sfx,fade(x,.4,.5),a,g*.55)
def flap(a,b,g=.07):
    q=np.arange(int((b-a)*SR))/SR;x=flt(noise(b-a),150,900)[:len(q)]*(.55+.45*np.sin(2*np.pi*46*q));put(sfx,fade(x,.1,.15),a,g)
# 1
rain_(.0,WD(1,'kiến')+.4,.07);flap(P(1)+.5,WD(1,'đáp')+.1);put(sfx,thud(90,.3,.6),WD(1,'đáp')+.1,.22);g=WD(1,'gạt')-.1;scurry(g,g+.6,.05,40)
for i in range(4):put(sfx,knock(900+90*i,.08,.7),g+.55+i*.13,.12,-.3+.2*i)
# 2
c=WD(2,'chim')-.25;put(sfx,whoosh(.4),c-.05,.12);put(sfx,thud(70,.5,1.2),c+.33,.5);s=WD(2,'nhện')-.15;buzz(s,.05);scurry(s,s+.6,.06,30);scurry(WD(2,'kiến')-.1,WD(2,'thèm'),.055,60);dig(WD(2,'chui')+.35,P(3),.10)
# 3
dig(WD(3,'ngoạm')-.1,WD(3,'lôi')-.1);scurry(WD(3,'lôi'),WD(3,'xuống'),.04,26);popS(WD(3,'miệng'),.08,300);dig(WD(3,'đào')-.1,WD(3,'phòng'),.12);put(sfx,thud(60,.6,.3),WD(3,'phòng')-.2,.3);scurry(WD(3,'xoay')-.1,WD(3,'người'),.04,30)
# 4
s=WD(4,'lấy')-.1
for i in range(7):put(sfx,knock(230+20*(i%3),.14,.9),s+.42+i*.13,.17,rng.uniform(-.2,.2))
put(sfx,thud(52,.8,.2),WD(4,'nhốt'),.34);popS(WD(4,'lối')-.1,.10,300);popS(WD(4,'lương')-.1,.10,270);popS(WD(4,'ai')-.1,.10,240)
# 5
scurry(P(5),WD(5,'đồ')-.2,.045,26);put(sfx,thud(140,.25,.5),WD(5,'đồ')+.05,.2);put(sfx,whoosh(.7,False),WD(5,'trong')-.1,.08)
for i in range(7):popS(WD(5,'trứng')-.35+i*.17,.08,420+i*45)
# 6
chime(P(6)+.1)
for i in range(7):popS(WD(6,'nở')-.2+i*.10,.09,520+i*40)
scurry(WD(6,'ngóc')-.1,P(7),.025,18)
# 7
l=WD(7,'lưng')-.5;put(sfx,whoosh(.4),l,.09);popS(l+.1,.12,360);popS(WD(7,'bắp')-.2,.10,500);x=flt(noise(P(8)-WD(7,'tan')),200,900);put(sfx,fade(x,.3,.4),WD(7,'tan')-.25,.035)
for i in range(4):popS(WD(7,'tan')+i*.4,.06,620+i*30)
# 8
t_=WD(8,'giọt')-.4
while t_<P(9)-.6:popS(t_,.055,680);t_+=1/.7
popS(WD(8,'mấy')-.1,.11,330)
# 9
e=WD(9,'chui')-.25;scurry(e-.5,e+.3,.05,60);put(sfx,rocks(.5,60,e=[1,.6,.2]),e,.12);popS(e+.35,.14,760);popS(WD(9,'thua')-.1,.11,400)
# 10
dig(WD(10,'đào')-.1,WD(10,'bò')-.1,.14);scurry(WD(10,'bò')-.1,WD(10,'tha')+.4,.06,70);ding(WD(10,'tha'),.07);scurry(WD(10,'tha')+.5,WD(10,'bữa')+.2,.05,50);chime(WD(10,'bữa')+.3)
# 11
r=WD(11,'mưa')-.3;q=WD(11,'tạnh')-.15;rain_(r-.2,q+.3,.17);put(sfx,thud(42,1.4,.1),r+.2,.35);w=WD(11,'nước');x=flt(noise(q-w),150,700);put(sfx,fade(x,.4,.6),w,.07);scurry(WD(11,'ngậm')-.2,WD(11,'mưa',1),.08,110);dig(WD(11,'vun')-.1,P(12)-.3,.12)
# 12
c=WD(12,'cắt')-.15;chime(P(12)+.1);put(sfx,whoosh(.8),c-.1,.14);put(sfx,rocks(.7,90,e=[.4,1,.3]),c,.16);put(sfx,thud(50,.9,.2),c+.35,.34);scurry(c+.5,P(13),.06,110)
# 13
put(sfx,whoosh(.7),P(13),.06);scurry(P(13),P(14),.03,60);popS(WD(13,'sống')-.1,.13,430)
# 14
m=WD(14,'mở')-.2;put(sfx,rocks(.6,80,e=[.4,1,.3]),m,.15);scurry(m,WD(14,'túa')+.3,.07,120);flap(WD(14,'túa')-.3,WD(14,'vậy')-.2,.10);flap(WD(14,'vậy')-.35,END-.1,.07);rain_(WD(14,'vậy')-.35,END,.07)
mus*=env(N,[(0,1),(WD(5,'trong')-.1,1),(WD(5,'trong')+.4,.45),(P(6),.45),(P(6)+.5,.9),(WD(11,'đêm')-.2,1),(WD(11,'đêm')+.2,.4),(WD(11,'tạnh'),.4),(P(12),1.1),(WD(14,'hầu')-.1,1),(WD(14,'vậy')-.2,.4),(END,.5)])[:,None]
