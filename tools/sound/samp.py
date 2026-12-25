# 실제 악기 녹음(CC0)을 음높이·세기별로 골라 연주하는 작은 샘플러
import numpy as np, soundfile as sf, os, re, json, glob
from scipy.signal import resample_poly, butter, sosfilt, fftconvolve
SR=44100
S=os.environ.get('SOUND_SRC','sound-src') # 원본 녹음을 받아 둔 폴더(fetch.sh)
V=f'{S}/VSCO-2-CE/'; C=f'{S}/VCSL/'
CI=C+'Idiophones/Struck Idiophones/'; CM=C+'Membranophones/Struck Membranophones/'
PITCHED={ # 이름: (폴더, 이름 거르개, 재는 음높이의 옥타브 후보 범위)
 'vspic':(V+'Strings/Violin Section/Spic','',),'aspic':(V+'Strings/Viola Section/spic',''),'cspic':(V+'Strings/Cello Section/spic',''),
 'vpizz':(V+'Strings/Violin Section/Pizz',''),'apizz':(V+'Strings/Viola Section/pizz',''),'cpizz':(V+'Strings/Cello Section/pizzT',''),'bpizz':(V+'Strings/Solo Contrabass/Pizz',''),
 'vsus':(V+'Strings/Violin Section/susVib',''),'asus':(V+'Strings/Viola Section/susvib',''),'csus':(V+'Strings/Cello Section/susvib',''),
 'harp':(V+'Strings/Harp',''),'horn':(V+'Brass/F Horn/sus',''),'hornst':(V+'Brass/F Horn/stac',''),'tpst':(V+'Brass/Trumpet/stac',''),'tpsus':(V+'Brass/Trumpet/susvib',''),
 'tbst':(V+'Brass/Tenor Trombone/stac',''),'tbsus':(V+'Brass/Tenor Trombone/sus',''),'tuba':(V+'Brass/Tuba/stac',''),'flute':(V+'Woodwinds/Flute/susvib',''),'flst':(V+'Woodwinds/Flute/stac',''),
 'clst':(V+'Woodwinds/Clarinet/stac',''),'bsnst':(V+'Woodwinds/Bassoon/stac',''),
 'tranh':(C+'Chordophones/Zithers/Dan Tranh/Normal',''),'tranhv':(C+'Chordophones/Zithers/Dan Tranh/Vibrato',''),'strum':(C+'Chordophones/Composite Chordophones/Strumstick/Finger',''),
 'marimba':(CI+'Marimba',''),'glock':(CI+'Glockenspiel',''),'xylo':(CI+'Xylophone/Medium Mallets',''),'vibes':(CI+'Vibraphone/Soft Mallets',''),'chime':(CI+'Hand Chimes',''),
 'recs':(C+'Aerophones/Edge-blown Aerophones/Baroque Soprano Recorder/Sustain',''),'tbell':(CI+'Tubular Bells 1',''),
}
NN={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
def midi(n):
    m=re.fullmatch(r'([A-G])([#b]?)(-?\d)',n); return NN[m[1]]+{'#':1,'b':-1,'':0}[m[2]]+12*(int(m[3])+1)
def load(p):
    x,sr=sf.read(p,dtype='float32',always_2d=True)
    if x.shape[1]==1: x=np.repeat(x,2,1)
    x=x[:,:2]
    if sr!=SR:
        from math import gcd; g=gcd(sr,SR); x=resample_poly(x,SR//g,sr//g,axis=0).astype('float32')
    m=np.abs(x).max(1); pk=m.max()+1e-9
    on=int(np.argmax(m>pk*0.06)); on=max(0,on-int(.002*SR)); return x[on:]
BAR={'marimba','glock','xylo','vibes','chime','timp','tbell'}
def f0(x,nom,bar=False):
    # 이름의 음(옥타브는 틀릴 수 있음) 둘레에서 실제 높이를 잰다. 돌려주는 값: (midi 실수, 확실한 정도)
    a=int(.05*SR); y=x[a:a+16384].mean(1)
    if len(y)<4096: y=x[:16384].mean(1)
    n=1<<17; w=np.abs(np.fft.rfft(y*np.hanning(len(y)),n)); w=np.sqrt(w); best=(-1,None)
    for o in (-1,0,1,2):
        for c in np.arange(-60,61,2):
            m=nom+12*o+c/100; f=440*2**((m-69)/12)
            if f>9000 or f<25: continue
            k=(np.arange(1,9)*f*n/SR); k=k[k<len(w)-2]; hw=np.array([w[int(round(i))] for i in k])
            g=1/np.arange(1,len(k)+1)**.5
            odd=(np.arange(.5,8,1)*f*n/SR); odd=odd[odd<len(w)-2]; ow=np.array([w[int(round(i))] for i in odd])
            l=min(len(ow),len(hw)); s=(hw[0]**2*(1 if o in(0,1) else .3) if bar else (hw*g).sum()-(ow[:l]*g[:l]).sum())
            if s>best[0]: best=(s,m)
    return best[1]
_c={}
def inst(name):
    if name in _c: return _c[name]
    d,flt=(PITCHED[name]+('',))[:2]; cf=f'{S}/idx_{name}.json'
    if not os.path.exists(cf):
        L=[]
        for p in sorted(glob.glob(glob.escape(d)+'/*.wav')):
            b=os.path.basename(p)[:-4]; m=re.search(r'(?:^|_|-| )([A-G][#b]?-?\d)(?=_|$|-| )',b)
            if not m: continue
            nom=midi(m[1]); x=load(p); v=re.search(r'_v(?:l)?(\d)',b); r=np.sqrt((x[:int(.25*SR)]**2).mean())
            L.append(dict(p=p,nom=nom,m=f0(x,nom,name in BAR),rms=float(r),pk=float(np.abs(x).max()),v=int(v[1]) if v else {'pp':1,'p':1,'soft':1,'mp':2,'mf':2,'med':2,'medium':2,'f':3,'loud':3,'ff':4}.get(next((t for t in b.split('_') if t in('pp','p','soft','mp','mf','med','medium','f','loud','ff')),'mf')),len=len(x)/SR))
        # 악기마다 옥타브 표기는 한결같다: 다수결로 정하고 벗어난 재기는 버린다
        off=[round((e['m']-e['nom'])/12) for e in L]; o=max(set(off),key=off.count)
        for e,k in zip(L,off):
            c=e['m']-e['nom']-12*k; e['midi']=e['nom']+12*o+(c if k==o else 0)
        json.dump(dict(o=o,agree=off.count(o)/len(off),L=L),open(cf,'w'))
    I=json.load(open(cf)); I['L']=[e for e in I['L'] if abs(e['m']-e['nom']-12*round((e['m']-e['nom'])/12))<.4]; _c[name]=I; return I
_w={}
def wave(p):
    if p not in _w: _w[p]=load(p)
    return _w[p]
def shift(x,semi):
    if abs(semi)<.01: return x
    r=2**(semi/12); n=int(len(x)/r)-1; i=np.arange(n)*r; k=i.astype(int); f=(i-k)[:,None].astype('float32')
    return x[k]*(1-f)+x[np.minimum(k+1,len(x)-1)]*f
class Rng:
    def __init__(s,seed): s.r=np.random.default_rng(seed)
def note(name,m,dur,vel=.7,rel=.12,rr=0,atk=0):
    L=inst(name)['L']; best=min(abs(e['midi']-m) for e in L); near=[e for e in L if abs(e['midi']-m)<best+.6]
    vs=sorted({e['v'] for e in near}); v=vs[min(len(vs)-1,int(vel*len(vs)))]
    c=[e for e in near if e['v']==v]; e=c[rr%len(c)]
    x=shift(wave(e['p'])[:int((dur+rel+.05)*SR*2.2)],m-e['midi']); n=min(len(x),int((dur+rel)*SR)); x=x[:n].copy()
    r=int(rel*SR); r=min(r,n); x[-r:]*=(np.cos(np.linspace(0,np.pi,r))*.5+.5)[:,None].astype('float32')
    if atk: a=min(n,int(atk*SR)); x[:a]*=np.linspace(0,1,a)[:,None].astype('float32')
    return x*(.1/(e['rms']+1e-6))*(vel**1.4)
