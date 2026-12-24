import os,cv2 as cv,numpy as np,pycolmap as c
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
cv.setNumThreads(1)
a=sorted(Path(os.environ['SRC']).glob('JPG/*.JPG'))
Path('imgs').mkdir(exist_ok=True)
def make(t):
 i,p=t
 im=cv.imdecode(np.fromfile(p,np.uint8),cv.IMREAD_REDUCED_COLOR_4|cv.IMREAD_IGNORE_ORIENTATION)
 im=cv.resize(im,(1536,1024),interpolation=cv.INTER_AREA)
 cv.imwrite('imgs/%04d.jpg'%i,im,[1,96])
 g=cv.cvtColor(im[180:840,480:1056],cv.COLOR_BGR2GRAY)
 return [i,g.mean(),cv.Laplacian(g,cv.CV_32F).var(),(g>=253).mean()]
with ThreadPoolExecutor(8) as pool: np.savetxt('quality.txt',list(pool.map(make,enumerate(a))),fmt='%.5f')
e=c.FeatureExtractionOptions(num_threads=12);e.sift.max_num_features=3500
c.extract_features('db.db','imgs',camera_mode=c.CameraMode.SINGLE,reader_options=c.ImageReaderOptions(camera_model='SIMPLE_RADIAL',camera_params='1500,768,512,0'),extraction_options=e)
c.match_sequential('db.db',pairing_options=c.SequentialPairingOptions(overlap=6,quadratic_overlap=False))
