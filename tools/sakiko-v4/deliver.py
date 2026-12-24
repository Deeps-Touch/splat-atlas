from clean import *
from pathlib import Path
out=Path('output');out.mkdir(exist_ok=True)
v=PlyData.read('v2/export_12000.ply')['vertex'].data
w=clean(v)
x,y,z=xyz(w).T
w=w[~((y<-3.12)&(x<-.105)&(z>-.62)&(x>-.45))].copy()
keys=['x','y','z','nx','ny','nz']+[k+'_'+str(j) for k,n in [('f_dc',3),('f_rest',24),('opacity',1),('scale',3),('rot',4)] for j in range(n)]
keys[keys.index('opacity_0')]='opacity'
a=np.zeros(len(w),dtype=[(k,'f4') for k in keys])
for k in w.dtype.names:a[k]=w[k]
assert np.isfinite(a.view('f4')).all()
PlyData([PlyElement.describe(a,'vertex')],text=False,byte_order='<').write(str(out/'Sakiko.ply'))
print(len(v),len(a))
