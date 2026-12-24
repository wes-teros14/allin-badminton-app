"""Rabbit frames for the strip on Home, made from the parts of the Home icon. The art looks left.
The frames copy the owner's hand edits from src/assets/nav/home.png, so run this again after an edit of that icon.
Run: python badminton-v2/scripts/pixel-icons/home-strip/build_rabbits.py [pose ...]"""
import sys, copy, os
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE); ROOT=os.path.join(HERE,'..','..','..'); OUT=os.path.join(ROOT,'src','assets','home-strip')
import tempfile; os.chdir(tempfile.mkdtemp())                         # work files go to a temporary folder
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
import logo_parts as L
from logo_parts import R,E,P,S,FUR,FULL
N,OX,OY=92,14,14
bg,regs,post,det=FULL
det=[p for p in det if not(p[1]<19 and p[0]<21)]                       # without the racket strings
eyes={(x+i,y+j) for x,y in((25,23),(38,23)) for i in range(4) for j in range(6)}
def edge(c,h):
    d=((h[0]-c[0])**2+(h[1]-c[1])**2)**.5; return (round(c[0]+(h[0]-c[0])*8.5/d),round(c[1]+(h[1]-c[1])*8.5/d))
def racket(c,hand,grip):                                               # c = middle of the head, grip = lower end of the handle
    cx,cy=c; b=E(cx-7,cy-8,cx+7,cy+8)
    r=[R([10],b,flat=True),R([18],{"type":"ring","box":b["box"],"width":1},flat=True,outline=False),R([11],S(2,edge(c,hand),hand),flat=True)]
    s=[]
    for y in range(cy-8,cy+9):
        for x in range(cx-7,cx+8):
            d=((x-cx)/7.5)**2+((y-cy)/8.5)**2
            if d>1: continue
            if d>.70: s.append([x,y,19 if x-cx+y-cy>2 else 18])
            elif (x-cx)%3==0 or (y-cy)%3==0: s.append([x,y,8])
    return r,s,[R([10],S(3,hand,grip),flat=True)]
ARM={'ready':((13,10),(17,34),(17,41)),'back':((25,-3),(18,31),(16,38)),'hit':((0,8),(13,31),(17,37)),'low':((1,55),(14,45),(19,41)),'tap':((1,49),(14,43),(19,41))}
LEGS={'run1':regs[4:5]+[R(FUR,E(26,43,45,58),E(28,53,37,61))],'stand':[R(FUR,E(26,43,45,58)),R(FUR,E(26,54,35,61)),R(FUR,E(38,54,47,61))],
      'run2':[R(FUR,P((24,50),(31,49),(30,57),(27,60),(21,60),(22,55))),R(FUR,E(26,43,45,58),E(36,53,45,61))]}
SHIRT=copy.deepcopy(regs[10]); SHIRT['shapes'][0]['points']=[[24,37],[45,37],[48,42],[47,52],[24,52],[23,44]]
def frame(name,arm,legs,eye='open',coat=False):
    rk,st,hd=[],[],[]
    if arm: rk,st,hd=racket(*ARM[arm]); h=ARM[arm][1]
    else: h=(18,46)
    r=rk+[regs[2],regs[3]]+LEGS[legs]+[regs[6],R(FUR,S(6,(25,41),h))]+hd+[R(FUR,E(h[0]-3,h[1]-2,h[0]+3,h[1]+3))]+[SHIRT]+regs[11:]
    d=[p for p in det if eye=='open' or (p[0],p[1]) not in eyes]
    if eye=='shut': d+=[[x+i,27,1] for x in(24,38) for i in range(5)]+[[x+i,28,1] for x in(24,38) for i in(1,2,3)]
    if eye=='happy': d+=[[x+i,26 if i in(0,3) else 25,1] for x in(25,38) for i in range(4)]+[[x+i,27,1] for x in(25,38) for i in(0,3)]+[[x+i,y,8] for x in(25,38) for i in range(4) for y in(23,24)]
    if eye=='shut': d=[p for p in d if not(p[1]>=31 and 29<=p[0]<=36)]+[[x,31,1] for x in range(30,37)]
    # strings belong behind the head: keep only those that the bunny does not cover
    def sh(o):
        o=copy.deepcopy(o)
        for s in o['shapes']:
            if 'box' in s: b=s['box']; s['box']=[b[0]+OX,b[1]+OY,b[2]+OX,b[3]+OY]
            if 'points' in s: s['points']=[[x+OX,y+OY] for x,y in s['points']]
        return o
    mv=lambda D:[[x+OX,y+OY,c] for x,y,c in D]
    pm=[(c,[(x+OX,y+OY) for x,y in pts]) for c,pts in post if legs=='run1' or True]
    if rk: L.draw(name+'-r',N,[],[sh(o) for o in rk],[],mv(st),scene=False)
    L.draw(name+'-b',N,[],[sh(o) for o in r[len(rk):]],pm,mv(d),scene=False)
    b=Image.open(name+'-b.png').convert('RGBA')
    def edit(b):
        for x in range(64):                                            # the owner's collar and sleeve edit
            for y in range(64):
                q=EDIT.getpixel((x,y))
                if (x,y) in eyes and eye!='open': continue                     # happy and closed eyes keep their own lines
                if q!=BASE.getpixel((x,y)) and b.getpixel((x+OX,y+OY))==BASE.getpixel((x,y)): b.putpixel((x+OX,y+OY),(0,0,0,0) if q[:3] in SCENE else q)
    edit(b); b=paint(b,eye=='open') if coat else b; im=Image.open(name+'-r.png').convert('RGBA') if rk else Image.new('RGBA',b.size); im.alpha_composite(b)
    return im
def h(c): return tuple(int(c[i:i+2],16) for i in(0,2,4))+(255,)
BR={h(a):h(b) for a,b in {'878EA1':'DF7B4D','4B5168':'A24A37','FFFFFF':'DAAEA6','D8DDE5':'DAAEA6','AB6AFF':'60D173','7C4AF9':'2E674D','FF5D9B':'68393D'}.items()}
def paint(im,open_):
    o=im.copy()
    for x in range(N):
        for y in range(N):
            q=im.getpixel((x,y)); ax,ay=x-OX,y-OY
            if q not in BR: continue
            if q in(h('AB6AFF'),h('7C4AF9')) and ay<30: continue           # headband
            if q==h('FF5D9B') and ay>24: continue                          # nose and mouth
            if q in(h('FFFFFF'),h('D8DDE5')) and ax>=47 and 45<=ay<=54: continue   # tail
            o.putpixel((x,y),BR[q])
    if open_:
        for x,y in((26,25),(26,26),(39,25),(39,26)): o.putpixel((x+OX,y+OY),(255,255,255,255))
    return o
SCENE={(0x4E,0x2A,0x61),(0x2E,0x67,0x4D)}                              # hall colors: outside the bunny
BASE=Image.open(os.path.join(HERE,'home-first-drawing.png')).convert('RGBA'); EDIT=Image.open(os.path.join(ROOT,'src','assets','nav','home.png')).convert('RGBA')
F={'ready':('ready','stand'),'run1':('ready','run1'),'run2':('ready','run2'),'back':('back','stand'),'hit':('hit','run1'),'low':('low','run2'),'joy':('ready','run1','happy'),'dip':('low','stand'),'tap':('tap','stand'),'proud':('low','stand','happy'),'sleep':(None,'stand','shut')}
def lying():                                                               # head on the floor, body behind it, feet at the end
    dy=23; mv=lambda o:{**copy.deepcopy(o),'shapes':[({**q,'box':[q['box'][0]+OX,q['box'][1]+OY,q['box'][2]+OX,q['box'][3]+OY]} if 'box' in q else {**q,'points':[[x+OX,y+OY] for x,y in q['points']]}) for q in copy.deepcopy(o)['shapes']]}
    down=lambda o:{**copy.deepcopy(o),'shapes':[({**q,'box':[q['box'][0],q['box'][1]+dy,q['box'][2],q['box'][3]+dy]} if 'box' in q else {**q,'points':[[x,y+dy] for x,y in q['points']]}) for q in copy.deepcopy(o)['shapes']]}
    W3=[7,6,6]
    r=[R(W3,E(70,45,75,50)),R(FUR,E(56,44,74,61)),R(FUR,E(63,56,76,61)),R(SHIRT['ramp'],P((40,46),(47,43),(57,43),(62,47),(62,61),(40,61))),down(regs[2])]+[down(o) for o in regs[11:]]+[R(FUR,E(20,56,32,61))]
    pp=[(14,[(60,45),(61,46),(61,60),(60,60)])]+[(c,[(x,y+dy) for x,y in pts]) for c,pts in post if max(y for _,y in pts)<=38]
    d=[p for p in det if (p[0],p[1]) not in eyes and not(p[1]>=31 and 29<=p[0]<=36)]+[[x+i,27,1] for x in(24,38) for i in range(5)]+[[x+i,28,1] for x in(24,38) for i in(1,2,3)]+[[x,31,1] for x in range(30,37)]
    L.draw('t-lie',N,[],[mv(o) for o in r],[(c,[(x+OX,y+OY) for x,y in pts]) for c,pts in pp],[[x+OX,y+dy+OY,c] for x,y,c in d if y+dy<56 or x>33],scene=False)
    im=Image.open('t-lie.png').convert('RGBA')
    for x in range(64):
        for y in range(36):
            q=EDIT.getpixel((x,y))
            if (x,y) not in eyes and q!=BASE.getpixel((x,y)) and im.getpixel((x+OX,y+dy+OY))==BASE.getpixel((x,y)): im.putpixel((x+OX,y+dy+OY),(0,0,0,0) if q[:3] in SCENE else q)
    im.save(os.path.join(OUT,'gray-sleep.png'))
def one(n):
    if n=='sleep': return lying()
    a=(*F[n],'open')[:3]; frame('t-g'+n,*a).save(os.path.join(OUT,f'gray-{n}.png'))
    if n not in('dip','tap','proud'): frame('t-b'+n,*a,coat=True).save(os.path.join(OUT,f'orange-{n}.png'))   # orange does not practice
if __name__=='__main__':
    with ThreadPoolExecutor(6) as ex: list(ex.map(one,sys.argv[1:] or F))
