from render import *
from prep import poses
from pathlib import Path
import json
data={}
ids=[11,64,179,270,311,500,598]
for name in ['v1/export_3000.ply','v2/export_12000.ply','v2/export_15000.ply','v2/export_18000.ply']:
 v=PlyData.read(name)['vertex'].data
 scores=[]
 for i in ids:
  im=cv.imread('base/images/%04d.png'%i,-1)
  m=cv.erode(im[:,:,3],np.ones((13,13),np.uint8))>245
  ref=im[:,:,:3][:,:,::-1]/255
  t=render(v,*poses[i])
  scores.append(round(float(-10*np.log10(np.mean((t[:,:,:3][m]-ref[m])**2))),3))
 print(name,scores,np.mean(scores),flush=True);data[name]=scores
json.dump(data,open('metrics.json','w'))
