"""Rabbit silhouettes for the crowd in the strip on Home, 30 x 36.
Run: python badminton-v2/scripts/pixel-icons/home-strip/build_crowd.py"""
from PIL import Image, ImageDraw
import math, os
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','..','src','assets','home-strip')
def ell(m,cx,cy,rx,ry,a=0):
    c,s=math.cos(math.radians(a)),math.sin(math.radians(a))
    for y in range(36):
        for x in range(30):
            dx,dy=x-cx,y-cy
            if ((dx*c+dy*s)/rx)**2+((-dx*s+dy*c)/ry)**2<=1: m[x,y]=1
# each: ears as (x, y, half width, half height, angle), then extra parts
V={'up':[(10.5,7,2.7,7.2,-8),(18.5,7,2.7,7.2,8)],
   'flop':[(10.5,7,2.7,7.2,-6),(18.5,9.5,2.6,4.5,10),(21.5,8.2,4.2,2.4,35)],
   'tilt':[(14,7,2.7,7.2,8),(21.5,8.5,2.8,7,38)],
   'cheer':[(10.5,7,2.7,7.2,-14),(18.5,7,2.7,7.2,14),(3.5,22,2.3,5.5,-18),(25.5,22,2.3,5.5,18)]}
for name,parts in V.items():
    m={}
    for p in parts: ell(m,*p)
    ell(m,14.5,18,7.6,6.4); ell(m,9.5,19.8,3.6,3.6); ell(m,19.5,19.8,3.6,3.6)          # head and cheeks
    ell(m,14.5,33,9.6,9.2)                                                               # shoulders
    for col,c in (('front','6F3E87'),('back','3F3B5F')):
        im=Image.new('RGBA',(30,36))
        for (x,y) in m: im.putpixel((x,y),tuple(int(c[i:i+2],16) for i in(0,2,4))+(255,))
        im.save(os.path.join(OUT,f'crowd-{col}-{name}.png'))
