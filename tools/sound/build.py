# 배경음 4곡과 효과음 한 묶음을 만들어 audio/*.mp3와 js/data/audio.js에 넣는다.
# 준비: pip install numpy scipy soundfile, ffmpeg, bash tools/sound/fetch.sh <폴더>
# 사용: SOUND_SRC=<폴더> python3 tools/sound/build.py [곡 이름…|sfx]   (인자가 없으면 전부. 곡마다 10~20초)
# MP3는 여는 기기마다 앞에 붙는 빈 시간이 달라서, 곡은 앞뒤를 고리의 이웃 부분으로 덧대고 효과음 묶음은 맨 앞에 '딱' 표시를 둔다(js/ui/sound.js가 맞춘다).
import sys,json,subprocess,hashlib
from mix import *
import songs,sfx
ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); W=S+'/wav'; os.makedirs(W,exist_ok=True); os.makedirs(ROOT+'/audio',exist_ok=True)
TRACKS=dict(lobby='b_lobby',battle='b_battle',boss='b_boss',daily='a_battle'); LEAD=.15; TAIL=.3; MARK=.1
def mp3(name,x,args):
    save(f'{W}/{name}.wav',x); subprocess.run(['ffmpeg','-loglevel','error','-y','-i',f'{W}/{name}.wav','-map_metadata','-1','-c:a','libmp3lame',*args,f'{ROOT}/audio/{name}.mp3'],check=True)
def song(name):
    s,M,o=getattr(songs,TRACKS[name])(); x,_=s.mixdown(M,**o); a,b=int(LEAD*SR),int(TAIL*SR)
    mp3(name,np.concatenate([x[-a:],x,x[:b]]),['-b:a','96k']); json.dump(len(x)/SR,open(f'{W}/{name}.json','w'))
def effects():
    out=[np.zeros((int(MARK*SR),2),'float32'),np.full((44,2),.9,'float32'),np.zeros((int(.3*SR),2),'float32')]; n=sum(map(len,out)); I={}
    for name,(f,k) in sfx.R.items():
        I[name]=[]
        for v in range(k):
            y=f(v); m=np.abs(y).max(1); y=sfx.fade(y[:int(np.nonzero(m>m.max()*.003)[0][-1])+1].copy(),.0005,.02)   # 들리지 않는 꼬리는 자른다
            I[name].append([round((n/SR)-MARK,4),round(len(y)/SR,3)]); out+=[y,np.zeros((int(.06*SR),2),'float32')]; n+=len(y)+int(.06*SR)
    mp3('sfx',np.concatenate(out),['-b:a','96k']); json.dump(I,open(f'{W}/sfx.json','w'))
for a in sys.argv[1:] or [*TRACKS,'sfx']: effects() if a=='sfx' else song(a)
if all(os.path.exists(f'{ROOT}/audio/{n}.mp3') and os.path.exists(f'{W}/{n}.json') for n in [*TRACKS,'sfx']):
    v=hashlib.sha1(b''.join(open(f'{ROOT}/audio/{n}.mp3','rb').read() for n in [*TRACKS,'sfx'])).hexdigest()[:8]; I=json.load(open(f'{W}/sfx.json'))
    with open(ROOT+'/js/data/audio.js','w') as f:
        f.write("// 자동으로 만든 파일. 고치려면 tools/sound/build.py를 다시 돌린다\nexport const AUDIO_VERSION = '%s';\n"%v)
        f.write('// 곡: 고리가 시작하는 자리(초)와 한 바퀴 길이\nexport const TRACKS = {\n'+''.join(f"  {n}: {{ from: {LEAD}, len: {json.load(open(f'{W}/{n}.json')):.5f} }},\n" for n in TRACKS)+'};\n')
        f.write("// 효과음 묶음(sfx.mp3) 안의 자리: 이름 → [맨 앞 '딱' 표시부터 센 시작 초, 길이] 가짓수만큼\nexport const SFX = {\n"+''.join(f"  {n}: {json.dumps(L)},\n" for n,L in I.items())+'};\n')
