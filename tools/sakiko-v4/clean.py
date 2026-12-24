from render import *
import sys,glob
def clean(v):
 x,y,z=xyz(v).T
 rgb=prop(v,'f_dc',3)*.282+.5
 lum=rgb.mean(1)
 stand=(y<-.81)&(abs(x)<.396)&(z>-.425)&(z<.29)
 stand|=(y<-2.93)&(abs(x)<.52)&(z>-.488)
 stand|=(y<-2.99)&(abs(x)<.46)&(z>-.61)&(lum<.22)
 stand|=(y<-.67)&(y>=-.81)&(abs(x)<.17)&(abs(z+.16)<.18)&(lum<.23)
 stand|=(y<-3.96)
 return v[~stand].copy()
if __name__=='__main__':
 path=sorted(glob.glob('v2/*.ply'))[-1];print(path)
 v=PlyData.read(path)['vertex'].data;w=clean(v)
 print(len(v),len(w))
 cv.imwrite('removed.jpg',np.hstack([composite(render(w,*view(i,0,720,350,-1.43,5.28)),[.9,.9,.9]) for i in [0,45,90,210]]))
 cv.imwrite('angle.jpg',np.hstack([composite(render(w,*view(i,-32,460,460,-.05,2.6)),[1,.15,.25]) for i in [0,62,146]]))
