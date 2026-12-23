"""Repair the supplied V1s isolated head in its own coordinate system."""
import sys
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree
from convert import convert

def ramp(x, low, high):
    u=np.clip((x-low)/(high-low),0,1)
    return u*u*(3-2*u)

def repair(source,output,web):
    with source.open('rb') as stream:
        lines=[]
        while True:
            line=stream.readline()
            if not line:raise ValueError('Invalid PLY')
            lines.append(line)
            if line.strip()==b'end_header':break
        header=b''.join(lines)
        if b'element vertex 294760' not in header:raise ValueError('This preset requires the V1s isolated head')
        raw=np.fromfile(stream,dtype='<f4').reshape(294760,59)
    expected=['x','y','z']+['rot_'+str(i) for i in range(4)]+['scale_'+str(i) for i in range(3)]+['opacity','f_dc_0','f_dc_1','f_dc_2']
    assert [s.decode().strip().split()[-1] for s in lines if s.startswith(b'property ')][:14]==expected
    center=np.array([.035,-2.85,-.012])
    axes=np.array([.62,.71,.665])
    scaled=(raw[:,:3]-center)/axes
    radius=np.linalg.norm(scaled,axis=1)
    directions=scaled/np.maximum(radius[:,None],1e-6)
    x,y,z=raw[:,:3].T
    face=(1-ramp(z,-.34,-.12))*(1-ramp(abs(x-.035),.38,.53))*ramp(y,-3.22,-3.04)*(1-ramp(y,-2.27,-2.10))
    hair=np.maximum(ramp(z,.05,.32),1-ramp(y,-3.30,-3.04))*(1-ramp(y,-2.35,-1.94))
    weight=np.maximum(face,hair)*ramp(radius,.55,.76)*(1-ramp(radius,1.07,1.24))
    alpha=1/(1+np.exp(-raw[:,10].clip(-40,40)))
    adjusted=raw.copy()
    strength=weight*(.32-.14*hair)*ramp(alpha,.018,.095)
    adjusted[:,10]+=strength
    scales=np.exp(raw[:,7:10])
    minimum=np.minimum(.0015,np.sort(scales,axis=1)[:,1]*.43)
    adjusted[:,7:10]=np.log(np.maximum(scales,(minimum*weight*(1-.45*hair))[:,None]))
    crown=hair*weight*ramp(z,-.13,.24)*(1-ramp(y,-2.75,-2.36))*ramp(raw[:,11:14].mean(axis=1),-.55,.34)
    region=np.flatnonzero(crown>.01)
    neighbors=cKDTree(raw[region,:3]).query(raw[region,:3],k=48)[1]
    avg=np.median(raw[region[neighbors],11:14],axis=1)
    adjusted[region,11:14]+=(avg-raw[region,11:14])*(.26*crown[region,None])
    valid=(radius>.58)&(radius<1.14)&(alpha>.05)&(y<-2.04)
    indices=np.flatnonzero(valid)
    tree=cKDTree(directions[valid])
    count=31000
    n=np.arange(count);vertical=1-2*(n+.5)/count
    ring=np.sqrt(1-vertical**2);angle=n*np.pi*(3-np.sqrt(5))
    rays=np.stack((ring*np.cos(angle),vertical,ring*np.sin(angle)),axis=1)
    dist,near=tree.query(rays,k=32)
    near=indices[near]
    r=np.percentile(radius[near],30,axis=1)
    front=(rays[:,2]<-.34)&(rays[:,1]>-.49)&(np.abs(rays[:,0])<.77)
    rear=(rays[:,2]>.10)|(rays[:,1]<-.30)
    keep=(front|rear)&(dist[:,9]<.105)&(rays[:,1]<.94)&(r>.69)
    inward=np.where(front,.056,.073)
    position=center+rays*axes*(np.minimum(r,1.025)-inward)[:,None]
    weights=alpha[near]/(.00035+dist**2)
    rgb=np.einsum('ij,ijk->ik',weights,raw[near,11:14])/weights.sum(axis=1)[:,None]
    backing=np.zeros((count,59),dtype='<f4')
    backing[:,:3]=position;backing[:,3]=1
    backing[:,7:10]=np.log(np.where(front,.011,.014))[:,None]
    backing[:,10]=np.where(front,.68,.92);backing[:,11:14]=rgb
    result=np.concatenate((adjusted,backing[keep]))
    assert np.isfinite(result).all()
    output.parent.mkdir(parents=True,exist_ok=True)
    with output.open('wb') as stream:
        stream.write(header.replace(b'element vertex 294760',b'element vertex '+str(len(result)).encode()))
        result.tofile(stream)
    print('surface refined / backing added',np.count_nonzero(weight),keep.sum())
    convert(output,web,focus=[.035,-2.78,-.01],radius=1.18,limit=227000)

if __name__=='__main__':repair(*map(Path,sys.argv[1:4]))
