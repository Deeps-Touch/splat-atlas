import os
os.environ['OPENBLAS_NUM_THREADS']='1'
import numpy as np, cv2 as cv, numba as nb
from scipy.spatial.transform import Rotation
from plyfile import PlyData,PlyElement
@nb.njit(cache=True)
def draw(h,w,uv,covs,cols,op,order):
 buf=np.zeros((h,w,4),np.float32)
 for i in order:
  u,v=uv[i];a,b=covs[i,0];d=covs[i,1,1];det=a*d-b*b
  if det<=0 or op[i]<.0039:continue
  rx=3.33*np.sqrt(a);ry=3.33*np.sqrt(d)
  for y in range(max(0,int(v-ry)),min(h,int(v+ry)+1)):
   dy=y+.5-v
   for x in range(max(0,int(u-rx)),min(w,int(u+rx)+1)):
    if buf[y,x,3]>.999:continue
    dx=x+.5-u;t=-.5*(d*dx*dx-2*b*dx*dy+a*dy*dy)/det
    if t< -5.55:continue
    al=min(.99,op[i]*np.exp(t))
    if al<.00392:continue
    weight=al*(1-buf[y,x,3])
    for j in range(3):buf[y,x,j]+=weight*cols[i,j]
    buf[y,x,3]+=weight
 return buf
def prop(v,key,n):return np.stack([v[key+'_'+str(j)] for j in range(n)],1)
def xyz(v):return np.stack([v[k] for k in 'xyz'],1)
def render(v,r,c,h,w,f):
 X=xyz(v);p=(X-c)@r.T;z=p[:,2];uv=p[:,:2]/z[:,None]*f+[w/2,h/2]
 rot=Rotation.from_quat(prop(v,'rot',4),scalar_first=True).as_matrix()
 mat=(r@rot)*np.exp(prop(v,'scale',3))[:,None,:]
 J=(mat[:,:2]-p[:,:2,None]/z[:,None,None]*mat[:,2:])*f/z[:,None,None]
 cov=J@J.transpose(0,2,1)+np.eye(2)*.3
 op=1/(1+np.exp(-v['opacity']))
 rgb=.5+.28209479*prop(v,'f_dc',3)
 dr=X-c;dr/=np.linalg.norm(dr,axis=1)[:,None];x,y,t=dr.T
 sh=np.stack([-.488603*y,.488603*t,-.488603*x,1.092548*x*y,-1.092548*y*t,.315392*(3*t*t-1),-1.092548*x*t,.546274*(x*x-y*y),-.590044*y*(3*x*x-y*y),2.890611*x*y*t,-.457046*y*(5*t*t-1),.373176*t*(5*t*t-3),-.457046*x*(5*t*t-1),1.445306*t*(x*x-y*y),-.590044*x*(x*x-3*y*y)],1)
 n=sum(k.startswith('f_rest') for k in v.dtype.names)//3
 if n:rgb+=np.einsum('ijk,ik->ij',prop(v,'f_rest',3*n).reshape(-1,3,n),sh[:,:n])
 ids=np.argsort(z);ids=ids[z[ids]>.05]
 return draw(h,w,uv,cov,np.maximum(rgb,0),op,ids)
def view(az,el=0,h=760,w=540,ty=-.85,size=4.35):
 a,b=np.radians([az,el]);z=np.array([np.sin(a)*np.cos(b),np.sin(b),np.cos(a)*np.cos(b)])
 x=np.array([np.cos(a),0,-np.sin(a)])
 return np.array([x,np.cross(x,z),-z]),z*8+[0,ty,0],h,w,h*8/size
def composite(t,bg=[.17,.18,.21]):
 return np.uint8(np.clip(t[:,:,:3]+(1-t[:,:,3:])*bg,0,1)*255)[:,:,::-1]
if __name__=='__main__':
 import sys
 v=PlyData.read(sys.argv[1])['vertex'].data
 print(len(v))
 cv.imwrite('views.jpg',np.hstack([composite(render(v,*view(i,5,600,360,-1,4.7))) for i in [0,75,175,260]]))
