#!/usr/bin/env python3
"""Make the voice-over, timing file and subtitle file for a project.
usage: make_voice.py projects/<topic> [voice] [pitch] [rate]
reads  <project>/lines.json : [[stageIndex, "text"], ...]   (line 0 = Nova's hello, last = the goodbye)
writes <project>/voice.wav, cues.js ([start,end,stage,text] + DURATION), subs.srt
Default voice = en-US-AnaNeural: a cute, soft child voice that fits Nova (a soft-toy kid).
Other kid-like voices: en-GB-MaisieNeural (British girl)."""
import subprocess as s, json, sys, os
P=sys.argv[1]; VOICE=sys.argv[2] if len(sys.argv)>2 else 'en-US-AnaNeural'
PITCH=sys.argv[3] if len(sys.argv)>3 else '+12Hz'; RATE=sys.argv[4] if len(sys.argv)>4 else '-4%'
os.chdir(P); L=json.load(open('lines.json'))
def sh(*a): return s.run(a,check=True,capture_output=True,text=True).stdout
sh('ffmpeg','-y','-f','lavfi','-i','anullsrc=r=24000:cl=mono','-t','0.4','gap.wav')
t=0.4; parts=['gap.wav']; cues=[]
for i,(st,x) in enumerate(L):
    for n in range(4):
        try: sh('edge-tts','--voice',VOICE,'--pitch='+PITCH,'--rate='+RATE,'--text',x,'--write-media',f'l{i}.mp3'); break
        except Exception:
            if n==3: raise
    sh('ffmpeg','-y','-i',f'l{i}.mp3','-af','apad=pad_dur=0.35','-ar','24000','-ac','1',f'l{i}.wav')
    d=float(sh('ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f'l{i}.wav'))
    cues.append([round(t,3),round(t+d,3),st,x.replace('R O','RO')]); t+=d; parts.append(f'l{i}.wav')
open('list.txt','w').write(''.join(f"file '{p}'\n" for p in parts))
sh('ffmpeg','-y','-f','concat','-safe','0','-i','list.txt','voice.wav')
open('cues.js','w').write(f'export const CUES={json.dumps(cues)};export const DURATION={t+1.5:.2f};')
f=lambda v:'%02d:%02d:%02d,%03d'%(v//3600,v//60%60,v%60,v*1000%1000)
open('subs.srt','w').write(''.join(f'{i+1}\n{f(a)} --> {f(b)}\n{x}\n\n' for i,(a,b,_,x) in enumerate(cues)))
print('voice',VOICE,'duration',round(t,2))
