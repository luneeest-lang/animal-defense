# 배경음 곡(직접 지은 가락). b_*: 게임에 넣은 '웅장한 옛이야기', a_*: 함께 보여 준 '밝고 통통'(a_battle만 오늘의 도전에 씀)
from mix import *
CH={'D':[50,57,62,66,69],'A/C#':[49,57,61,64,69],'Bm':[47,59,62,66,71],'G':[43,59,62,67,71],'D/F#':[54,57,62,66,69],'Em':[52,59,64,67,71],'A':[45,57,61,64,69],
 'Dm':[50,57,62,65,69],'Bb':[46,58,62,65,70],'C':[48,60,64,67,72],'Gm':[43,58,62,67,70],'Am':[45,57,60,64,69],'Eb':[51,58,63,67,70],'F#':[42,58,61,66,70],'Asus':[45,57,62,64,69]}
T1="F#5:.75> A5:.75 F#5:.5 E5:.5 D5:.5 E5:.5 F#5:.5 E5:.75> C#5:.75 A4:.5 A4:1 r:.5 C#5:.5 D5:.75> F#5:.75 D5:.5 C#5:.5 B4:.5 C#5:.5 D5:.5 B4:1.5> D5:.5 D5:1 r:1 B4:.75> D5:.75 G5:.5 F#5:.5 E5:.5 D5:.5 E5:.5 F#5:.75> D5:.75 A4:.5 A4:1 r:.5 D5:.5 E5:.75> E5:.75 F#5:.5 G5:.5 F#5:.5 E5:.5 D5:.5 E5:1.5> C#5:.5 E5:1 A5:1"
T1E=T1.rsplit(' E5:1.5>',1)[0]+" C#5:.75> E5:.75 A5:.5 D5:1 r:1"
T2="F#5:2 D5:1 E5:1 D5:3 B4:1 A4:1 D5:1 F#5:1 A5:1 G5:1 F#5:1 E5:2 F#5:1.5 B5:.5 A5:1 F#5:1 G5:1.5 F#5:.5 D5:2 E5:1 F#5:1 G5:1 B5:1 A5:3 r:1"
C1=['D','A/C#','Bm','G','G','D/F#','Em','A']; C2=['Bm','G','D','A','Bm','G','Em','A']
T1=T1.replace(':.75>','>:.75').replace(':1.5>','>:1.5'); T1E=T1E.replace(':.75>','>:.75').replace(':1.5>','>:1.5')
def arp(s,tr,ins,b,c,pat,vel,tp=12,step=.5,dur=.45):
    v=CH[c][1:]; v=v+[x+12 for x in v]
    for i,p in enumerate(pat):
        if p is not None: s.n_(tr,ins,b+i*step,v[p]+tp,dur,vel*(1.15 if i%4==0 else .92))
def vary(bar): return bar%4==3
def a_battle():
    s=Song(122,96,11)
    for k in range(24):
        b=k*4; c=(C1+C2+C1)[k]; r=CH[c][0]; sec=k//8; full=sec!=0 or k>=4
        s.kick('kick',b,.85); s.kick('kick',b+2.5,.7)
        if full: s.kick('kick',b+1.5 if k%2 else b+3.5,.45)
        for q in (1,3): s.h_('clap','clap',b+q,.8); s.h_('snare','snare',b+q,.55 if full else .35,2,.25)
        if vary(k) and k>3: [s.h_('snare','snare',b+3+q,.3+.35*q,2,.2) for q in (.5,.75)]
        for i in range(16): s.h_('shk','shk',b+i*.25,(.75,.35,.55,.4)[i%4])
        for i in range(4): s.h_('hat','hato' if i%2 and full else 'hat',b+i+.5,.5,0,.16)
        for i,q in enumerate((0,.75,1.5,2.5,3.5)):
            m=r if i!=3 else r+7 if r<48 else r-5
            s.n_('bass','bpizz',b+q,m,.6,.8); s.n_('bass2','cpizz',b+q,m+12,.4,.7); s.sub('sub',b+q,m if m<48 else m-12,.42 if i else .6)
        for q in (.5,1.5,2,3.5): # 줄 튕기는 리듬 반주(우쿨렐레 느낌)
            for j,m in enumerate(CH[c][2:5]): s.n_('strum','strum',b+q+j*.02,m,.35,.55)
        for q in (1,3): # 뜯는 현 화음
            for m in CH[c][1:4]: s.n_('pizz','apizz',b+q,m,.4,.5)
        arp(s,'mar','marimba',b,c,[0,2,1,3,2,4,3,2] if sec!=1 else [0,3,2,4,3,5,4,3],.5,0)
        if sec==1:
            for m in CH[c][1:4]: s.n_('str','asus',b,m,4,.55,.35,.12)
            s.n_('str','csus',b,CH[c][0]+(12 if r<48 else 0),4,.5,.35,.1)
        if sec==2:
            for i in range(8): s.n_('spic','vspic',b+i*.5,CH[c][2+(i%3)]+0,.3,.55); s.n_('spic','aspic',b+i*.5,CH[c][1+(i%2)],.3,.5)
        if k%8==0: s.h_('cym','crash',b,.6)
        if k%8==7: s.h_('cym','swell',b+0,.5); s.h_('mark','mark',b+1,.5)
    for (tr,ins,tp,v,leg,rel) in (('lead','vpizz',0,.8,.9,.2),('leadg','glock',12,.45,.9,.4),('leadx','marimba',0,.8,.9,.2),('leadf','flst',0,.6,.8,.1)): s.mel(tr,ins,0,T1,v,tp,leg,rel)
    s.mel('horn','horn',32,T2,.8,-12,1.02,.12,.02); s.mel('vio','vsus',32,T2,.65,0,1.03,.18,.05)
    for k in range(8): # 답하는 짧은 가락
        for i,q in enumerate((2.5,3,3.5)): s.n_('leadg','glock',32+k*4+q,CH[C2[k]][2+i]+24,.4,.35)
    for (tr,ins,tp,v,leg,rel) in (('lead','vpizz',0,.8,.9,.2),('leadg','glock',12,.42,.9,.4),('leadf','flst',12,.55,.8,.1),('tp','tpst',0,.62,.85,.1),('vio','vspic',0,.6,.8,.1)): s.mel(tr,ins,64,T1E,v,tp,leg,rel)
    M=dict(kick=(1,0,-30),clap=(-9,.12,-14),snare=(-11,-.05,-14),shk=(-21,.35,-22),hat=(-23,-.35,-22),bass=(-5,0,-24),bass2=(-10,.05,-20),sub=(-5,0,-60),strum=(-15,-.4,-16),pizz=(-14,.35,-13),mar=(-15,-.25,-14),str=(-15,.15,-9),
      spic=(-15,.3,-11),cym=(-19,.2,-12),mark=(-22,.4,-10),lead=(-7,.1,-12),leadg=(-15,.2,-9),leadx=(-9,-.12,-13),leadf=(-13,-.15,-10),horn=(-9,-.15,-9),vio=(-13,.25,-9),tp=(-12,-.1,-10))
    return s,M,dict(rev=1.4,duckby='kick',duckof=('sub','bass','str','pizz','mar','strum'))
def a_lobby():
    s=Song(94,64,12)
    pr=['D','Bm','G','A','D/F#','G','Em','A']
    mel="A5:1 F#5:.5 E5:.5 D5:1 E5:1 F#5:1.5 D5:.5 B4:2 B4:.5 D5:.5 G5:1 F#5:.5 E5:.5 D5:1 E5:3 r:1 A5:1 F#5:.5 E5:.5 F#5:1 D5:1 B4:.5 D5:.5 G5:1 B5:1 A5:1 G5:1 F#5:.5 E5:.5 G5:1 F#5:.5 E5:.5 E5:1.5 C#5:.5 A4:1 r:1"
    m2="F#5:1.5 A5:.5 D6:1 A5:1 B5:1 A5:.5 F#5:.5 F#5:2 G5:1.5 F#5:.5 G5:1 B5:1 A5:3 r:1 F#5:1.5 A5:.5 D6:1 C#6:.5 A5:.5 B5:1.5 A5:.5 G5:1 D5:1 E5:.5 F#5:.5 G5:1 F#5:.5 E5:.5 C#5:1 D5:3 r:1"
    for k in range(16):
        b=k*4; c=pr[k%8]; r=CH[c][0]; sec=k//8
        arp(s,'harp','harp',b,c,[0,1,2,3,4,3,2,1],.6,0,.5,.9)
        for q,o in ((0,0),(1.5,0),(2,7 if r<48 else -5),(3.5,0)): s.n_('bass','bpizz',b+q,r+o,.8,.7); s.sub('sub',b+q,(r+o)-(12 if r+o>=48 else 0),.5,.4)
        for q in (1,3): 
            for j,m in enumerate(CH[c][1:4]): s.n_('strum','strum',b+q+j*.025,m,.6,.45)
        for m in CH[c][1:4]: s.n_('str','asus',b,m,4,.4 if sec==0 else .55,.5,.25)
        s.h_('cajon','cajon',b,.6); s.h_('cajon','cajon',b+2.5,.45)
        for q in (1,3): s.h_('cajs','cajs',b+q,.55); 
        if sec: [s.h_('clap','clap',b+q,.5) for q in (1,3)]
        for i in range(8): s.h_('shk','shk',b+i*.5,(.6,.35)[i%2])
        if k%8==7: s.h_('mark','mark',b+2,.45)
        if k%4==0: s.h_('tri','tri',b,.35)
        if sec==1: arp(s,'mar','marimba',b,c,[None,2,None,3,None,4,None,2],.55,0)
    s.mel('fl','flute',0,mel,.7,0,1.02,.15,.03); s.mel('mb','marimba',0,mel,.6,0,1,.2)
    s.mel('fl','flute',32,m2,.7,0,1.02,.15,.03); s.mel('gl','glock',32,m2,.4,12,1,.5); s.mel('vp','vpizz',32,m2,.6,0,1,.2); s.mel('hn','horn',32,"F#4:4 F#4:2 D4:2 G4:4 E4:4 F#4:4 G4:2 B4:2 G4:4 A4:2 F#4:2",.45,0,1,.3,.06)
    M=dict(harp=(-10,-.3,-10),bass=(-6,0,-22),sub=(-9,0,-60),strum=(-14,.35,-14),str=(-14,.1,-7),cajon=(-6,0,-16),cajs=(-13,.05,-14),clap=(-15,.1,-12),shk=(-23,.4,-20),mark=(-20,.4,-8),tri=(-26,-.4,-8),mar=(-15,-.35,-12),fl=(-7,.05,-9),mb=(-13,-.12,-12),gl=(-17,.2,-8),vp=(-13,.15,-11),hn=(-15,-.2,-7))
    return s,M,dict(rev=1.9,lufs=-17.5)
def a_boss():
    s=Song(142,64,13)
    pr=['Bm','Bm','G','F#','Bm','Em','G','F#']
    mel="B4:.75> D5:.75 F#5:.5 F#5:.5 E5:.5 D5:.5 C#5:.5 B4:.75> D5:.75 B4:.5 F#4:1.5 A4:.5 G4:.75> B4:.75 D5:.5 D5:.5 C#5:.5 B4:.5 G4:.5 A#4:1.5> C#5:.5 F#5:2 B4:.75> D5:.75 F#5:.5 B5:1 A5:.5 F#5:.5 G5:.75> E5:.75 B4:.5 B4:1 E5:1 D5:.75> B4:.75 G4:.5 G5:.5 F#5:.5 E5:.5 D5:.5 C#5:1.5> A#4:.5 F#4:1 F#5:1".replace(':.75>','>:.75').replace(':1.5>','>:1.5')
    m2="F#5:3 D5:1 B4:3 F#5:1 G5:2 F#5:1 D5:1 C#5:2 A#4:2 B5:3 F#5:1 G5:2 E5:2 D5:1 E5:1 F#5:1 G5:1 F#5:3 r:1"
    for k in range(16):
        b=k*4; c=pr[k%8]; r=CH[c][0]; sec=k//8; lo=r if r<48 else r-12
        for q in (0,1.5,2.5) : s.kick('kick',b+q,.85 if q==0 else .65)
        for q in (1,3): s.h_('snare','snare',b+q,.75,0,.3); s.h_('clap','clap',b+q,.7)
        for i in range(16): s.h_('shk','shk',b+i*.25,(.75,.35,.55,.4)[i%4])
        for i,m in enumerate([0,0,7,0,0,8 if c!='F#' else 7,7,3 if c in('Bm','Em') else 4]): 
            s.n_('ost','cspic',b+i*.5,lo+12+m,.35,.8 if i%4==0 else .6); s.n_('ost2','aspic',b+i*.5,lo+24+m,.35,.75 if i%4==0 else .55); s.n_('ost2','vspic',b+i*.5+.25,lo+24+m,.25,.4)
        for i,q in enumerate((0,.75,1.5,2.5,3)): s.sub('sub',b+q,lo if lo>=35 else lo+12,.5); s.n_('bass','bpizz',b+q,lo,.5,.8)
        for q in ((0,1.5) if k%2==0 else (0,1.5,3)):
            for m in (lo+12,lo+19): s.n_('brass','tbst',b+q,m,.45,.8)
            s.n_('brass','tuba',b+q,lo if lo>=33 else lo+12,.45,.75)
        for q,n in ((.5,'tomh'),(1.75,'tomh'),(2.75,'toml'),(3.5,'toml')): s.h_('tom',n,b+q,.6)
        if k%4==3: [s.h_('snare','snare',b+3+q,.45+.3*q,0,.2) for q in(.25,.5,.75)]
        if k%8 in(0,4): s.h_('cym','crash',b,.65); s.h_('timp','timp',b,.8,5.4,1.2)
        if sec: arp(s,'mar','marimba',b,c,[0,1,2,3,4,3,2,1]*2,.6,0,.25,.3)
        for m in CH[c][2:4]: s.n_('str','vsus' if sec else 'asus',b,m,4,.5,.2,.06)
    s.mel('tp','tpst',0,mel,.8,0,.9,.1); s.mel('hn','hornst',0,mel,.8,-12,.95,.1); s.mel('vp','vpizz',0,mel,.7,0,.9,.15)
    s.mel('hn','horn',32,m2,.85,-12,1.02,.12,.02); s.mel('vs','vsus',32,m2,.75,0,1.02,.15,.03); s.mel('tps','tpsus',32,m2,.6,0,1.0,.12,.02)
    M=dict(kick=(1,0,-28),snare=(-9,0,-13),clap=(-13,.1,-13),shk=(-22,.35,-22),ost=(-8,-.25,-15),ost2=(-11,.3,-13),sub=(-5,0,-60),bass=(-7,0,-24),brass=(-9,-.1,-11),tom=(-9,.2,-13),cym=(-17,.1,-11),timp=(-7,0,-14),mar=(-15,-.3,-13),str=(-16,.1,-8),tp=(-9,.12,-10),hn=(-8,-.2,-10),vp=(-12,.05,-13),vs=(-10,.25,-9),tps=(-13,0,-9))
    return s,M,dict(rev=1.3,duckby='kick',duckof=('sub','bass','ost','str'))
def m3(t): return ' '.join(f"{p}:{float(d)/3}" for p,d in (x.split(':') for x in t.split()))
B1="D5>:3 F5:2 G5:1 A5>:4 G5:1 F5:1 G5>:2 F5:1 D5:3 C5:2 D5:4 F5>:3 G5:2 A5:1 C6>:3 A5:2 G5:1 G5>:5 F5:1 G5:3 C5:3 D6>:3 C6:2 A5:1 C6:2 A5:1 G5:3 A5>:2 G5:1 F5:3 G5:3 D5:3 F5>:3 G5:2 F5:1 D5:3 C5:3 D5>:9 r:3"
B2="F5:6 D5:3 F5:3 G5:9 C5:3 A5:6 D6:6 C6:3 A5:3 G5:6 F5:6 A5:3 C6:3 D6:6 C6:6 A5:9 G5:3 A5:9 r:3"
D1=['Dm','Dm','Bb','C','Dm','Gm','Bb','Dm']; D2=['Bb','C','Dm','Dm','Bb','C','Asus','A']
def jajin(s,b,v,fill): # 자진모리 꼴 장단: 덩 . . 덩 . . 덩 . 따 쿵 따 .
    for e in (0,3,6,9): s.h_('low','giantm' if e==0 else 'giant',b+e/3,v*(1 if e in(0,6) else .8))
    for e in (0,3,6,8,10): s.h_('high','framem',b+e/3,v*(.75 if e in(8,10) else .6))
    if fill: [s.h_('high','frames',b+e/3,v*(.5+.04*e)) for e in (7,9,11)]
def b_battle():
    s=Song(112,96,21)
    for k in range(24):
        b=k*4; c=(D1+D2+D1)[k]; r=CH[c][0]; sec=k//8; lo=r if r<48 else r-12
        jajin(s,b,.85 if sec or k>3 else .65,k%4==3)
        s.kick('kick',b,.8); s.kick('kick',b+2,.6)
        for q in (1,3): s.h_('clap','clap',b+q,.6 if sec else .4); s.h_('snare','snare',b+q,.4,-2,.3)
        for i in range(12): s.h_('shk','shk',b+i/3,(.7,.3,.45)[i%3])
        v=CH[c][1:]
        for i in range(12): s.n_('ost','aspic',b+i/3,v[(0,1,2)[i%3]] ,.25,.75 if i%3==0 else .5); s.n_('ostc','cspic',b+i/3,lo+12+(0 if i%6<4 else 7),.25,.75 if i%3==0 else .45)
        for q,d in ((0,1.),(5/3,.3),(2,.9),(3,.6)): s.sub('sub',b+q,lo if lo>=35 else lo+12,d*.8); s.n_('bass','bpizz',b+q,lo,.7,.8)
        for m in v[:3]: s.n_('str','asus',b,m,4,.5,.4,.12)
        if sec==2:
            for m in (lo+12,lo+19): s.n_('br','tbsus',b,m,1.7,.6,.2); s.n_('br','tbsus',b+2,m,1.7,.6,.2)
        if k%8==0: s.h_('gong','gong',b,.7); s.h_('cym','crash',b,.5)
        if k%8==7: s.h_('cym','swell',b,.5)
        if sec!=1: # 가야금 꼴 잔가락
            for i,p in ((7,3),(8,2),(10,1),(11,2)): s.n_('zith2','tranh',b+i/3,v[p],.6,.45)
        else:
            for i in range(12): s.n_('zith2','tranh',b+i/3,(v+[x+12 for x in v])[(0,2,3,4,3,2)[i%6]],.5,.55 if i%3==0 else .4)
    t=m3(B1); s.mel('zith','tranh',0,t,.85,-0,1.3,.4); s.mel('rec','recs',0,t,.5,12,1,.08,.02); s.mel('pz','vpizz',0,t,.6,0,1,.2)
    t=m3(B2); s.mel('hn','horn',32,t,.85,-12,1.02,.15,.02); s.mel('vs','vsus',32,t,.7,0,1.02,.2,.04)
    t=m3(B1); s.mel('hn','horn',64,t,.85,-12,1.02,.12,.01); s.mel('vs','vsus',64,t,.75,0,1.02,.15,.03); s.mel('zith','tranh',64,t,.8,0,1.3,.4); s.mel('tp','tpst',64,t,.6,0,1,.12)
    M=dict(low=(-3,-.05,-13),high=(-11,.25,-13),kick=(-1,0,-26),clap=(-14,.1,-12),snare=(-15,0,-12),shk=(-23,.35,-20),ost=(-14,.3,-12),ostc=(-11,-.25,-14),sub=(-6,0,-60),bass=(-8,0,-22),str=(-15,.05,-7),br=(-15,-.1,-9),gong=(-17,0,-10),cym=(-20,.1,-10),
      zith=(-7,-.08,-11),zith2=(-14,-.4,-10),rec=(-15,.2,-8),pz=(-13,.1,-11),hn=(-9,-.2,-8),vs=(-11,.22,-8),tp=(-14,.1,-9))
    return s,M,dict(rev=1.9,duckby='kick',duckof=('sub','bass','str','ostc'))
def b_lobby():
    s=Song(76,64,22)
    pr=['Dm','Bb','C','Am','Dm','Gm','Bb','C']
    mel=m3("A5:4 G5:1 F5:1 G5:3 D5:3 F5:4 G5:2 A5:6 G5:4 F5:1 G5:1 C6:3 A5:3 A5:9 r:3 D6:4 C6:1 A5:1 C6:3 A5:3 G5:4 A5:1 G5:1 F5:3 D5:3 F5:3 G5:3 A5:3 F5:3 G5:9 r:3")
    m2=m3("D5:6 F5:3 G5:3 A5:6 F5:6 G5:6 C6:3 A5:3 G5:3 A5:9 D6:6 C6:3 A5:3 G5:6 A5:3 G5:3 F5:3 D5:3 F5:3 G5:3 D5:9 r:3")
    for k in range(16):
        b=k*4; c=pr[k%8]; r=CH[c][0]; sec=k//8; v=CH[c][1:]; vv=v+[x+12 for x in v]
        for i,p in enumerate((0,1,2,3,4,3,2,3,4,5,4,2)): s.n_('harp','harp',b+i/3,vv[p],.9,.6 if i%3==0 else .42)
        for m in v[:3]: s.n_('str','asus',b,m,4,.45,.5,.3)
        s.n_('str','csus',b,r if r>=45 else r+12,4,.45,.5,.25)
        s.n_('bass','bpizz',b,r,1.4,.7); s.n_('bass','bpizz',b+2,r+(7 if r<48 else -5),1.2,.6); s.sub('sub',b,r if r<48 else r-12,1.6,.4); s.sub('sub',b+2,r if r<48 else r-12,1.2,.3)
        s.h_('low','gianth',b,.6); s.h_('low','gianth',b+2,.45); s.h_('high','framem',b+8/3,.4); s.h_('high','framem',b+10/3,.4)
        for i in range(12): s.h_('shk','shk',b+i/3,(.5,.2,.3)[i%3])
        if k%8==0: s.h_('gong','gong',b,.35)
        if k%8==7: s.h_('mark','mark',b+2,.4)
        if sec: [s.n_('gl','glock',b+q,vv[p]+12,.8,.35) for q,p in ((8/3,3),(3,4),(10/3,2))]
    s.mel('zith','tranhv',0,mel,.8,0,1.4,.5); s.mel('rec','recs',32,m2,.6,12,1.02,.12,.03); s.mel('fl','flute',32,m2,.7,0,1.02,.15,.03); s.mel('zith','tranh',32,m2,.65,-12,1.4,.5); s.mel('vs','vsus',32,m2,.45,0,1.02,.3,.08)
    M=dict(harp=(-13,-.35,-9),str=(-14,.1,-6),bass=(-7,0,-20),sub=(-9,0,-60),low=(-8,0,-11),high=(-16,.3,-10),shk=(-27,.35,-18),gong=(-22,0,-8),mark=(-21,.4,-8),gl=(-22,.3,-7),zith=(-6,-.05,-9),rec=(-16,.15,-7),fl=(-10,-.1,-7),vs=(-14,.2,-6))
    return s,M,dict(rev=2.6,lufs=-17.5)
def b_boss():
    s=Song(132,64,23)
    pr=['Dm','Dm','Eb','Dm','Bb','C','Eb','A']
    mel=m3("D5>:3 D5:2 F5:1 A5>:3 G5:2 F5:1 G5>:2 F5:1 D5:3 A4:3 D5:3 G5>:3 G5:2 A#5:1 G5:3 D#5:3 F5>:2 D#5:1 D5:6 A4:3 F5>:3 F5:2 G5:1 A#5>:3 A5:2 F5:1 G5>:3 C6:3 A#5:3 G5:3 G5>:3 A#5:2 G5:1 D#5:3 G5:3 A5>:6 C#5:3 E5:3")
    m2=m3("D5:9 F5:3 A5:9 F5:3 G5:6 D#5:6 D5:9 A4:3 D5:6 F5:3 A#5:3 C6:6 A#5:3 G5:3 G5:6 A#5:6 A5:9 r:3")
    for k in range(16):
        b=k*4; c=pr[k%8]; r=CH[c][0]; sec=k//8; lo=r if r<48 else r-12; v=CH[c][1:]
        jajin(s,b,.95,k%2==1); 
        for e in (0,3,5,6,9): s.h_('low2','toml' if e in(5,9) else 'tomh',b+e/3,.7)
        s.kick('kick',b,.9); s.kick('kick',b+2,.8); s.kick('kick',b+5/3,.55)
        for q in (1,3): s.h_('snare','snare',b+q,.65,-1,.3); s.h_('clap','clap',b+q,.6)
        for i in range(12): s.n_('ost','cspic',b+i/3,lo+12+((0,0,1,0,0,7) if c in('Dm','A') else (0,0,7,0,0,7))[i%6],.25,.85 if i%3==0 else .55); s.n_('ost2','vspic',b+i/3,v[(0,1,2)[i%3]]+(12 if sec else 0),.25,.7 if i%3==0 else .45)
        for q,d in ((0,1.4),(5/3,.3),(2,.9),(3,.8)): s.sub('sub',b+q,lo if lo>=35 else lo+12,d*.8)
        for q in (0,5/3,2) if k%2 else (0,2):
            for m in (lo+12,lo+19): s.n_('br','tbst',b+q,m,.5,.85)
            s.n_('br','tuba',b+q,lo if lo>=33 else lo+12,.5,.8)
        for m in v[:3]: s.n_('str','asus',b,m,4,.5,.25,.08)
        if k%4==0: s.h_('gong','gong',b,.8); s.h_('cym','crash',b,.6); s.h_('timp','timp',b,.85,-3.5 if False else 8.4,1.2)
        if sec: [s.n_('zith2','tranh',b+i/3,(v+[x+12 for x in v])[(0,2,3,4,3,2)[i%6]],.4,.6 if i%3==0 else .45) for i in range(12)]
    s.mel('hn','hornst',0,mel,.9,-12,1,.12); s.mel('tp','tpst',0,mel,.8,0,.95,.1); s.mel('zith','tranh',0,mel,.8,0,1.2,.3)
    s.mel('hn','horn',32,m2,.9,-12,1.02,.12,.02); s.mel('vs','vsus',32,m2,.8,0,1.02,.15,.03); s.mel('tb','tbsus',32,m2,.7,-24,1,.12,.02)
    M=dict(low=(-3,-.05,-13),low2=(-9,.2,-13),high=(-12,.25,-13),kick=(0,0,-26),snare=(-12,0,-12),clap=(-14,.1,-12),ost=(-8,-.25,-14),ost2=(-12,.3,-12),sub=(-5,0,-60),br=(-9,-.1,-10),str=(-16,.05,-7),gong=(-15,0,-10),cym=(-18,.1,-10),timp=(-8,0,-13),zith=(-11,-.08,-11),zith2=(-14,-.4,-11),hn=(-7,-.2,-9),tp=(-10,.12,-10),vs=(-10,.22,-8),tb=(-14,0,-9))
    return s,M,dict(rev=1.7,duckby='kick',duckof=('sub','ost','str'))
