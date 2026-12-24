from prep import *
import sys
dest=sys.argv[1]
root=Path(dest)/'images';root.mkdir(parents=True,exist_ok=True)
def make(i):
 name='%04d.png'%i
 if dest!='base' and i in [11,64,179,270,311,500,598]:return
 if not Path('mask/'+name).exists():return
 m=cv.imread('mask/'+name,0)
 if m is None or m.mean()<53 or m.mean()>235:return
 im=cv.imread('crop/%04d.jpg'%i)
 r,c,h,w,ff=poses[i]
 pts=(X[good]-c)@r.T
 uv=np.int32(pts[:,:2]/pts[:,2:]*ff+[w/2,h/2])
 v=uv[(uv[:,0]>=0)&(uv[:,0]<w)&(uv[:,1]>=0)&(uv[:,1]<h)]
 valid=np.mean(m[v[:,1],v[:,0]]>80)
 if valid<.825:print('skip',i,valid);return
 if dest!='base':
  src=cv.imdecode(np.fromfile(sorted(Path(os.environ['SRC']).glob('JPG/*.JPG'))[i],np.uint8),cv.IMREAD_REDUCED_COLOR_2|cv.IMREAD_IGNORE_ORIENTATION)
  K=np.array([[f,0,cx],[0,f,cy],[0,0,1.]])
  K[:2]*=2.6875
  new=np.array([[ff,0,w/2],[0,ff,h/2],[0,0,1.]])
  maps=cv.initUndistortRectifyMap(K,np.array([k,0.,0.,0.]),r@R[i].T,new,(w,h),cv.CV_16SC2)
  im=cv.remap(cv.GaussianBlur(src,(5,5),.83),*maps,cv.INTER_CUBIC)
  im=cv.addWeighted(im,1.22,cv.GaussianBlur(im,(5,5),1),-.22,0)
 cv.imwrite(str(root/name),np.dstack([im,m]),[cv.IMWRITE_PNG_COMPRESSION,1])
 return i
import json
selection=json.loads(Path('frames.json').read_text())
chosen=selection['first_pass'] if dest=='base' else list(poses)
ids=[i for i in ThreadPoolExecutor(5).map(make,chosen) if i is not None]
print(len(ids));export(dest,ids)

