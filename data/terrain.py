"""Fetch open elevation tiles for each region and write compact height maps for the site.
Heights: Terrain Tiles on AWS (Mapzen/Tilezen); SRTM and GMTED2010 courtesy of the U.S. Geological Survey."""
import math,io,json,os,urllib.request,concurrent.futures as cf
import numpy as np
from PIL import Image
H=os.path.dirname(os.path.abspath(__file__));Z=12
# lat/lon centre and half-size in degrees of longitude
REG={'khumbu':(27.845,86.795,.215),'annapurna':(28.425,83.83,.165),'langtang':(28.195,85.465,.165),'poonhill':(28.375,83.755,.105)}
def px(lat,lon):
    n=256*2**Z;return (lon+180)/360*n,(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n
def tile(x,y):
    f=f'{H}/tiles/{Z}_{x}_{y}.png'
    if not os.path.exists(f):
        os.makedirs(H+'/tiles',exist_ok=True)
        d=urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png',timeout=30).read();open(f,'wb').write(d)
    a=np.asarray(Image.open(f).convert('RGB')).astype(np.float32);return a[...,0]*256+a[...,1]+a[...,2]/256-32768
def region(name):
    la,lo,r=REG[name];cx,cy=px(la,lo);h=(r/360)*256*2**Z;x0,x1,y0,y1=int(cx-h),int(cx+h),int(cy-h),int(cy+h)
    T=[(x,y) for x in range(x0//256,x1//256+1) for y in range(y0//256,y1//256+1)]
    with cf.ThreadPoolExecutor(6) as e: D=dict(zip(T,e.map(lambda t:tile(*t),T)))
    big=np.block([[D[(x,y)] for x in range(x0//256,x1//256+1)] for y in range(y0//256,y1//256+1)])
    oy,ox=y0-y0//256*256,x0-x0//256*256;return big[oy:oy+(y1-y0),ox:ox+(x1-x0)],(x0,y0,x1-x0)
if __name__=='__main__':
    for n in REG:
        a,(x0,y0,s)=region(n);print(n,a.shape,a.min(),a.max());np.save(f'{H}/{n}.npy',a);json.dump([x0,y0,s],open(f'{H}/{n}.json','w'))
