from ghost import *
from repair_v42 import patch
w=patch(v)
rows=[]
for az,el in [(-16,24),(-20,37),(-35,12),(0,0),(-65,5)]:
 pics=[]
 for t in (v,w):
  r,c,h,wi,f=pose(az,el)
  s=render(t,r,c,h,wi,f)
  pics.append(composite(s)[233:465,90:495])
 rows.append(np.hstack(pics))
cv.imwrite('actual.png',np.vstack(rows))
