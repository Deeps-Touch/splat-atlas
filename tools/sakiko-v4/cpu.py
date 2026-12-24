import onnxruntime as ort,hashlib,time
from prep import *

assert hashlib.md5(open('biref.onnx','rb').read()).hexdigest()=='4fab47adc4ff364be1713e97b7e66334'
o=ort.SessionOptions();o.enable_mem_pattern=False;o.intra_op_num_threads=10;o.log_severity_level=3
net=ort.InferenceSession('biref.onnx',o,providers=['CPUExecutionProvider'])
print(net.get_providers())
Path('mask').mkdir(exist_ok=True)
for l,i in enumerate(reversed(poses)):
 name='%04d'%i
 if Path('mask/'+name+'.png').exists():continue
 im=cv.imread('crop/'+name+'.jpg');h,w=im.shape[:2]
 x=cv.resize(im,(1024,1024),interpolation=cv.INTER_CUBIC)[:,:,::-1]
 x=(x.astype('f')/255-np.float32([.485,.456,.406]))/np.float32([.229,.224,.225])
 out=net.run(None,{net.get_inputs()[0].name:np.ascontiguousarray(x.transpose(2,0,1)[None])})[0].squeeze()
 mask=1/(1+np.exp(-np.clip(out,-40,40)))
 mask=cv.resize(mask,(w,h))
 cv.imwrite('mask/'+name+'.png',np.uint8(mask*255))
 print(l,i,round(mask.mean(),3),time.time())
