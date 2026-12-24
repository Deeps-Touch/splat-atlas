from render import *
v=PlyData.read('Sakiko.ply')['vertex'].data
x,y,z=xyz(v).T
def pose(az,el):
 r,c,h,w,f=view(az,el,550,600,-.33,1.94)
 return r,c+[0,0,.62],h,w,f
def show(v):
 pics=[]
 for az,el in [(-16,24),(-20,37),(16,24)]:
  t=render(v,*pose(az,el))
  pics.append(np.vstack([composite(t),cv.cvtColor(np.uint8(255*(1-t[:,:,3])**.5),cv.COLOR_GRAY2BGR)]))
 cv.imwrite('ghost.jpg',np.hstack(pics))
if __name__=='__main__':
 show(v[(z>.38)&(y<.2)&(abs(x)<.78)])
 for a in np.arange(-.55,.56,.05):
  k=(abs(x-a)<.025)&(abs(y+.51)<.045)&(z>.4)
  if k.any():print(round(a,2),k.sum(),np.round(np.percentile(z[k],[10,50,90]),3),np.median(v['opacity'][k]).round(2))
