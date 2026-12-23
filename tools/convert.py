"""Convert a native gsplat / INRIA binary PLY into browser-ready splats."""
from argparse import ArgumentParser
from pathlib import Path
import numpy as np

def convert(source, dest, focus=None, radius=0.55, limit=390000):
    with source.open('rb') as stream:
        header=[]
        for raw in stream:
            line=raw.decode('ascii').strip()
            if line=='end_header': break
            header.append(line)
        offset=stream.tell()
    if 'format binary_little_endian 1.0' not in header: raise ValueError('Expected a binary little-endian PLY')
    count=int(next(line for line in header if line.startswith('element vertex ')).split()[-1])
    names=[]
    for line in header[header.index('element vertex '+str(count))+1:]:
        if line.startswith('element '): break
        if line.startswith('property '):
            if line.split()[1] not in ['float','float32']: raise ValueError('Vertex fields must be float32')
            names.append(line.split()[-1])
    cloud=np.memmap(source,mode='r',offset=offset,dtype='<f4',shape=(count,len(names)))
    def cols(*keys):return cloud[:,[names.index(key) for key in keys]]
    def group(prefix,length):return cols(*(prefix+'_'+str(index) for index in range(length)))
    xyz=cols('x','y','z');scales=np.exp(group('scale',3).clip(-20,10));alpha=1/(1+np.exp(-cols('opacity').clip(-40,40)))
    rgb=(.5+.28209479177387814*group('f_dc',3)).clip(0,1);quat=group('rot',4);quat/=np.maximum(np.linalg.norm(quat,axis=1,keepdims=True),1e-10)
    data=np.empty(count,dtype=[('xyz','<f4',3),('scale','<f4',3),('rgba','u1',4),('rot','u1',4)])
    data['xyz']=xyz;data['scale']=scales;data['rgba']=np.rint(np.hstack([rgb,alpha])*255);data['rot']=np.rint(128+128*quat).clip(0,255)
    if not all(np.isfinite(array).all() for array in [xyz,scales,alpha,rgb,quat]):raise ValueError('Non-finite values detected')
    sizes=np.sort(scales,axis=1);score=sizes[:,1]*sizes[:,2]*alpha[:,0]**.8
    if focus is not None:
        distance=np.linalg.norm(xyz-focus,axis=1);score*=1/(1+(distance/1.65)**3);score[distance<radius]*=120
    selected=np.argsort(-score);dest.mkdir(exist_ok=True,parents=True)
    data[selected].tofile(dest/'full.splat');data[selected[:limit]].tofile(dest/'lite.splat')
    print('Full / lite:',count,min(count,limit))

if __name__=='__main__':
    parser=ArgumentParser(description=__doc__);parser.add_argument('source',type=Path);parser.add_argument('dest',type=Path)
    parser.add_argument('--focus',nargs=3,type=float);parser.add_argument('--radius',type=float,default=.55);parser.add_argument('--limit',type=int,default=390000)
    convert(**vars(parser.parse_args()))
