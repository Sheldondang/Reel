# Trộn tiếng: python mix.py <thư mục làm việc> <tên tập>
import os,sys
for out in(sys.stdout,sys.stderr):out.reconfigure(encoding='utf-8',errors='replace') # Windows: đầu ra qua ống là cp1252, không in được chữ Việt
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));WORK,TAP=sys.argv[1],sys.argv[2]
import numpy as np,soundfile as sf,json
from scipy.signal import butter,sosfilt,fftconvolve
from scipy.ndimage import maximum_filter1d
SR=44100;TM=json.load(open(os.path.join(WORK,'time.json'),encoding='utf-8'));END=TM['end'];N=int(END*SR);rng=np.random.default_rng(5)
LN={l['name']:l for l in TM['lines']};T0=lambda n:LN['s'+str(n)]['t0']
def WD(n,w,k=0):
    a=[q for q in LN['s'+str(n)]['words'] if q[0].lower().strip('.,?!')==w];return a[k if k<len(a) else 0][1]
def flt(x,lo=None,hi=None,o=2):
    if lo and hi:s=butter(o,[lo,hi],'band',fs=SR,output='sos')
    elif lo:s=butter(o,lo,'high',fs=SR,output='sos')
    else:s=butter(o,hi,'low',fs=SR,output='sos')
    return sosfilt(s,x)
def clip(n,rate=1.):
    y,_=sf.read(os.path.join(ROOT,'tieng',n+'.wav'));y=y-y.mean();y/=np.sqrt((y**2).mean())+1e-9
    if rate!=1:y=np.interp(np.arange(0,len(y)-1,rate),np.arange(len(y)),y)
    return y
def loop(n,dur,rate=1.,xf=.5):
    y=clip(n,rate);L=int(dur*SR);f=int(xf*SR);o=y.copy()
    while len(o)<L:
        k=np.linspace(0,1,f);o=np.concatenate([o[:-f],o[-f:]*np.sqrt(1-k)+y[:f]*np.sqrt(k),y[f:]])
    return o[:L].copy()
def env(L,pts):
    t=np.arange(L)/SR;return np.interp(t,[p[0] for p in pts],[p[1] for p in pts])
sfx=np.zeros((N,2));amb=np.zeros((N,2));mus=np.zeros((N,2));vo=np.zeros(N)
def put(b,x,t,g=1.,pan=0.):
    i=int(t*SR);
    if i<0:x=x[-i:];i=0
    L=min(len(x),N-i)
    if L<=0:return
    p=np.asarray(pan) if np.ndim(pan) else pan
    if np.ndim(p):p=np.interp(np.linspace(0,1,L),np.linspace(0,1,len(p)),p)
    b[i:i+L,0]+=x[:L]*g*np.cos((p+1)*np.pi/4)*1.2;b[i:i+L,1]+=x[:L]*g*np.sin((p+1)*np.pi/4)*1.2
ir=rng.standard_normal(int(1.6*SR))*np.exp(-np.arange(int(1.6*SR))/SR*4.2);ir=flt(ir,200,5000);ir/=np.sqrt((ir**2).sum())
verb=lambda x,w=.25:np.concatenate([x,np.zeros(len(ir)-1)])+w*fftconvolve(x,ir)
noise=lambda d:rng.standard_normal(int(d*SR))
def horn(d):
    t=np.arange(int(d*SR))/SR;x=0
    for f in(311,370,415,494,622):
        f=f*(1+.012*np.exp(-t*9)*-1)*(1+.0015*np.sin(2*np.pi*5.1*t+f));ph=2*np.pi*np.cumsum(f)/SR
        x=x+sum(np.sin(ph*k+rng.random()*6)*a for k,a in((1,1),(2,.8),(3,.62),(4,.4),(5,.28),(6,.18),(7,.1)))
    x=np.tanh(x*.32)+.05*flt(noise(d),800,5000)[:len(t)];e=np.minimum(1,t/.07)*np.minimum(1,(d-t)/.22);return verb(x*e,.5)
def modal(fs,ds,d=1.2,am=None):
    t=np.arange(int(d*SR))/SR;return sum((am[i] if am else 1/(i+1)**.5)*np.sin(2*np.pi*f*t+i)*np.exp(-t/q) for i,(f,q) in enumerate(zip(fs,ds)))
def thud(f=55,d=.5,b=.5):
    t=np.arange(int(d*SR))/SR;x=np.sin(2*np.pi*(f*t+f*.35*(1-np.exp(-t*30))/30*3))*np.exp(-t*9);return x+b*flt(noise(d),150,1600)*np.exp(-t*32)
def clank(p=1.,d=1.4): 
    x=modal([410*p,1130*p,2190*p,3420*p,4870*p,6350*p],[.5,.42,.3,.2,.12,.08],d);t=np.arange(len(x))/SR;return x*.6+.8*flt(noise(d),2000)*np.exp(-t*90)
def rocks(d,dens,lo=.5,hi=1.,e=None):
    L=int(d*SR);o=np.zeros(L+4000)
    for s in np.sort(rng.random(int(d*dens)))*d:
        if e is not None and rng.random()>np.interp(s/d,np.linspace(0,1,len(e)),e):continue
        m=int(rng.uniform(.012,.05)*SR);t=np.arange(m)/SR;f=rng.uniform(900,4200);i=int(s*SR);o[i:i+m]+=(np.sin(2*np.pi*f*t)*.55+rng.standard_normal(m)*.7+.4*np.sin(2*np.pi*f*.37*t))*np.exp(-t*rng.uniform(110,260))*rng.uniform(.1,1)**1.6
    o=flt(o,250,9000);return o[:L]
def whoosh(d,up=True):
    x=noise(d);t=np.linspace(0,1,len(x));a=flt(x,200,900);b=flt(x,900,5000);k=t if up else 1-t;return (a*(1-k)+b*k)*np.sin(np.pi*t)**1.6

P=lambda n:T0(n)-.12
def fade(x,a=.08,b=.15):
    n=len(x);return x*np.minimum(1,np.arange(n)/SR/a)*np.minimum(1,(n-np.arange(n))/SR/b)
def popS(t,g=.10,f=620,pan=0):
    q=np.arange(int(.13*SR))/SR;put(sfx,np.sin(2*np.pi*(f*q+f*3.2*q*q))*np.exp(-q*26),t,g,pan)
def ding(t,g=.07):put(sfx,verb(modal([1046,1568,2093],[.35,.25,.15],1.1),.3),t,g)
def buzz(t,g=.11):
    q=np.arange(int(.32*SR))/SR;put(sfx,fade(flt(np.sign(np.sin(2*np.pi*150*q)),100,1600)*(np.sin(2*np.pi*6*q)>-.2)),t,g)
def knock(f=180,d=.25,b=.7):return verb(modal([f,f*2.3,f*3.9],[.05,.03,.018],d)+b*flt(noise(d),300,3000)*np.exp(-np.arange(int(d*SR))/SR*60),.12)
def patter(a,b,g,rate=26):
    for q in np.sort(rng.random(int((b-a)*rate)))*(b-a):
        m=int(.012*SR);put(sfx,rng.standard_normal(m)*np.exp(-np.arange(m)/SR*420),a+q,g*rng.uniform(.4,1),rng.uniform(-.5,.5))
def chime(t,k=1.):put(sfx,verb(sum(np.concatenate([np.zeros(int(i*.07*SR)),modal([f*k],[.3],.9),np.zeros(int((3-i)*.07*SR))])[:int(.9*SR)] for i,f in enumerate((784,988,1175))),.3),t,.05)
# nhạc nền tự viết: vui, nhẹ, gảy ngắn
bt=60/104;ch=[(48,[60,64,67,72]),(43,[59,62,67,71]),(45,[60,64,69,72]),(41,[60,65,69,72])];mf=lambda m:440*2**((m-69)/12)
def pz(m,d=.45):
    q=np.arange(int(d*SR))/SR;f=mf(m);return (np.sin(2*np.pi*f*q)+.5*np.sin(4*np.pi*f*q)+.2*np.sin(6*np.pi*f*q))*np.exp(-q*11)*np.minimum(1,q/.003)
def mar(m):
    q=np.arange(int(.6*SR))/SR;f=mf(m);return (np.sin(2*np.pi*f*q)*np.exp(-q*8)+.35*np.sin(2*np.pi*f*3.9*q)*np.exp(-q*26))*np.minimum(1,q/.002)
i=0;bar=4*bt;mel=[72,None,76,74,72,None,67,None,71,None,74,72,71,None,67,None]
while i*bar<END:
    b_,c=ch[i%4];t=i*bar
    for q in range(4):put(mus,pz(b_-(0 if q%2==0 else -7),.4),t+q*bt,.075)
    for q in range(4):
        for n_ in c[:3]:put(mus,pz(n_,.22),t+(q+.5)*bt,.022,.25)
    if (i//4)%2==1:
        for q in range(8):
            m=mel[(i%2)*8+q]
            if m:put(mus,mar(m+(0 if i%4<2 else -2 if m!=67 else 2)),t+q*bt/2,.045,-.25)
    for q in range(8):hh=flt(noise(.04),7000);put(mus,hh*np.exp(-np.arange(len(hh))/SR*110),t+q*bt/2,.010 if q%2 else .004,.3)
    i+=1

# --- tiếng động riêng của tập
exec(compile(open(os.path.join(ROOT,'tap',TAP,'sound.py'),encoding='utf-8').read(),'sound.py','exec'))
if not os.path.exists(os.path.join(WORK,'vo','s1.wav')):
    m=sfx+amb+mus*1.3;sf.write(os.path.join(WORK,'mix_raw.wav'),m*.7,SR,subtype='FLOAT');sys.exit()
# --- lời đọc
for l in TM['lines']:
    y,_=sf.read(os.path.join(WORK,'vo',l['name']+'.wav'));i=int(l['t0']*SR);vo[i:i+len(y)]+=y[:N-i]
vo=flt(vo,75);vo+=.28*flt(vo,2800,7000);vo/=np.sqrt((vo[np.abs(vo)>.01]**2).mean())
e=np.sqrt(np.convolve(vo**2,np.ones(1500)/1500,'same'));vo=vo*np.minimum(1.6,(1/(e+.35))**.35);vo=np.tanh(vo*.36)/.36*.125
# giữ cổng .45 giây để nhạc không phập phồng theo từng chỗ ngắt
ac=np.convolve(maximum_filter1d((e>.12).astype(float),int(.9*SR)),np.ones(int(.22*SR))/int(.22*SR),'same').clip(0,1)
dk=lambda db:(1-(1-10**(-db/20))*ac)[:,None]
print('rms sfx/vo',[round(20*np.log10(np.sqrt((x**2).mean())+1e-9),1) for x in(sfx,amb,mus,vo)])
m=sfx*dk(8)+amb*dk(8)+mus*1.35*dk(8)+vo[:,None]*1.18
m*=env(N,[(0,1),(END-.05,1),(END-.005,0)])[:,None];sf.write(os.path.join(WORK,'mix_raw.wav'),m*.7,SR,subtype='FLOAT')
bg=sfx*dk(8)+amb*dk(8)+mus*1.35*dk(8)
for l in TM['lines']:
    a,b=int(l['t0']*SR),int((l['t0']+l['dur'])*SR);q=lambda x:20*np.log10(np.sqrt((x**2).mean()));vb=flt(vo[a:b]*1.18,300,4000);bb=flt(bg[a:b].mean(1),300,4000);print(l['name'],'lời hơn nền (300–4k):',round(q(vb)-q(bb),1),'dB')
