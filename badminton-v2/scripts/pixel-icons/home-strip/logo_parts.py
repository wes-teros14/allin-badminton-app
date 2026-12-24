"""The parts of the club logo (bunny with a racket). build_rabbits.py uses FULL. Needs pixelcreator."""
import json, subprocess, sys
COL='29131A 4E2A61 6F3E87 2E674D 054030 FFFFFF D8DDE5 878EA1 4B5168 3F3B5F AB6AFF 7C4AF9 D8B4F0 FFEB6F FFC355 FF5D9B DAAEA6 F4103C C41E2D'.split()
def px(*a):
    r=subprocess.run([sys.executable,'-m','pixelcreator',*map(str,a)],capture_output=True,text=True)
    if r.returncode: sys.exit(f'{a}\n{r.stdout}{r.stderr}')
def E(*b): return {"type":"ellipse","box":list(b)}
def P(*p): return {"type":"poly","points":[list(q) for q in p]}
def S(w,*p): return {"type":"stroke","points":[list(q) for q in p],"width":w}
FUR=[9,8,8,8]; WHITE=[7,6,6]; SHIRT=[12,11,11]; CREAM=[15,14,14]
def R(ramp,*s,**k): return {"ramp":ramp,"shapes":list(s),**k}
def draw(name,n,bg,regs,post,det,scene=True):
    f=name+'.png'; px('new',f,n,n,'--palette',','.join('#'+c for c in COL),'--force')
    if scene: px('rect',f,'0,0',f'{n-1},{n-1}','-c',2,'--filled')
    def poly(c,pts): px('poly',f,*[f'{x},{y}' for x,y in pts],'-c',c,'--filled')
    for c,pts in bg if scene else []: poly(c,pts)
    json.dump({"light":"top-left","outline":"dark","outline_index":1,"outline_side":"outside","regions":regs},open(name+'.json','w'))
    if regs: px('regions',f,name+'.json')
    for c,pts in post:
        if len(pts)==2: px('ellipse',f,*[f'{x},{y}' for x,y in pts],'-c',c,'--filled')
        else: poly(c,pts)
    if det: px('px',f,*[f'{x},{y}={c}' for x,y,c in det]); px('view',f,'--clean')
def band(det,box,low,thick,stripes):
    """Headband: only pixels inside the head oval, so it cannot stick out. low(x) = row of the lower ink line."""
    x0,y0,x1,y1=box; cx,cy,rx,ry=(x0+x1)/2,(y0+y1)/2,(x1-x0+1)/2,(y1-y0+1)/2
    for x in range(x0,x1+1):
        b=low(x)
        for y in range(b-thick-1,b+1):
            if ((x-cx)/rx)**2+((y-cy)/ry)**2>1: continue
            edge=y in(b,b-thick-1)
            det.append([x,y,1 if edge else 14 if stripes(x,b-y) else 12 if x>x1-3 else 11])
# full picture, 64 px
bg=[(4,[(0,59),(63,28),(63,63),(0,63)]),(6,[(0,58),(63,27),(63,28),(0,60)]),(6,[(16,63),(46,48),(46,50),(20,63)]),(6,[(43,55),(45,55),(54,63),(51,63)])]
regs=[
 R([10],E(6,2,20,18),flat=True),
 R([11],S(2,(14,20),(16,31)),flat=True),
 R(FUR,P((36,14),(37,7),(40,2),(44,1),(46,3),(46,7),(43,14))),
 R(WHITE,E(48,47,53,52)),
 R(FUR,P((40,50),(47,49),(51,56),(51,60),(46,60),(41,56))),
 R(FUR,E(24,43,47,58),E(28,53,37,61)),
 R(FUR,S(6,(45,40),(54,41))),
 R(FUR,S(6,(25,41),(17,35))),
 R([10],S(3,(16,32),(17,41)),flat=True),
 R(FUR,E(14,33,20,38)),
 R(SHIRT,P((24,37),(45,37),(48,42),(47,50),(41,52),(29,52),(24,50),(23,44))),
 R(FUR,P((46,17),(48,11),(53,7),(58,6),(59,9),(57,15),(53,20),(49,23))),
 R(FUR,E(22,12,50,37),E(21,22,48,39)),
]
post=[
 (6,[(23,27),(46,38)]),(6,[(30,23),(35,23),(37,30),(28,30)]),
 (16,[(50,17),(52,12),(55,9),(57,9),(55,14),(52,18)]),
 (14,[(28,41),(43,41),(39,43),(32,43)]),(14,[(24,43),(25,43),(25,48),(24,48)]),(14,[(45,42),(46,42),(46,47),(45,47)]),
 (6,[(29,54),(42,54),(40,56),(31,56)]),
]
det=[]
def eye(x,y,w,h):
    for j in range(h):
        for i in range(w):
            if (i in(0,w-1)) and (j in(0,h-1)): continue
            det.append([x+i,y+j,1])
    det.append([x+1,y+1,6])
    if h>4: det.append([x+2,y+1,6])
eye(25,23,4,6); eye(38,23,4,6)
band(det,(22,12,50,37),lambda x: round(18+.022*(x-28)**2*(1 if x>28 else .5)),4,lambda x,h: any(a<=x+h//3<=a+3 for a in(27,35,43)))
det+=[[x,28,16] for x in(31,32,33,34)]+[[32,29,16],[33,29,16],[32,30,1],[33,30,1]]
det+=[[28,30,1],[29,31,1],[30,31,1],[31,31,1],[34,31,1],[35,31,1],[36,31,1],[37,30,1]]
det+=[[30,32,1],[35,32,1],[31,33,1],[34,33,1],[31,34,1],[34,34,1],[32,35,1],[33,35,1]]+[[x,32,18] for x in range(31,35)]+[[32,33,18],[33,33,18],[32,34,16],[33,34,16]]
for y in range(2,19):               # racket: red frame, grey strings
    for x in range(6,21):
        d=((x-13)/7.5)**2+((y-10)/8.5)**2
        if d>1: continue
        if d>.70: det.append([x,y,19 if x+y>25 else 18])
        elif x%3==1 or y%3==1: det.append([x,y,8])
FULL=(bg,regs,post,det)
# small picture for the tab, 32 px: head only
bg=[(4,[(0,31),(0,30),(31,14),(31,31)]),(6,[(0,29),(31,13),(31,14),(0,30)])]
regs=[
 R(FUR,P((8,10),(7,5),(8,2),(10,1),(13,3),(14,10))),
 R(FUR,P((18,10),(20,4),(23,2),(25,3),(25,6),(23,12))),
 R(FUR,E(3,8,28,29))]
post=[(16,[(9,3),(10,3),(12,7),(10,7)]),(16,[(22,4),(23,4),(22,7),(20,7)]),
 (6,[(6,20),(25,28)]),(6,[(13,17),(18,17),(20,22),(11,22)])]
det=[]; band(det,(3,8,28,29),lambda x: 14+(abs(x-15.5)>8),4,lambda x,h: x in(8,9,10,14,15,16,17,21,22,23)); eye(8,16,4,5); eye(20,16,4,5)
det+=[[15,20,16],[16,20,16]]+[[13,22,1],[18,22,1]]+[[x,23,1] for x in(14,15,16,17)]+[[14,24,1],[15,24,18],[16,24,18],[17,24,1],[14,25,1],[15,25,16],[16,25,16],[17,25,1],[15,26,1],[16,26,1]]
HEAD=(bg,regs,post,det)
