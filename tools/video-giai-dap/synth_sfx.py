# Bộ tiếng nhẹ: không có tiếng trầm dưới 200 Hz, mỗi tiếng vào/ra mềm
import numpy as np,wave
S=48000;rng=np.random.default_rng(7)
def out(n,x,pk):
    x=x/np.abs(x).max()*pk;f=int(.004*S);x[:f]*=np.linspace(0,1,f);x[-f*4:]*=np.linspace(1,0,f*4)
    w=wave.open(f'sfx/{n}.wav','wb');w.setparams((1,2,S,0,'NONE',''));w.writeframes((x*32767).astype('<i2').tobytes())
T=lambda d:np.arange(int(d*S))/S
def mar(f,d=.5):  # marimba
    t=T(d);return np.sin(2*np.pi*f*t)*np.exp(-t*11)+.28*np.sin(2*np.pi*f*3.93*t)*np.exp(-t*32)
def bell(f,d=1.1):
    t=T(d);return sum(a*np.sin(2*np.pi*f*m*t)*np.exp(-t*k) for m,a,k in((1,1,4.5),(2.01,.35,7),(3.02,.12,11)))
def air(d,lo,hi,peak):
    n=int(d*S);F=np.fft.rfft(rng.standard_normal(n));fr=np.fft.rfftfreq(n,1/S);F*=np.exp(-((np.log2(np.maximum(fr,1)/np.sqrt(lo*hi)))/(np.log2(hi/lo)/2))**2)
    x=np.fft.irfft(F,n);u=np.linspace(0,1,n);return x*np.where(u<peak,(u/peak)**2,((1-u)/(1-peak))**2)
def seq(ns,gap,fn,d):
    x=np.zeros(int((gap*(len(ns)-1)+d)*S)+9)
    for i,f in enumerate(ns):
        y=fn(f,d);s=int(i*gap*S);x[s:s+len(y)]+=y*(1-.06*i)
    return x
C,Dd,E,G,A,C2,D2,E2,G2=523.25,587.33,659.26,783.99,880,1046.5,1174.7,1318.5,1568
out('air',air(.5,900,4200,.45),.5);out('air_up',air(.6,1500,6500,.7),.4)
for n,f in(('tap1',G),('tap2',A),('tap3',C2),('tap4',E2)):out(n,mar(f),.6)
out('down',seq([G2,E2,C2,A,G],.13,mar,.45),.5)
out('up',seq([C,E,G,C2],.09,mar,.45),.5)
out('bell',seq([C2,G2],.11,bell,1.1),.5);out('bell2',seq([A,E2],.11,bell,1.1),.5);out('bell3',seq([G,C2,E2],.1,bell,1.2),.5)
t=T(.05);out('tick',np.sin(2*np.pi*2100*t)*np.exp(-t*110),.4)
