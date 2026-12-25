# 효과음 만들기: 공개 녹음(CC0)과 실제 악기를 겹친다. 이름마다 [시작 초, 소리, 서로의 크기 dB] 묶음이고 r()의 숫자는 가짓수(타격음 3, 연속 처치 8, 합성 3)
from mix import *
from samp import _w
import sys
F=S+'/fsd/'
def cl(n,a=0,d=.5,semi=0,fi=.002,fo=None,hp=0,lp=0,rev=False):
    p=F+n+'.wav'
    if n.startswith('k:'): p=f'{S}/kenney-interface-sounds/addons/kenney_interface_sounds/{n[2:]}.wav'
    if ('raw',p) not in _w:
        x,sr=sf.read(p,dtype='float32',always_2d=True); x=np.repeat(x[:,:1],2,1) if x.shape[1]==1 else x[:,:2]
        if sr!=SR: x=resample_poly(x,SR,sr,axis=0).astype('float32')
        _w[('raw',p)]=x
    x=_w[('raw',p)]; r=2**(semi/12); x=shift(x[int(a*SR):int((a+d*r)*SR)+4],semi).copy()
    if hp: x=flt(x,'highpass',hp)
    if lp: x=flt(x,'lowpass',lp)
    if rev: x=x[::-1].copy()
    return fade(x,fi,fo if fo is not None else min(.5*len(x)/SR,.25))
def fade(x,fi,fo):
    a=min(len(x),max(1,int(fi*SR))); b=min(len(x),max(1,int(fo*SR))); x=x.copy(); x[:a]*=np.linspace(0,1,a)[:,None].astype('float32'); x[-b:]*=(np.linspace(1,0,b)**1.6)[:,None].astype('float32'); return x
def h(n,d=.5,v=.8,semi=0,rr=0): return fade(hit(n,v,rr,semi)[:int(d*SR)],.0005,d*.6)
def nt(i,m,d=.4,v=.8,rel=.25): return note(i,m,d,v,rel)
def seq(i,ms,gap,d=.4,v=.7,rel=.3,up=0):
    n=int((gap*len(ms)+d+rel+.1)*SR); o=np.zeros((n,2),'float32')
    for k,m in enumerate(ms): x=nt(i,m,d,min(1,v+up*k),rel); a=int(k*gap*SR); o[a:a+len(x)]+=x[:n-a]
    return o
def chord(i,ms,d=.4,v=.8,rel=.25,st=0): return seq(i,ms,st,d,v,rel)
def loud(x):
    y=flt(shelf(x,1700,4),'highpass',60); k=np.ones(1764)/1764; p=np.convolve((y**2).mean(1),k,'same'); return 10*np.log10(p.max()+1e-12)
def mk(lufs,layers,rev=-16,sec=.7,tail=.4,drive=1.2):
    # lufs: 가장 큰 순간의 크기. layers: (시작 초, 소리, 서로의 크기 dB[, 좌우])
    n=int((max(t+len(x)/SR for t,x,*_ in layers)+tail)*SR); o=np.zeros((n,2),'float32')
    for t,x,db,*p in layers:
        pan=p[0] if p else 0; y=x*10**((db-loud(x))/20)*np.array([min(1,1-pan),min(1,1+pan)],'float32'); a=int(t*SR); o[a:a+len(y)]+=y
    if rev>-40: w=fftconvolve(o,hall(sec),axes=0)[:n].astype('float32'); o=o+w*10**(rev/20)
    o=o*10**((-14-loud(o))/20); o=np.tanh(o*drive)/drive; o=shelf(o,6000,2); o=o*10**((lufs-loud(o))/20); o=limit(o,.9)
    return fade(o,.0005,min(tail,.35))
D4,E4,A4,D5,E5,G5,A5,D6,E6,G6,A6,D7,E7,A7=62,64,69,74,76,79,81,86,88,91,93,98,100,105
R={}
def r(name,v=1):
    def d(f): R[name]=(f,v); return f
    return d
@r('tap')
def _(v): return mk(-23,[(0,cl('k:click_002',0,.12),0),(0,cl('popmouth',.02,.08,4),-5),(0,h('wood',.08,.5,5),-9)],-26,.3,.08)
@r('coin')
def _(v): return mk(-17,[(0,cl('coins2',.08,.35,1),0),(.0,nt('glock',A6,.05,.7,.15),-5),(.07,nt('glock',D7,.2,.8,.5),-3),(.02,cl('coin1',1.0,.25,5,hp=1500),-7)],-18,.6)
@r('upgrade')
def _(v): return mk(-15,[(0,h('anvil',.4,.5,7),-9),(0,h('conga',.2,.9),-3),(.0,seq('marimba',[D5,A5,D6],.06,.2,.8),-2),(.13,nt('glock',D7,.3,.7,.6),-6),(0,cl('sw2',.1,.35,3,hp=900),-10)],-15,.8)
@r('summon')
def _(v): return mk(-14,[(0,cl('popmouth',.02,.14,-5),0),(0,cl('sw1',.28,.45,7,.05),-7),(.02,cl('boomsoft',0,.25,5),-3),(.03,seq('harp',[D5,E5,A5,D6,E6,A6],.035,.3,.8,.5),-4),(.18,nt('glock',D7,.4,.8,.7),-7),(.2,cl('barchime',.2,.8,4,.05,.7),-15)],-13,1.)
def merge(v):
    ms=[[D5,A5,D6],[E5,A5,E6],[D5,A5,D6,A6]][v]; L=[(0,cl('balloon2',.27,.18,2-v*2),-4),(0,cl('boomsoft',0,.4,3-v*2),-2+v),(0,cl('sw3',.06,.2,5),-8),(.02,seq('marimba',ms,.055,.3,.8,.4),-1),(.02,seq('vpizz',ms,.055,.25,.8),-4),(.05+.055*len(ms),nt('glock',ms[-1]+12,.5,.85,.8),-5)]
    if v>=1: L+=[(.02,chord('tpst',[D5,A5] if v==1 else [D5,A5,D6],.25,.7),-8),(.1,cl('barchime',.2,1.0,3,.05,.9),-14)]
    if v>=2: L+=[(0,h('crash',1.2,.7),-9),(.02,chord('hornst',[D4,A4],.4,.9),-6),(0,h('timp',.9,.9,8.4),-4)]
    return mk(-13+v*.8,L,-13,1.1)
r('merge',3)(merge)
@r('awaken')
def _(v): return mk(-11.5,[(0,cl('barchime',.1,.55,2,.05,.1),-9),(.0,cl('sw1',.0,.5,0,.1,.08),-6),(.42,cl('cannon',.06,1.,-2),-1),(.42,h('timp',1.2,1,8.4),-3),(.42,h('crash',1.8,.8),-8),(.42,chord('horn',[D4,A4,D5],.8,.9,.5),-3),(.42,chord('tpst',[D5,A5,D6],.3,.9),-6),(.46,seq('harp',[D5,E5,A5,D6,E6,A6,D7],.04,.5,.8,.7),-6),(.7,nt('glock',D7,.6,.9,.9),-8)],-11,1.6)
@r('trait')
def _(v): return mk(-15,[(0,cl('barchime2',.3,1.1,2,.02,.9),-8),(0,chord('vibes',[D5,A5,E6],.9,.8,.6,.03),0),(0,cl('sw2',.1,.5,0),-9),(.02,seq('harp',[A5,D6,E6,A6],.05,.5,.7,.6),-4)],-11,1.4)
@r('mythic')
def _(v): return mk(-10.5,[(0,h('swell',.62,.9),-8),(0,cl('energy',1.5,.6,3,.3,.05),-8),(.55,cl('boom1',.05,1.6,-2,fo=1.2),-2),(.55,h('gong',2.4,.9,-3),-9),(.55,h('crash',2.2,.9),-7),(.55,chord('horn',[50,57,D4,A4],1.4,1,.7),-1),(.55,chord('tpsus',[D5,A5],1.3,.8,.6),-5),(.55,chord('vsus',[D5,A5,D6],1.4,.8,.7),-6),(.6,seq('harp',[D5,E5,A5,D6,E6,A6,D7],.05,.6,.8,.8),-7),(.9,cl('barchime',.2,1.6,3,.1,1.4),-14),(.9,nt('glock',D7,.8,.9,1.),-10)],-10,2.0)
@r('feed')
def _(v): return mk(-15,[(0,cl('crunch',.02,.13,3),0),(.13,cl('crunch',.2,.14,5),-2),(.27,seq('marimba',[A5,D6],.07,.25,.8),-2),(.34,nt('glock',D7,.3,.7,.5),-7)],-16,.8)
@r('starUp')
def _(v): return mk(-13.5,[(0,seq('glock',[D6,E6,A6,D7],.07,.4,.75,.7,.05),0),(0,seq('harp',[D5,E5,A5,D6],.07,.5,.8,.6),-2),(.21,cl('barchime',.2,1.0,4,.05,.9),-13),(.21,chord('tpst',[A5,D6],.3,.7),-8),(0,cl('sw2',.1,.4,2),-10)],-12,1.2)
@r('sell')
def _(v): return mk(-16,[(0,cl('coins',.28,.45),0),(.05,cl('coin1',1.0,.5,2),-3),(0,cl('k:switch_003',0,.15),-6)],-18,.6)
H=dict(squirrel=lambda k:[(0,h('conga',.12,.7,5+k),0),(0,h('wood',.08,.7,k),-3)],
 eagle=lambda k:[(0,cl('sw6',0,.14,7+k,hp=300),0),(0,cl('sword',.04,.14,k),-7)],
 penguin=lambda k:[(0,cl('icecube',.36,.16,3+k,hp=600),0),(0,cl('icedrop',0,.12,k),-4)],
 elephant=lambda k:[(0,cl('thump2',.12,.25,2+k),0),(0,h('framem',.18,.8,-3+k),-2)],
 snake=lambda k:[(0,cl('hiss2',.55,.13,4+k,.01),-6),(0,cl('splat',0,.12,3+k,hp=250),0)],
 phoenix=lambda k:[(0,cl('torch3',.0,.3,k),0),(0,cl('fireball',.05,.35,1+k,.01),-2)],
 gumiho=lambda k:[(0,cl('torch3',.02,.28,4+k,.01),0),(0,cl('sw3',.06,.2,6+k),-5),(.01,nt('vibes',A5,.08,.5,.2),-11)],
 cheonma=lambda k:[(0,cl('gallop2',1.36,.12,k),0),(0,cl('sw6',0,.16,3+k),-4),(0,h('conga',.12,.8,-3+k),-3)],
 haetae=lambda k:[(0,cl('stonedrop',.28,.25,3+k),0),(0,cl('thump2',.12,.22,-1+k),-2),(0,cl('rockscr',1.2,.15,4,hp=600),-12)],
 girin=lambda k:[(0,cl('weld',.45,.13,3+k,hp=700),-4),(0,cl('torch2',0,.12,7+k,hp=500),0),(0,h('tri',.15,.6,k),-12)])
for n,f in H.items(): R['hit_'+n]=((lambda f:lambda v:mk(-21,f((0,1.2,-1.3)[v]),-24,.4,.1))(f),3)
def pop(v):
    m=[D5,E5,G5,A5,D6,E6,G6,A6][v]; return mk(-15.5+v*.2,[(0,cl('popmouth',.02,.12,-3+v*.5),0),(0,cl('balloon',.49,.08,-2+v*.4,lp=5000),-6),(0,cl('splat',0,.14,2+v*.4),-7),(0,nt('marimba',m,.12,.8,.25),-2),(.01,nt('glock',max(80,m+12),.1,.5,.25),-11)],-19,.6,.25)
r('pop',8)(pop)
@r('bossDeath')
def _(v): return mk(-10.5,[(0,cl('boom1',.02,2.4,-3,fo=1.8),0),(0,cl('cannon',.05,1.2,-4),-2),(0,cl('glassb1',0,.7,-4),-11),(.05,h('crash',2.4,.9),-7),(0,h('timp',1.5,1,8.4),-3),(.28,chord('hornst',[50,57,D4],.3,1),-3),(.28,chord('tpst',[D5,A5],.25,.9),-5),(.5,chord('horn',[50,57,D4,A4],1.1,1,.7),-3),(.5,chord('tpsus',[A5,D6],1.0,.8,.6),-6),(.6,cl('coins',.28,.5),-10),(.75,cl('coin1',1.,.8,3),-10),(.6,cl('barchime',.2,1.5,3,.05,1.3),-13)],-11,1.8)
@r('golden')
def _(v): return mk(-14,[(0,cl('barchime2',.3,1.2,3,.02,1.),-8),(0,seq('glock',[A6,D7,E7,A7],.06,.3,.8,.5),0),(.03,cl('coins',.28,.45,3),-5)],-13,1.2)
@r('jackpot')
def _(v): return mk(-12,[(0,cl('register',.02,.7,1),-3),(.05,cl('coins',.28,.5,1),-3),(.2,cl('coin1',1.,1.1,3),-3),(.1,seq('glock',[D6,E6,A6,D7,E7,A7],.055,.3,.8,.6),-2),(.1,chord('tpst',[D5,A5,D6],.3,.9),-4),(.1,h('crash',1.6,.7),-10)],-13,1.2)
@r('miss')
def _(v): return mk(-17,[(0,seq('bsnst',[57,52,50],.13,.2,.8,.2),0),(0,seq('marimba',[A4,E4,D4],.13,.2,.7),-4),(0,h('conga',.2,.6,-4),-7)],-18,.7)
@r('escape')
def _(v): return mk(-16,[(0,cl('sw1',.25,.6,4),0),(0,seq('flst',[A5,G5,E5,D5],.08,.12,.7,.1),-4)],-15,.9)
@r('mission')
def _(v): return mk(-13.5,[(0,h('frame',.5,.9),-2),(.15,h('frame',.6,1),0),(.15,chord('hornst',[D4,A4],.4,.9),-1),(.15,chord('tpst',[D5,A5],.3,.8),-4)],-13,1.1)
@r('missionDone')
def _(v): return mk(-12,[(0,seq('tpst',[A4,D5,E5],.1,.12,.9,.1),0),(.3,chord('tpst',[D5,A5,D6],.35,1,.2),0),(.3,chord('horn',[50,57,D4],.6,.9,.4),-3),(.3,h('crash',1.4,.7),-9),(.3,h('timp',.9,.9,8.4),-5),(.33,seq('glock',[D6,A6,D7],.06,.4,.8,.7),-6)],-12,1.3)
@r('missionFail')
def _(v): return mk(-15,[(0,seq('tbst',[57,55,53],.2,.25,.8,.2),0),(.6,nt('tbst',50,.5,.8,.3),0),(.6,h('timp',.8,.7,8.4),-5)],-14,1.1)
@r('suck')
def _(v): return mk(-14,[(0,cl('sw1',.2,.45,-5,.2,.05,rev=True),0),(.38,cl('thump1',.44,.4,-3),0),(.38,cl('cannon',.06,.5,-5),-4)],-14,.9)
@r('skill')
def _(v): return mk(-14,[(0,cl('sw2',.05,.5,-3),0),(.05,cl('fireball',.05,.7,-2),-2),(.08,h('giantm',.5,.9),-3)],-14,1.)
@r('roar')
def _(v): return mk(-11.5,[(0,cl('beast',.05,1.5,-2,.03,.6),0),(0,cl('lion',3.6,1.0,-1,.03,.4),-4),(0,cl('boomlow',.2,1.2,5,.02,.8),-6),(.02,h('giantm',.6,1,-3),-5)],-11,1.5)
@r('quake')
def _(v): return mk(-18,[(0,cl('stonedrop',.28,.5,-2),0),(0,cl('boomsoft',0,.5,3),-1),(0,cl('thump1',.44,.35,-4),-3)],-18,.7)
@r('stun')
def _(v): return mk(-19,[(0,cl('icecube',.36,.3,6,hp=900),0),(.02,nt('glock',A7,.05,.5,.3),-9),(0,cl('glassb2',.02,.2,3,hp=2500),-10)],-16,.7)
@r('skillCut')
def _(v): return mk(-11.5,[(0,cl('sw1',.0,.42,0,.12,.04),-3),(0,cl('sword',.0,.3,-2),-8),(.0,h('swell',.4,.9),-10),(.36,h('giantm',.9,1,-2),0),(.36,cl('cannon',.06,.9,-3),-2),(.36,h('gong',1.2,.8,2),-10),(.36,chord('hornst',[50,57,D4],.4,1),-3),(.36,seq('tranh',[D5,A5,D6],.02,.5,.9,.5),-4)],-12,1.3)
@r('sk_gumiho')
def _(v): return mk(-11.5,[(0,cl('cry7',.1,1.2,-2,.05,.5),-10)]+[(i*.11,cl('torch1',0,.4,(3,-1,5,1,4,-2,2)[i]),-3,(-.5,.5,-.2,.3,-.6,.6,0)[i]) for i in range(7)]+[(.02,cl('fireball',.02,1.1,-2),-1),(.5,cl('flame3',1.0,1.0,-1,.1,.7),-6),(.0,seq('tranh',[D5,G5,A5,D6,E6,A6],.07,.5,.8,.6),-5),(.8,cl('boom3',.08,.9,-4),-3),(.8,cl('barchime',.2,1.,0,.05,.8),-14)],-11,1.5)
@r('sk_phoenix')
def _(v): return mk(-11,[(0,cl('hawk',.55,.9,-1,.02,.4),-5),(0,cl('wavetorch',1.7,1.2,3,.2,.3),-5),(.35,cl('firew',.05,1.8,2,.05,1.2),0),(.35,cl('boom1',.05,1.6,-4,fo=1.2),-4),(.4,chord('hornst',[D4,A4],.5,1),-5),(.4,h('crash',1.8,.8),-9)],-12,1.5)
@r('sk_cheonma')
def _(v): return mk(-11.5,[(0,cl('whinny',1.0,1.2,1,.03,.5),-3),(.3,cl('gallop2',.12,1.2,-2,.02,.3),-1),(.1,cl('sw1',.1,1.0,-3,.2,.5),-3),(.7,cl('sw2',.1,.7,-4),-4),(1.05,cl('thun3',.85,1.0,3,.01,.8),-4),(.2,seq('vspic',[D5,E5,A5,D6,E6,A6],.08,.12,.8,.1),-7)],-12,1.4)
@r('sk_haetae')
def _(v): return mk(-11,[(0,cl('beast',3.0,1.3,0,.03,.5),0),(0,cl('dragon',13.4,1.1,3,.05,.4),-5),(.45,cl('stonedrop',.28,.9,-5),-1),(.45,cl('boom3',.08,1.1,-6),-1),(.45,h('giantm',.8,1,-4),-2),(.5,h('gong',1.6,.8),-11)],-11,1.5)
@r('sk_girin')
def _(v): return mk(-10.5,[(0,cl('thun2',.98,1.7,2,.002,1.2),0),(0,cl('torch2',0,.4,-3),-3),(.02,cl('weld',.45,.7,0,.01,.3),-8),(.25,cl('thun3',1.0,1.4,4,.005,1.),-3),(.05,cl('barchime',.2,1.6,2,.02,1.3),-14),(.05,chord('tbell',[D5,A5],1.,.8,.8),-9)],-12,1.6)
@r('zap')
def _(v): return mk(-17,[(0,cl('torch2',0,.25,2),0),(0,cl('weld',.45,.2,5,hp=800),-6),(0,cl('thun2',1.08,.4,7,.002,.3),-4)],-18,.8)
@r('bossWarning')
def _(v): return mk(-10.5,[(0,h('giantm',1.,1,-5),0),(0,h('gong',3.,.9,-4),-6),(0,cl('boom2',.24,1.6,2,fo=1.2),-3),(0,chord('tbsus',[38,45,50],1.0,.9,.25),-2),(.25,cl('beast',.05,1.5,-5,.05,.6),-5),(1.2,h('giantm',1.,1,-5),0),(1.2,cl('cannon',.06,1.,-6),-3),(1.2,chord('tbsus',[39,46,51],1.0,1,.25),-2),(1.2,chord('horn',[51,58],1.0,.9,.3),-4),(1.7,h('swell',.7,.9),-10),(2.3,h('giantm',1.2,1,-5),0),(2.3,chord('tbst',[38,45,50],.5,1),-1),(2.3,h('crash',1.4,.8),-8)],-10,2.0)
@r('win')
def _(v): return mk(-11,[(0,seq('tpst',[A4,A4,A4],.13,.1,.9,.08),0),(.39,chord('tpsus',[D5,66+12,A5],.5,.9,.15),0),(.39,chord('horn',[50,57,D4],.55,.9,.2),-3),(.95,chord('tpst',[E5,G5],.18,.9),-2),(1.2,chord('tpsus',[66+12,A5,D6],1.6,1,.7),0),(1.2,chord('horn',[50,57,D4,66],1.6,1,.7),-2),(1.2,chord('vsus',[D5,A5,D6],1.6,.8,.7),-6),(.39,h('timp',.6,.9,8.4),-4),(1.2,h('timp',1.4,1,8.4),-3),(1.2,h('crash',2.6,.8),-8),(1.25,seq('glock',[D6,78+12,A6,D7],.08,.6,.8,.8),-6),(1.3,cl('barchime',.2,1.8,3,.1,1.5),-14)],-11,1.8)
@r('lose')
def _(v): return mk(-14,[(0,seq('harp',[A5,77,D5,A4],.24,.9,.7,.8),0),(0,chord('asus',[62,65,69],1.1,.6,.4),-4),(1.1,chord('asus',[58,62,65],1.6,.6,.9),-4),(1.1,chord('csus',[46],1.6,.6,.9),-4),(1.1,nt('flute',D5,1.4,.6,.6),-5),(0,h('timp',1.,.5,8.4),-9)],-9,2.2)
