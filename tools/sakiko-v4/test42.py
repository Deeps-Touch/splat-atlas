from ghost import *
from repair_v42 import patch
w=patch(v)
def cheek(t):
 X,Y,Z=xyz(t).T
 return t[(Z>.38)&(Y<.2)&(abs(X)<.78)]
rows=[]
for az,el in [(-16,24),(-20,37),(-40,15),(0,0),(-62,5)]:
 pics=[]
 for t in (v,w):
  r,c,h,wi,f=pose(az,el)
  s=render(cheek(t),r,c,h,wi,f)
  pt=(np.array([-.295,-.528,.685])-c)@r.T
  u,b=np.rint(pt[:2]/pt[2]*f+[wi/2,h/2]).astype(int)
  alpha=s[b-23:b+23,u-23:u+23,3]
  print(az,el,len(t),alpha.mean(),alpha.min())
  pics.append(composite(s)[201:480,55:537])
 rows.append(np.hstack(pics))
cv.imwrite('ab.png',np.vstack(rows))
