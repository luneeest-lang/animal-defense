from samp import *
import subprocess
P=V+'Percussion/'; D=V+'VSCO 1 Percussion/drums/other/ethnic/giant/'
def G(d,rx): return [p for p in sorted(glob.glob(glob.escape(d)+'/*.wav')) if re.search(rx,os.path.basename(p))]
# 타악기: 약→강 순서의 녹음 묶음 [[약하게 여러 번],[세게 여러 번]…]
PERC={
 'bd':[G(P,f'BDrumNewhit_v{v}_') for v in (3,5,7)], 'snare':[G(P,f'Snare2-HitSN_v{v}_') for v in (3,5,7,9)], 'rim':[G(CM+'Tom 2',r'rimS_v2'),G(CM+'Tom 2',r'rimS_v4')],
 'clap':[G(CI+'Claps',r'^Clap_')], 'shk':[G(CI+'Shaker, Small',r'HighFaster_Up'),G(CI+'Shaker, Small',r'HighFaster_Down')], 'tamb':[G(P,'Tamb1-Hit_v1'),G(P,'Tamb1-Hit_v2')],
 'tomh':[G(CM+'Tom 1/Mallet','HitM_v4')], 'toml':[G(CM+'Tom 2/Mallet','HitM_v4')], 'conga':[G(P,f'Conga-HitN_v{v}') for v in(1,2,3)], 'quinto':[G(P,f'Quinto-HitN_v{v}') for v in(1,2,3)],
 'log':[G(P,f'LogDrumHi_MedM_v{v}') for v in(1,2,3)], 'logl':[G(P,f'LogDrumLo_MedM_v{v}') for v in(1,2,3)], 'wood':[G(CI+'Woodblock','')], 'tri':[G(P,'Triangle3-Hit_v2')], 'sleigh':[G(P,'Sleighbells_Hit')],
 'hat':[G(CI+'Hi-Hat Cymbal',f'HitC_v{v}') for v in(1,2,3,4)], 'hato':[G(CI+'Hi-Hat Cymbal','HitO_|HitLoose')], 'crash':[G(CI+'Clash Cymbals 1','_mf|_ff')], 'sus':[G(CI+'Suspended Cymbal 1','hit_mp'),G(CI+'Suspended Cymbal 1','hit_f')], 'swell':[G(CI+'Suspended Cymbal 1','cresc_2s')], 'gong':[G(CI+'Gong 1','gong_mf|gong_f')], 'giant':[G(D+'sticks','_mp|_mf'),G(D+'sticks','_f_|_fff')], 'giantm':[G(D+'mallet','_mf|_f')], 'gianth':[G(D+'hand','_mp'),G(D+'hand','_f')], 'grim':[G(D[:-1],'rimshot')],
 'frame':[G(CM+'Frame Drum','HDrumL_Hit_v2'),G(CM+'Frame Drum','HDrumL_Hit_v3')], 'frames':[G(CM+'Frame Drum','HDrumS_Hit_v2'),G(CM+'Frame Drum','HDrumS_Hit_v3')], 'framem':[G(CM+'Frame Drum','HDrumS_HitMuted_v2'),G(CM+'Frame Drum','HDrumS_HitMuted_v3')], 'darb1':[G(CM+'Darbuka','_1_hit_vl1'),G(CM+'Darbuka','_1_hit_vl2')], 'darb2':[G(CM+'Darbuka','_2_hit_vl1'),G(CM+'Darbuka','_2_hit_vl2')], 'timp':[G(CM+'Timpani 1/Hit',f'Timpani1_Hit_v{v}') for v in(2,3,4)],
 'belltree':[G(P,'BellTree')], 'mark':[G(CI+'Mark Trees/Legacy','_asc1')], 'cajon':[G(CI+'Cajon','hit1_mp'),G(CI+'Cajon','hit1_f_')], 'cajs':[G(CI+'Cajon','hit3_p_'),G(CI+'Cajon','hit3_mp'),G(CI+'Cajon','hit3_f')], 'anvil':[G(P,'Anvil')], 'roll':[G(P,'Snare2-rollSN_v3')],
}
_pc={}
def hit(name,vel=.7,rr=0,semi=0,cut=None):
    b=PERC[name]; g=b[min(len(b)-1,int(vel*len(b)))]; p=g[rr%len(g)]
    x=wave(p)
    if name in('bd','timp'): # 큰북은 천천히 부풀어 올라 박자보다 늦게 들린다 → 앞을 다듬는다
        i=max(0,int(np.argmax(np.abs(x[:4410]).max(1)>.6*np.abs(x[:4410]).max()))-int(.004*SR)); x=x[i:].copy(); x[:130]*=np.linspace(0,1,130)[:,None].astype('float32')
    if (p,'l') not in _pc: _pc[(p,'l')]=np.sqrt(np.convolve((x[:int(1.*SR)]**2).mean(1),np.ones(1323)/1323)[::200].max())
    y=shift(x,semi)
    if cut: n=min(len(y),int(cut*SR)); y=y[:n].copy(); r=n//2; y[-r:]*=(np.linspace(1,0,r)**2)[:,None].astype('float32')
    return y*(.1/(_pc[(p,'l')]+1e-6))*vel**1.4
def flt(x,kind,f,o=2): return sosfilt(butter(o,f,kind,fs=SR,output='sos'),x,axis=0).astype('float32')
def shelf(x,f,db,kind='high'):
    h=flt(x,'highpass' if kind=='high' else 'lowpass',f,1); return x+h*(10**(db/20)-1)
def peak(x,f,db,q=1.):
    b=flt(x,'bandpass',[f/2**(.5/q),f*2**(.5/q)],1); return x+b*(10**(db/20)-1)
def hall(sec=1.8,seed=3,lo=250,hi=6500,pre=.018,er=True):
    r=np.random.default_rng(seed); n=int(sec*SR); t=np.arange(n)/SR; out=np.zeros((n+int(pre*SR),2),'float32')
    nz=r.standard_normal((n,2)).astype('float32')
    a=flt(nz,'lowpass',1800)*np.exp(-6.9*t/sec)[:,None]; b=flt(nz,'highpass',1800)*np.exp(-6.9*t/(sec*.55))[:,None]   # 높은 소리가 먼저 사라진다
    w=(a+b)*(1-np.exp(-t/.03))[:,None]; out[int(pre*SR):]=w
    if er:
        for d,g in ((.011,.5),(.017,.4),(.023,.35),(.031,.3),(.043,.22)): out[int(d*SR),0]+=g*14; out[int((d+.003)*SR),1]+=g*13
    out=flt(flt(out,'highpass',lo),'lowpass',hi); return out/np.sqrt((out**2).sum(0)).mean()
def comp(x,thr=-18,ratio=3,att=.008,rel=.12,make=0,key=None):
    k=np.abs(x if key is None else key).max(1); h=64; n=len(k)//h+1; e=np.pad(k,(0,n*h-len(k))).reshape(n,h).max(1); g=np.zeros(n); s=0.
    a=np.exp(-h/SR/att); r=np.exp(-h/SR/rel)
    for i in range(n):
        db=20*np.log10(e[i]+1e-6); want=min(0,(thr-db)*(1-1/ratio)); s=want+(s-want)*(a if want<s else r); g[i]=s
    return x*(10**((np.interp(np.arange(len(x)),np.arange(n)*h,g)+make)/20))[:,None].astype('float32')
def limit(x,ceil=.89):
    look=int(.004*SR); m=np.abs(x).max(1); n=len(m); b=64; k=n//b+1; e=np.pad(m,(0,k*b-n)).reshape(k,b).max(1); w=look//b+2
    e=np.array([e[max(0,i-w):i+w+1].max() for i in range(k)]); g=np.minimum(1,ceil/(e+1e-9)); s=1.; o=np.zeros(k)
    for i in range(k): s=g[i] if g[i]<s else s+(g[i]-s)*.04; o[i]=s
    return np.clip(x*np.interp(np.arange(n),np.arange(k)*b+b/2,o)[:,None].astype('float32'),-ceil,ceil)
class Song:
    # 고리(loop) 곡: 끝을 넘어간 울림은 앞으로 접어 넣어 이음매 없이 돈다
    def __init__(s,bpm,beats,seed=1,swing=0):
        s.b=60/bpm; s.n=int(round(beats*s.b*SR)); s.beats=beats; s.T={}; s.r=np.random.default_rng(seed); s.rr={}; s.sw=swing
    def put(s,tr,beat,x,hum=.006):
        f=beat%1; beat=beat+(s.sw if abs(f-.5)<.01 else 0)
        if tr not in s.T: s.T[tr]=np.zeros((s.n+8*SR,2),'float32')
        i=int(max(0,(beat%s.beats)*s.b+s.r.normal(0,hum))*SR); x=x[:len(s.T[tr])-i]; s.T[tr][i:i+len(x)]+=x
    def cnt(s,k): s.rr[k]=s.rr.get(k,-1)+1; return s.rr[k]
    def n_(s,tr,ins,beat,m,dur,vel=.7,rel=.12,atk=0,hum=.006):
        s.put(tr,beat,note(ins,m,dur*s.b,float(np.clip(vel*s.r.normal(1,.06),.05,1)),rel,s.cnt((tr,m)),atk),hum)
    def h_(s,tr,name,beat,vel=.7,semi=0,cut=None): s.put(tr,beat,hit(name,float(np.clip(vel*s.r.normal(1,.05),.05,1)),s.cnt((tr,name)),semi,cut),.003)
    def mel(s,tr,ins,beat,txt,vel=.75,tp=0,leg=1.,rel=.12,atk=0):
        for tok in txt.split():
            p,d=tok.split(':'); d=float(d); 
            if p!='r':
                a='>' in p; s.n_(tr,ins,beat,midi(p.replace('>',''))+tp,d*leg,min(1,vel*(1.18 if a else 1)),rel,atk)
            beat+=d
        return beat
    def sub(s,tr,beat,m,dur,vel=.6): # 낮은 바탕음(부드러운 순음 한 겹: 요즘 곡의 묵직한 저음)
        n=int((dur*s.b+.05)*SR); t=np.arange(n)/SR; f=440*2**((m-69)/12); e=np.minimum(1,t/.008)*np.minimum(1,(n/SR-t)/.05); x=np.tanh(1.6*np.sin(2*np.pi*f*t))*e*vel*.1; s.put(tr,beat,np.repeat(x[:,None],2,1).astype('float32'),0)
    def kick(s,tr,beat,vel=.8): # 실제 큰북 녹음 + 짧은 낮은 울림
        s.h_(tr,'bd',beat,vel,3,.35); t=np.arange(int(.22*SR))/SR; x=np.sin(2*np.pi*(52*t+38*.03*(1-np.exp(-t/.03))))*np.exp(-t/.07)*vel*.28; s.put(tr,beat,np.repeat(x[:,None],2,1).astype('float32'),0)
    def mixdown(s,M,rev=1.8,lufs=-16.,master=None,duckby=None,duckof=()):
        # M: 트랙 → (dB, 좌우 -1~1, 울림 dB, [처리])
        d=np.zeros((s.n,2),'float32'); w=np.zeros((s.n+0,2),'float32'); fold=lambda x:(lambda y:(y.__setitem__(slice(0,len(x)-s.n),y[:len(x)-s.n]+x[s.n:]),y)[1])(x[:s.n].copy())
        key=fold(s.T[duckby]) if duckby else None; info={}
        for k,x in s.T.items():
            db,pan,rv,*fx=M[k]
            for f in (fx[0] if fx else []): x=f(x)
            y=fold(x); y=y*10**((db-24-active(y))/20); y=y*np.array([min(1,1-pan),min(1,1+pan)],'float32')
            if k in duckof: y=comp(y,-24,4,.004,.13,0,key*2)
            info[k]=active(y); d+=y; w+=y*10**(rv/20)
        ir=hall(rev); wet=fftconvolve(np.concatenate([w,w]),ir,axes=0)[s.n:2*s.n]; x=d+wet.astype('float32')
        x=flt(np.concatenate([x,x]),'highpass',32)
        x=shelf(x,7000,2.5); x=comp(x,-20,2.2,.02,.2); g=1.
        for _ in range(3):
            y=limit(np.tanh(x*g*1.0)) ; L=lufs_of(y[s.n:]); g*=10**((lufs-L)/20)
        y=limit(np.tanh(x*g)); return y[s.n:],info
def active(x):
    y=flt(shelf(x,1700,4),'highpass',60); b=2205; n=len(y)//b; p=np.sqrt((y[:n*b].reshape(n,b,2)**2).mean((1,2))); q=np.sort(p[p>p.max()*.05]); return 20*np.log10(q[int(len(q)*.9)]+1e-9)
def lufs_of(x):
    # K 가중 음량(간단판): 고역 선반 +4dB, 38Hz 아래 자르고 구간 평균
    y=flt(shelf(x,1700,4),'highpass',60); b=int(.4*SR); p=np.array([(y[i:i+b]**2).mean(0).sum() for i in range(0,max(1,len(y)-b),b//4)]); L=-.691+10*np.log10(p+1e-12); q=p[L>-70]; t=-.691+10*np.log10(q.mean())-10; q=p[L>t]; return -.691+10*np.log10(q.mean())
def save(path,x): sf.write(path,x,SR,subtype='PCM_16')
