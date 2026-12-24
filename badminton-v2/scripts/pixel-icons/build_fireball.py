"""Fireball32 + club colors for the app's pixel icons. Run: python badminton-v2/scripts/pixel-icons/build_fireball.py [out folder]
Reads the icons from git (commit BASE), so it can run again after the app's files change. Home is left out (owner)."""
import io, os, subprocess, sys
from PIL import Image
BASE = '19b1888'
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'assets')
FIREBALL='29131A DAAEA6 FFFFFF FFEB6F FFC355 FF8846 F4103C C41E2D 572B39 68393D A24A37 DF7B4D 4F30D9 0672F8 3AB3FF 85EAFF 77FF92 60D173 2E674D 054030 4E2A61 62168B AD51C9 F296FF 7C4AF9 AB6AFF FF5D9B FF356B D8DDE5 878EA1 4B5168 3F3B5F'.split()
CLUB='6F3E87 A672C6 D8B4F0 E0A020 A86E10'.split()
PAL=FIREBALL+CLUB
O,W='29131A','FFFFFF'
# Colors that mean the same in every icon: ink, whites, greys.
COMMON={'241A33':O,'1B1220':O,'1A1C2C':O,'F4F4FA':W,'F7F4FA':W,'F7F4F7':W,'F9F2FB':W,'FFFFFF':W,
 'C4C4D8':'D8DDE5','CBCACE':'D8DDE5','CFC9D8':'D8DDE5','8C8CA6':'878EA1','A2A2AC':'878EA1','867C8C':'878EA1','5E5670':'4B5168','363646':'3F3B5F',
 # gold ramp
 'FFE07A':'FFEB6F','FFF7A3':'FFEB6F','F0B020':'FFC355','FFC233':'FFC355','C07A18':'E0A020','CF9758':'E0A020','D99A1A':'E0A020','7A4A10':'A86E10','AC765E':'A86E10','E39A5C':'FFC355',
 # purple ramp
 'D39CDA':'D8B4F0','D8B4F0':'D8B4F0','9B6FE0':'A672C6','A66BD6':'A672C6','A672C6':'A672C6','8E5BB5':'A672C6','6A44B0':'6F3E87','67589C':'6F3E87','6F3E87':'6F3E87','3A2470':'4E2A61',
 # green ramp
 'B0F0C6':'77FF92','C2E78B':'77FF92','3FD0A8':'60D173','5CCB4F':'60D173','3AA83A':'60D173','439E94':'2E674D','369C67':'2E674D','007D10':'2E674D','00500A':'054030'}
OWN={
 'gallery':{'8AC4F0':'85EAFF','3E78C0':'3AB3FF'},
 'profile':{'D6D6E4':'D8DDE5','9C9CB6':'878EA1','E07A98':'FF5D9B','F29FB4':'FF5D9B','F6B4C6':'DAAEA6','8A4A60':'68393D'},
 'rank-1-gold':{'F5CF5A':'FFEB6F','4A2A0E':'572B39','D89A2B':'E0A020','9A5B16':'A86E10','FFF3B0':W},
 'rank-2-silver':{'D6DCE4':'D8DDE5','2A2D36':'3F3B5F','A4ACB8':'878EA1','6B7280':'4B5168'},
 'rank-3-bronze':{'D99A62':'DF7B4D','3A1C10':O,'B06A36':'A24A37','7A3E1D':'68393D','F6D2A8':'DAAEA6'},
 'award-win-streak':{'FF5A4E':'FF356B'},
 'cheer-defense':{'904847':'A24A37','D0603F':'DF7B4D','E09D74':'DAAEA6'},
 'cheer-offense':{'FF5A4E':'F4103C'},
 'cheer-solid-effort':{'5E7AB6':'0672F8','8F96FF':'3AB3FF','ABCBFF':'85EAFF'},
 'cheer-great-teammate':{'FF6FA8':'FF5D9B','B16294':'FF356B','FFB0BB':'F296FF'},
 'finance':{'FF6FA8':'FF5D9B','B16294':'FF356B','FFB0BB':'F296FF'},
 'meta-place':{'FF5A4E':'FF356B','C93C32':'C41E2D'},
 'players':{'FFE9C4':'DAAEA6','F2B68A':'DAAEA6','BC907F':'DF7B4D'},
}
def src(p): return Image.open(io.BytesIO(subprocess.check_output(['git','show',f'{BASE}:badminton-v2/src/assets/{p}']))).convert('RGBA')
def rgb(h): return tuple(int(h[i:i+2],16) for i in (0,2,4))
def grid(im): return [[None if im.getpixel((x,y))[3]==0 else '%02X%02X%02X'%im.getpixel((x,y))[:3] for x in range(im.width)] for y in range(im.height)]
def rows(text,key):
    g=[[key.get(c) if c!='.' else None for c in l] for l in text.split()]; assert all(len(r)==len(g[0]) for r in g),[len(r) for r in g]; return g
def box(g,x0,y0,x1,y1,c):
    for y in range(y0,y1+1):
        for x in range(x0,x1+1): g[y][x]=c
def dice():
    g=[[None]*32 for _ in range(32)]
    def die(x,y,pips):  # 16 x 16: grey edge on the lit side, ink on the shadow side, two shades of face
        box(g,x,y,x+15,y+15,'878EA1'); box(g,x+15,y,x+15,y+15,O); box(g,x,y+15,x+15,y+15,O)
        box(g,x+1,y+1,x+14,y+14,W); box(g,x+13,y+1,x+14,y+14,'D8DDE5'); box(g,x+1,y+13,x+14,y+14,'D8DDE5')
        for px,py in pips: box(g,x+px,y+py,x+px+1,y+py+1,O)
    a,b,c=3,6,9
    die(14,2,[(a,a),(c+1,c+1)]); die(2,14,[(a,a),(c+1,a),(6,6),(a,c+1),(c+1,c+1)])
    return g
def joined():
    # Header and paper as before; the days are now green (joined) with one open day: "most sessions joined".
    g=[[None]*32 for _ in range(32)]
    box(g,3,5,28,27,'878EA1'); box(g,28,5,28,27,O); box(g,3,27,28,27,O)
    box(g,3,5,27,10,'A86E10'); box(g,4,6,27,9,'FFC355'); box(g,5,9,27,9,'E0A020'); box(g,27,7,27,9,'E0A020')
    box(g,4,11,27,26,W); box(g,27,11,27,26,'D8DDE5'); box(g,4,26,27,26,'D8DDE5')
    for x in (8,22): box(g,x,3,x+1,7,'878EA1'); box(g,x+1,3,x+1,7,O)
    for r in range(3):
        for c in range(4):
            x,y=6+c*5,12+r*5; last=(r,c)==(2,3)
            box(g,x,y,x+3,y+3,'D8DDE5' if last else '60D173')
            if not last: box(g,x,y+3,x+3,y+3,'2E674D'); box(g,x+3,y,x+3,y+3,'2E674D')
    return g
def pig(g):
    key={'a':'FF356B','b':'FF5D9B','c':'F296FF','d':O}
    new=rows('''........acccaddddddaaaad........
.......acccccaaaaaaabbad........
......accccccccccbbabbbbaad.....
.....accccccccccbbbbbddbbbaad...
....acccccccccbbbbbbbddbbbaaad..
....accccccccbbbbbbbbbbbabbbbad.
....acccccccbbbbbbbbbbbbabdbdad.
....accccccbbbbbbbbbbbbbabbbbad.
....acccbbbbbbbbbbbbbbbbaaaaad..''',key)
    for i,r in enumerate(new): g[11+i]=r
    return g
def trim(g,light,base,depth):
    """Keeps a highlight only near the lit (top-left) edge, so that it does not cover half of the shape."""
    h,w=len(g),len(g[0]); ink=lambda x,y: x<0 or y<0 or x>=w or y>=h or g[y][x] not in (light,base)
    far=[(x,y) for y in range(h) for x in range(w) if g[y][x]==light and not any(ink(x-i,y-j) for i in range(depth+1) for j in range(depth+1) if i+j<=depth)]
    for x,y in far: g[y][x]=base
    return g
def make(p):
    n=os.path.basename(p)[:-4]
    if n=='award-against-the-odds': return dice()
    if n=='award-joined': return joined()
    m={**COMMON,**OWN.get(n,{})}; g=[[None if c is None else m[c] for c in r] for r in grid(src(p))]
    if n=='finance': return trim(pig(g),'F296FF','FF5D9B',2)
    if n=='cheer-great-teammate': return trim(g,'F296FF','FF5D9B',2)
    if n=='cheer-movement': return trim(g,'77FF92','60D173',2)
    if n=='players': return hair(g)
    return g
def hair(g):
    """Hair on the two heads: a cap with a side, so that they read as people at 32 px."""
    skin=('DAAEA6','DF7B4D')
    for x0,x1 in ((0,17),(18,31)):
        head=[(x,y) for y in range(16) for x in range(x0,x1+1) if g[y][x] in skin]; top=min(y for _,y in head); left=min(x for x,_ in head); right=max(x for x,_ in head)
        for x,y in head:
            if y<top+4 or (y<top+7 and x>right-3): g[y][x]='68393D' if y<top+2 and x<(left+right)//2+1 and y>top else '572B39'
    return g
def save(g,path):
    used=[c for c in PAL if any(c in r for r in g)]; assert {c for r in g for c in r if c}<=set(PAL)
    im=Image.new('P',(len(g[0]),len(g)),0); im.putpalette([0,0,0]+[v for c in used for v in rgb(c)])
    for y,r in enumerate(g):
        for x,c in enumerate(r):
            if c: im.putpixel((x,y),used.index(c)+1)
    im.save(path,transparency=0,optimize=True)
FILES=[l[len('badminton-v2/src/assets/'):] for l in subprocess.check_output(['git','ls-tree','-r','--name-only',BASE,'badminton-v2/src/assets/nav','badminton-v2/src/assets/ranks','badminton-v2/src/assets/pixel-icons'],text=True).split() if l.endswith('.png') and 'home' not in l]
if __name__=='__main__':
    for p in FILES:
        d=os.path.join(OUT,os.path.dirname(p)); os.makedirs(d,exist_ok=True); save(make(p),os.path.join(OUT,p))
    print(len(FILES),'icons')
