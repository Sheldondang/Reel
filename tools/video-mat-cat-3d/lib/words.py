# Giờ từng từ, theo chỗ ngắt nghỉ thật trong giọng: python words.py <thư mục làm việc> <lines.json>
# Mỗi dấu câu giữa câu là một chỗ ngắt; tìm khoảng lặng ứng với nó trong vo/sN.wav rồi chia đều âm tiết trong từng cụm.
# In ra [[giây bắt đầu của từng từ tính từ đầu câu], ...]
import json,os,sys
for out in(sys.stdout,sys.stderr):out.reconfigure(encoding='utf-8',errors='replace') # Windows: đầu ra qua ống là cp1252, không in được chữ Việt
import numpy as np,soundfile as sf
WORK=sys.argv[1];lines=json.load(open(sys.argv[2],encoding='utf-8'));HOP=.005;out=[]
def gaps(y,sr):
    n=int(HOP*sr);k=len(y)//n;e=20*np.log10(np.sqrt((y[:k*n].reshape(k,n)**2).mean(1))+1e-6)
    e=np.convolve(e,np.ones(5)/5,'same');low=e<np.percentile(e,90)-26;g=[];i=0
    while i<k:
        if low[i]:
            j=i
            while j<k and low[j]:j+=1
            if (j-i)*HOP>=.05:g.append((i*HOP,j*HOP))
            i=j
        else:i+=1
    return g
for n,l in enumerate(lines,1):
    w=l['text'].split();dur=l['end']-l['start'];wt=[1+(1.1 if q[-1] in '.?!' else .55 if q[-1] in ',:;' else 0) for q in w];wt[-1]=1
    c=np.concatenate([[0],np.cumsum(wt)])*dur/sum(wt);even=[float(q) for q in c[:-1]]
    ends=[i for i,q in enumerate(w[:-1]) if q[-1] in '.?!,:;']
    try:
        y,sr=sf.read(os.path.join(WORK,'vo',f's{n}.wav'));y=y if y.ndim==1 else y.mean(1)
        g=[q for q in gaps(y,sr) if q[0]>.12 and q[1]<dur-.08];K=len(ends)
        if not K or len(g)<K:out.append(even);continue
        # chọn K khoảng lặng theo thứ tự: dài hơn và gần chỗ dự kiến hơn thì được chọn
        syl=np.arange(1,len(w)+1);cost=lambda k,q:abs((q[0]+q[1])/2-(c[ends[k]+1]-.12))-3.*min(.4,q[1]-q[0])
        INF=1e9;D=[[INF]*len(g) for _ in range(K)];B=[[-1]*len(g) for _ in range(K)]
        for k in range(K):
            best,at=(0,-1) if k==0 else (INF,-1)
            for j,q in enumerate(g):
                if k and D[k-1][j-1 if j else 0]<best and j:best,at=D[k-1][j-1],j-1
                if best<INF:D[k][j]=best+cost(k,q);B[k][j]=at
        j=int(np.argmin(D[-1]));pick=[]
        for k in range(K-1,-1,-1):pick.append(g[j]);j=B[k][j]
        pick=pick[::-1];t=[];a=0.;s=0
        for k,e in enumerate(ends+[len(w)-1]):
            b=pick[k][0] if k<K else dur;m=e-s+1;t+=[a+(b-a)*i/m for i in range(m)];s=e+1;a=pick[k][1] if k<K else 0
        rate=[(t[i+1]-t[i]) for i in range(len(t)-1)]
        out.append(even if min(rate)<.07 else [float(q) for q in t])
    except Exception as err:print(f'câu {n}: {err}',file=sys.stderr);out.append(even)
print(json.dumps([[round(q,3) for q in l] for l in out]))
