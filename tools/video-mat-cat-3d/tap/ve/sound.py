# Tiếng động của tập ve sầu. Dùng các hàm có sẵn trong lib/mix.py; WD(n,'từ') là giây đọc tới từ đó ở câu n.
night=loop('4-161127-A',END);out_=env(N,[(0,.8),(WD(1,'biến')+.5,.8),(P(2),.5),(WD(2,'câm'),.12),(P(8),.12),(WD(8,'trồi'),.5),(P(9),.12),(WD(10,'ướt'),.6),(P(11),1.1),(WD(12,'sáng')-.3,1.1),(WD(12,'sáng')+.4,.4),(P(14)+1,.35),(END,.6)]);put(amb,night*out_,0,.03)
def scurry(a,b,g=.05,r=46):patter(a,b,g,r)
def dig(a,b,g=.13):
    t=a
    while t<b:put(sfx,rocks(.28,70,e=[1,.6,.1]),t,g,rng.uniform(-.2,.2));t+=.42
def rain_(a,b,g=.10):x=flt(noise(b-a),1200,9000);put(sfx,fade(x,.4,.5),a,g*.55)
def sing(a,b,g=.05,f=4300,pan=0.):
    # tiếng ve: tiếng rè cao, rung nhanh, to dần rồi nhỏ dần
    q=np.arange(int((b-a)*SR))/SR;x=flt(noise(b-a),f*.86,f*1.16)[:len(q)]*(.45+.55*(np.sin(2*np.pi*88*q)>0))*(.8+.2*np.sin(2*np.pi*1.7*q));put(sfx,fade(x,.25,.3),a,g,pan)
def drip(t,g=.07,f=760):popS(t,g,f)
# 1
popS(WD(1,'nhỏ')-.1,.11,640);r=WD(1,'rớt')-.15;g=WD(1,'đất')-.05;put(sfx,whoosh(max(.3,g-r),False),r,.07);put(sfx,thud(190,.15,.4),g,.10);scurry(g+.2,WD(1,'biến'),.03,60);put(sfx,whoosh(.8),WD(1,'biến')-.2,.08);popS(WD(1,'biến')+.7,.10,360)
# 2
sing(P(2)-.05,WD(2,'mà')+.1,.085);sing(P(2)+.2,WD(2,'mà'),.04,5100,.4);put(sfx,whoosh(.8,False),WD(2,'mà')-.1,.10);put(sfx,thud(50,.9,.2),WD(2,'dưới')-.1,.22)
# 3
popS(WD(3,'càng')-.1,.11,430);dig(WD(3,'cào')-.1,P(4)-.2,.13);put(sfx,rocks(.6,60,e=[.4,1,.3]),WD(3,'lấp')-.1,.12)
# 4
dig(P(4),WD(4,'mò')+.1,.13);put(sfx,rocks(.7,90,e=[1,.6,.2]),WD(4,'mò')-.1,.15);popS(WD(4,'rễ')-.1,.11,480);put(sfx,knock(520,.10,.8),WD(4,'cắm')+.1,.13)
t_=WD(4,'hút')
while t_<P(5)-.2:drip(t_,.045,820);t_+=.55
popS(WD(4,'gần')-.1,.10,360)
# 5
for i in range(3):drip(P(5)+.2+i*.4,.055,700+50*i)
e=WD(5,'tè')-.15;l=WD(5,'trét')-.25;x=flt(noise(max(.4,l+.3-e)),1500,6000);put(sfx,fade(x,.1,.2),e,.035);popS(e,.12,560);h=WD(5,'thành')-.1;t_=l
while t_<h:put(sfx,thud(130,.16,.35),t_,.13,rng.uniform(-.2,.2));t_+=.36
ding(WD(5,'láng')-.05,.06);t_=WD(5,'ngoài')
while t_<P(6)-.1:drip(t_,.06,900);t_+=.3
# 6
put(sfx,rocks(.35,50,e=[1,.5,.2]),WD(6,'chật')-.1,.07);put(sfx,rocks(.3,110,e=[1,.4,.1]),WD(6,'nứt')-.1,.15);y=WD(6,'năm')-.2
for i,t in enumerate([WD(6,'chui')-.1,y+.35,y+1.0,WD(6,'bốn')]):popS(t,.12,420+80*i);scurry(t+.05,t+.4,.03,40)
# 7
put(sfx,rocks(.8,60,e=[.5,1,.3]),WD(7,'quắt')-.2,.09);scurry(WD(7,'bỏ')-.1,WD(7,'đào'),.035,34);dig(WD(7,'đào')-.1,WD(7,'rễ',1)-.1,.14);popS(WD(7,'rễ',1)+.1,.12,480)
# 8
put(sfx,thud(60,.6,.3),WD(8,'nấm')-.25,.26);t_=WD(8,'nấm')-.1
for i in range(9):popS(t_+i*.14,.045,900+rng.integers(0,300))
put(sfx,whoosh(max(.6,WD(8,'trồi')-WD(8,'đầu'))),WD(8,'đầu')-.2,.07);put(sfx,rocks(.4,80,e=[1,.6,.2]),WD(8,'trồi')-.1,.13);popS(WD(8,'trồi')+.3,.12,520)
# 9
chime(WD(9,'lớn')-.1);popS(WD(9,'ngón')-.4,.11,440);dig(WD(9,'đào')-.15,WD(9,'dừng')-.1,.14)
# 10
rain_(P(10)+.2,WD(10,'đắp')+.4,.08);g=WD(10,'đắp')-.15;h=WD(10,'ống',1)-.1
for i in range(8):put(sfx,thud(150-6*i,.16,.4),g+.15+i*(h+.35-g)/8,.16,rng.uniform(-.2,.2))
popS(h,.11,400)
# 11
scurry(WD(11,'bò')-.2,WD(11,'bấu'),.05,42);put(sfx,knock(700,.08,.7),WD(11,'bấu'),.10);put(sfx,rocks(.4,130,e=[1,.4,.1]),WD(11,'nứt')-.15,.17);chime(WD(11,'trắng')-.35)
# 12
put(sfx,whoosh(.7,False),WD(12,'rớt')-.1,.07);put(sfx,whoosh(1.2),WD(12,'bơm')-.15,.07);chime(WD(12,'sáng')-.3)
# 13
popS(WD(13,'vài')-.2,.11,360);d=WD(13,'đực')-.35;c=WD(13,'cái')-.35;sing(d,c+.15,.085);sing(d+.4,c+.1,.05,5100,.5);sing(d+.6,c,.045,3900,-.5);put(sfx,rocks(.5,50,e=[1,.6,.2]),WD(13,'rạch')-.1,.10)
for i in range(3):popS(WD(13,'trứng')-.3+i*.18,.08,560+60*i)
# 14
x=flt(noise(P(14)+3-P(14)),200,1100);put(sfx,fade(x,.8,1.2),P(14),.05);put(sfx,whoosh(.8),WD(14,'cành')-.45,.06);popS(WD(14,'tới')+.4,.10,660)
mus*=env(N,[(0,1),(WD(2,'câm')-.2,1),(WD(2,'câm')+.2,.6),(P(4),.8),(WD(8,'nấm')-.3,.9),(WD(8,'nấm')+.1,.45),(P(9),.9),(P(10),.5),(P(11),.6),(WD(12,'sáng')-.2,.6),(WD(12,'sáng')+.2,1.1),(P(14)-.1,1),(P(14)+.5,.45),(END,.5)])[:,None]
