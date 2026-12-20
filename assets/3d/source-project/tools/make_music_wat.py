# Original synthwave-style bed for WAT Connect (58 s, 100 bpm, A minor). Pure Python, no samples, no licensing issues.
import math,struct,wave,random
SR=22050; DUR=58.0; BPM=100; B=60/BPM; N=int(SR*DUR); random.seed(5)
out=[0.0]*N
def hz(m): return 440*2**((m-69)/12)
def add(start,dur,f,amp,kind):
    s=int(start*SR); n=int(dur*SR)
    for i in range(n):
        j=s+i
        if j>=N: break
        t=i/SR; env=min(1,t/0.01)*max(0,1-t/dur)**1.5 if kind!='pad' else min(1,t/0.6)*min(1,(dur-t)/0.6)
        if kind=='bass': v=math.sin(2*math.pi*f*t)+0.3*math.sin(4*math.pi*f*t)
        elif kind=='arp': v=(2*((f*t)%1)-1)*0.5+0.5*math.sin(2*math.pi*f*t)
        elif kind=='pad': v=sum(math.sin(2*math.pi*f*k*t+k) for k in (1,1.005,2))/3
        out[j]+=amp*env*v
def kick(start):
    s=int(start*SR)
    for i in range(int(0.22*SR)):
        j=s+i
        if j>=N: break
        t=i/SR; out[j]+=0.55*math.sin(2*math.pi*(55*t+ 90*(1-math.exp(-t*28))/28))*math.exp(-t*14)
def hat(start,amp=.05):
    s=int(start*SR)
    for i in range(int(.05*SR)):
        j=s+i
        if j>=N: break
        out[j]+=amp*(random.random()*2-1)*math.exp(-i/SR*90)
prog=[57,53,48,55]   # Am F C G roots
bars=int(DUR/(4*B))+1
for bar in range(bars):
    t0=bar*4*B; root=prog[bar%4]; chord=[root,root+4 if bar%4 in(2,3) else root+3,root+7]
    if bar%4==1: chord=[root,root+4,root+7]
    for m in chord: add(t0,4*B,hz(m+12),0.05,'pad')
    intro=t0<2*4*B
    for beat in range(4):
        tb=t0+beat*B
        if t0>=4*B: kick(tb)
        for h in (0.5,): hat(tb+h*B)
        add(tb,B*.9,hz(root-12),0.16 if t0>=4*B else .08,'bass')
        for k in range(4):
            note=chord[(k+beat)%3]+12*(1+((k+beat)//3)%2)
            add(tb+k*B/4,B/4*1.6,hz(note),0.07 if t0>=2*4*B else 0.03,'arp')
pk=max(abs(x) for x in out) or 1
w=wave.open('projects/wat_connect/music.wav','wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
fade=int(2.5*SR)
w.writeframes(b''.join(struct.pack('<h',int(32000*0.8*out[i]/pk*min(1,i/SR/0.5,(N-i)/fade))) for i in range(N))); w.close(); print('ok')
