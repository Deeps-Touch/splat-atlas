"""Local sub-surface patch for the original Y-up Sakiko V4.1 PLY only."""
from pathlib import Path
import sys,hashlib
import numpy as np
from plyfile import PlyData, PlyElement
from scipy.spatial.transform import Rotation
from scipy.ndimage import gaussian_filter
from scipy.interpolate import RegularGridInterpolator
from scipy.spatial import cKDTree

def patch(v):
    if len(v)!=333403: raise ValueError('Expected Sakiko V4.1 (333403 points)')
    xyz=np.stack([v[k] for k in 'xyz'],1)
    x,y,z=xyz.T
    rgb=.5+.28209479*np.stack([v['f_dc_'+str(i)] for i in range(3)],1)
    # Face mid-plane follows the ridge of the nose. Estimate the left cheek
    # envelope from warm points, rejecting points deep inside the shell.
    axis=-.046
    m=(x>-.03)&(x<.49)&(y>-.89)&(y<-.23)&(z>.43)&(rgb[:,0]-rgb[:,2]>.09)&(v['opacity']>-3)
    tree=cKDTree(xyz[m,:2])
    xs=np.arange(.0,.531,.01);ys=np.arange(-.84,-.259,.01)
    u,b=np.meshgrid(xs,ys,indexing='ij')
    _,ii=tree.query(np.c_[u.ravel(),b.ravel()],k=14)
    depth=np.percentile(z[m][ii],72,axis=1).reshape(u.shape)
    depth=gaussian_filter(depth,2)
    # Compensate for the small yaw of the head; recess the layer under skin.
    surf=RegularGridInterpolator((xs,ys),depth)
    a,b=np.mgrid[.024:.496:.009,-.813:-.286:.009]
    e=((a-.182)/.211)**2+((b+.593)/.207)**2
    ok=e<1
    a,b,e=a[ok],b[ok],e[ok]
    def height(a,b): return surf((a,b))+.079*a-.128
    d=height(a,b)
    dx=(height(a+.005,b)-height(a-.005,b))/.01
    dy=(height(a,b+.005)-height(a,b-.005))/.01
    def unit(p):return p/np.linalg.norm(p,axis=1,keepdims=True)
    normal=unit(np.c_[dx,-dy,np.ones_like(a)])
    tangent=unit(np.c_[np.ones_like(a),np.zeros_like(a),-dx])
    rot=Rotation.from_matrix(np.stack([tangent,np.cross(normal,tangent),normal],2))
    # Robust left-cheek colour; exclude makeup lines and highlights.
    skin=m&(rgb[:,0]>.61)&(rgb[:,0]<.96)&(rgb[:,1]>.36)&(rgb[:,1]<.78)&(rgb[:,2]>.29)&(rgb[:,2]<.73)&(y<-.405)&(y>-.71)
    _,ci=cKDTree(xyz[skin,:2]).query(np.c_[a,b],k=32)
    color=np.median(rgb[skin][ci],axis=1)
    color=.62*color+.38*np.array([.805,.579,.482])
    color*=np.clip(.84+.50*(b+.52),.66,.86)[:,None]
    p=np.zeros(len(a),v.dtype)
    for k,q in zip('xyz',[2*axis-a,b,d]):p[k]=q
    for j,q in enumerate(rot.as_quat(scalar_first=True).T):p['rot_'+str(j)]=q
    for j,s in enumerate([.012,.012,.004]):
        p['scale_'+str(j)]=np.log(s)
        p['f_dc_'+str(j)]=(color[:,j]-.5)/.28209479
    alpha=.40*np.clip((1-e)/.92,.0001,1)**2
    p['opacity']=np.log(alpha/(1-alpha))
    return np.concatenate([v,p])
if __name__=='__main__':
    src,dest=map(Path,sys.argv[1:3])
    if src.resolve()==dest.resolve() or dest.exists():raise FileExistsError(dest)
    if hashlib.sha256(src.read_bytes()).hexdigest()!='e1023bc2891fd8c9f34bf81875d3c55b0866adca5a33bbd5f6303b0501db905d':raise ValueError('Use unmodified Sakiko V4.1 PLY')
    v=PlyData.read(str(src))['vertex'].data
    w=patch(v)
    assert w[:len(v)].tobytes()==v.tobytes()
    PlyData([PlyElement.describe(w,'vertex')],text=False,byte_order='<').write(str(dest))
    print(len(v),len(w))
