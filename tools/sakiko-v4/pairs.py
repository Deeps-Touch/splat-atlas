import cv2 as cv,numpy as np,glob
from concurrent.futures import ThreadPoolExecutor
def read(p):return cv.resize(cv.imread(p,cv.IMREAD_REDUCED_COLOR_8),(96,64),interpolation=cv.INTER_AREA)
a=np.array(list(ThreadPoolExecutor(8).map(read,sorted(glob.glob('imgs/*.jpg')))))
x=a[:,6:58,18:78].astype('f')
g=np.mean(x,axis=3)
x=np.concatenate([(g-g.mean((1,2),keepdims=True)),np.abs(np.diff(g,axis=2,prepend=g[:,:,:1]))*2],axis=1).reshape(len(a),-1)
x/=np.linalg.norm(x,axis=1,keepdims=True)
sc=x@x.T
pairs=set()
for i,row in enumerate(sc):
 used=[i]
 for j in np.argsort(-row):
  if min(abs(j-k) for k in used)>7:
   pairs.add(tuple(sorted((i,j))))
   used.append(j)
   if len(used)>=4:break
open('pairs.txt','w').writelines('%04d.jpg %04d.jpg\n'%p for p in sorted(pairs))
print(len(pairs),np.percentile(np.loadtxt('quality.txt')[:,1:],[5,50,95],axis=0))
out=np.zeros((13*64,15*96,3),np.uint8)
for i in range(0,len(a),4):
 y,x=divmod(i//4,15);out[y*64:y*64+64,x*96:x*96+96]=cv.putText(a[i].copy(),str(i),(0,12),0,.37,(0,255,255),1)
cv.imwrite('all.jpg',out)
