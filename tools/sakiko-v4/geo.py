import pycolmap as c,numpy as np,cv2 as cv
r=c.Reconstruction('global/0');cam=r.cameras[1];print(cam)
ims=sorted(r.images.values(),key=lambda i:i.name)
P=np.array([i.cam_from_world().matrix() for i in ims]);R=P[:,:,:3];C=-(R.transpose(0,2,1)@P[:,:,3:])[:,:,0]
marks={0:(220,131),13:(238,158),21:(214,154),31:(215,137),52:(222,151),66:(262,105),256:(232,194),699:(293,159)}
A=[];b=[]
for i,m in marks.items():
 v=R[i].T@np.r_[cam.cam_from_img(np.array(m)*3.2),1];l=np.eye(3)-np.outer(v,v)/(v@v); A.extend(l);b.extend(l@C[i])
O=np.linalg.lstsq(A,b,rcond=None)[0]
def unit(x):return x/np.linalg.norm(x)
up=unit(-R[[0,13,21,31,256],1].mean(0));z=unit(C[0]-O);x=unit(np.cross(up,z));z=np.cross(x,up)
B=np.array([x,up,z]).T;scale=np.linalg.norm(C[0]-O)*64/(cam.params[0]/3.2)
print(O,scale)
pts=list(r.points3D.values());X=(np.array([p.xyz for p in pts])-O)@B/scale;col=np.array([p.color for p in pts]);err=np.array([p.error for p in pts]);tr=np.array([p.track.length() for p in pts])
R=R@B;C=(C-O)@B/scale
np.savez('geom',X=X,col=col,err=err,tr=tr,R=R,C=C,intr=cam.params)
print(C[list(marks)],np.percentile(np.linalg.norm(C,axis=1),[1,50,99]))
out=np.zeros((720,1440,3),np.uint8)
for k,(a,b) in enumerate([(0,1),(2,1),(0,2)]):
 for p,rgb in zip(X,col):
  if np.max(abs(p))<3 and abs(p[a])<1.43:cv.circle(out,(int(240+480*k+p[a]*159),int(240-p[b]*159)),1,rgb[::-1].tolist(),-1)
 for i in range(-1,3):cv.line(out,(480*k,240+159*i),(480*k+479,240+159*i),(80,80,80))
cv.imwrite('cloud.jpg',out)
