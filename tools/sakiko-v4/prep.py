import numpy as np,cv2 as cv,os
from pathlib import Path
from scipy.spatial.transform import Rotation
from concurrent.futures import ThreadPoolExecutor
cv.setNumThreads(1)
a=np.load('geom.npz');globals().update(a)
f,cx,cy,k=intr
def region(X):
 x,y,z=X.T
 return (abs(x)<1.18)&(y<1.08)&(y>-3.72)&(abs(z)<1.16)&((x*x+z*z>.23**2)|(y>-.85))
good=region(X)&(tr>=3)&(err<1.7)
def export(dest,ids):
 root=Path(dest);sp=root/'sparse/0';sp.mkdir(parents=True,exist_ok=True)
 with open(sp/'cameras.txt','w') as ca,open(sp/'images.txt','w') as im:
  for i in sorted(ids):
   r,c,h,w,ff=poses[i];q=Rotation.from_matrix(r).as_quat(scalar_first=True)
   print(i+1,'PINHOLE',w,h,ff,ff,w/2,h/2,file=ca)
   print(i+1,*q,*(-r@c),i+1,'%04d.png'%i,file=im);print(file=im)
 with open(sp/'points3D.txt','w') as pt:
  for j in np.flatnonzero(good):print(j+1,*X[j],*col[j],err[j],file=pt)
def choose():
 G=X[good][::8]
 scores=[];coords=[]
 for i,(r,c) in enumerate(zip(R,C)):
  v=(G-c)@r.T;uv=v[:,:2]/v[:,2:]*f
  cover=(abs(uv[:,0])<755)&(abs(uv[:,1])<504)
  if cover.mean()<.44 or np.linalg.norm(c)>10 or 367<=i<=431:continue
  center=np.median(uv[cover],0)
  scores.append((i,cover.mean()**.55*min(1,5.4/np.linalg.norm(c))))
  coords.append(np.r_[c/np.linalg.norm(c),center[1]/1100,np.linalg.norm(c)/25])
 coords=np.array(coords);ds=np.ones(len(coords))*5;sel=[]
 for j in range(235):
  l=np.argmax(ds*np.array(scores)[:,1]**1.7);sel.append(scores[l][0]);ds=np.minimum(ds,np.linalg.norm(coords-coords[l],axis=1))
 return sel
def crop(i):
 r,c=R[i],C[i];v=(X[good][::6]-c)@r.T;uv=v[:,:2]/v[:,2:]*f
 u=uv[(abs(uv[:,0])<760)&(abs(uv[:,1])<510)]
 x,y=(np.percentile(u,[.1,99.9],axis=0).mean(0))
 x=np.clip(x,-230,230);y=np.clip(y,-110,110)
 z=np.array([x,y,f]);z/=np.linalg.norm(z);xx=np.cross([0,1,0],z);xx/=np.linalg.norm(xx)
 m=np.array([xx,np.cross(z,xx),z]);vv=v@m.T;uu=vv[:,:2]/vv[:,2:]*f
 w=int(np.clip(np.percentile(abs(uu[:,0]),99.9)+50,215,740-abs(x))//2*4)
 h=int(min(500-abs(y),np.percentile(abs(uu[:,1]),99.9)+35)//2*4)
 scale=min(1.45,1024/max(h,w));w=round(w*scale/2)*2;h=round(h*scale/2)*2
 ff=f*scale
 K=np.array([[f,0,cx],[0,f,cy],[0,0,1.]])
 new=np.array([[ff,0,w/2],[0,ff,h/2],[0,0,1.]])
 maps=cv.initUndistortRectifyMap(K,np.array([k,0.,0.,0.]),m,new,(w,h),cv.CV_16SC2)
 src=cv.imread('imgs/%04d.jpg'%i)
 dst=cv.remap(src,*maps,cv.INTER_CUBIC)
 cv.imwrite('crop/%04d.jpg'%i,dst,[1,98])
 return m@r,c,h,w,ff
poses={}
if __name__=='__main__':
 Path('crop').mkdir(exist_ok=True);import json;ids=json.loads(Path("frames.json").read_text())["candidates"][:235];print(ids[:30],good.sum())
 poses=dict(zip(ids,ThreadPoolExecutor(6).map(crop,ids)));np.save('poses.npy',poses)
 Path('smoke/images').mkdir(parents=True,exist_ok=True)
 for i in ids[:16]:cv.imwrite('smoke/images/%04d.png'%i,cv.imread('crop/%04d.jpg'%i))
 export('smoke',ids[:16])
else:poses=np.load('poses.npy',allow_pickle=True).item()

