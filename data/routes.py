"""Clean the height maps, place gorge stops on the valley floor, and trace walkable routes over the terrain."""
import numpy as np,json,heapq,math,os
from terrain import px
from stops import S
from PIL import Image,ImageFilter
def clean(a):
    a=a.copy();b=np.asarray(Image.fromarray(a).filter(ImageFilter.MedianFilter(9)) if False else a)
    for _ in range(40):
        p=np.pad(a,3,mode='edge');n=np.median(np.stack([p[3+dy:3+dy+a.shape[0],3+dx:3+dx+a.shape[1]] for dy in(-3,0,3) for dx in(-3,0,3)]),0)
        bad=np.abs(a-n)>260
        if not bad.any(): break
        a[bad]=n[bad]
    return a
A={};O={}
for r in('khumbu','annapurna','langtang','poonhill'):
    a=np.load(r+'.npy');n=min(a.shape);A[r]=clean(a[:n,:n]);O[r]=json.load(open(r+'.json'));print(r,A[r].min(),A[r].max())
def loc(n):
    r,la,lo,p=S[n];x,y=px(la,lo);return r,x-O[r][0],y-O[r][1]
def path(r,p,q,step=2,valley=False):
    a=A[r][::step,::step];n=a.shape[0];s=(int(p[1]/step),int(p[0]/step));t=(int(q[1]/step),int(q[0]/step));cell=33.7*step
    D={s:0.};P={};h=[(0.,s)]
    while h:
        d,u=heapq.heappop(h)
        if u==t: break
        if d>D[u]: continue
        for dy in(-1,0,1):
            for dx in(-1,0,1):
                v=(u[0]+dy,u[1]+dx)
                if (dy or dx) and 0<=v[0]<n and 0<=v[1]<n:
                    l=cell*math.hypot(dx,dy);sl=(a[v]-a[u])/l;c=l*math.exp(3.5*abs(sl+.05))*(1+max(0,abs(sl)-.45)*12)
                    if valley: c=l*(1+30*max(0,(a[v]-a[u]))/l)
                    if d+c<D.get(v,1e18): D[v]=d+c;P[v]=u;heapq.heappush(h,(d+c,v))
    o=[t]
    while o[-1]!=s: o.append(P[o[-1]])
    return [((x+.5)*step,(y+.5)*step) for y,x in o[::-1]]
# Annapurna gorge: Deurali and Bamboo are known by distance down the valley from Machhapuchhre Base Camp,
# so follow the valley floor and stop at their latitude. The elevation data is patchy here, so heights are the published ones.
v=path('annapurna',loc('Machhapuchhre Base Camp')[1:],loc('Jhinu')[1:],valley=True)
fix={}
for n in('Deurali','Bamboo'):
    y0=loc(n)[2];fix[n]=min(v,key=lambda p:abs(p[1]-y0));print(n,'placed at',[round(k) for k in fix[n]],round(float(A['annapurna'][int(fix[n][1]),int(fix[n][0])])))
def xy(n): return fix.get(n) or loc(n)[1:]
def snap(n):
    if n in fix: return fix[n]
    r=S[n][0];x,y=xy(n);a=A[r];b=None
    for dy in range(-7,8):
        for dx in range(-7,8):
            X,Y=int(x)+dx,int(y)+dy;c=abs(a[Y,X]-S[n][3])+4*math.hypot(dx,dy)
            if b is None or c<b[0]: b=(c,X,Y)
    return (b[1]+.5,b[2]+.5)
R={'khumbu':['Lukla','Phakding','Namche Bazaar','Tengboche','Pangboche','Dingboche','Dughla','Lobuche','Gorak Shep','Everest Base Camp'],
'annapurna':['Ghandruk','Chhomrong','Bamboo','Deurali','Machhapuchhre Base Camp','Annapurna Base Camp'],
'langtang':['Syabrubesi','Lama Hotel','Langtang','Kyanjin Gompa','Tserko Ri'],
'poonhill':['Tikhedhunga','Ulleri','Ghorepani','Poon Hill']}
X={'khumbu':[('Gorak Shep','Kala Patthar'),('Dughla','Pheriche','Pangboche')],'annapurna':[('Chhomrong','Jhinu')],'langtang':[],'poonhill':[('Ghorepani','Tadapani','Ghandruk ')]}
out={}
for r in R:
    n=A[r].shape[0];P={k:snap(k) for l in [R[r],*X[r]] for k in l}
    def leg(l):
        o=[]
        for p,q in zip(l,l[1:]): o+=path(r,P[p],P[q])
        o=[o[0]]+[c for i,c in enumerate(o[1:]) if c!=o[i]]
        for _ in range(2): o=[o[0]]+[tuple((o[i-1][k]+2*o[i][k]+o[i+1][k])/4 for k in(0,1)) for i in range(1,len(o)-1)]+[o[-1]]
        return [[round(x/n,4),round(y/n,4)] for x,y in o[::2]+[o[-1]]]
    PK={'khumbu':[('Everest',27.9881,86.9250,8849),('Lhotse',27.9617,86.9331,8516),('Ama Dablam',27.8617,86.8614,6812)],'annapurna':[('Annapurna South',28.5186,83.8061,7219),('Machhapuchhre',28.4950,83.9492,6993)],'langtang':[('Langtang Lirung',28.2569,85.5167,7227)],'poonhill':[]}
    pk=[]
    for k,la,lo,hh in PK[r]:
        X_,Y_=px(la,lo);X_-=O[r][0];Y_-=O[r][1];w=A[r][int(Y_)-25:int(Y_)+26,int(X_)-25:int(X_)+26];j=np.unravel_index(w.argmax(),w.shape);print(k,hh,'terrain',round(float(w.max())),'moved',j[0]-25,j[1]-25);pk.append([k,round(X_/n,4),round(Y_/n,4),hh])
    out[r]={'peaks':pk,'main':leg(R[r]),'side':[leg(l) for l in X[r]],'stops':{k.strip():[round(x/n,4),round(y/n,4),S[k][3]] for k,(x,y) in P.items()},'km':round(33.7*n/1000,1)}
    s={k:(v[2],S[k if k in S else k+' '][3]) for k,v in out[r]['stops'].items()};print(r,out[r]['km'],'km',s)
    # 16-bit heights in a lossless two-channel image, resampled to 640 px, 2 m steps
    im=Image.fromarray(A[r]).resize((640,640),Image.BICUBIC).filter(ImageFilter.GaussianBlur(0)) if False else Image.fromarray(A[r]).resize((640,640),Image.LANCZOS)
    q=np.clip(np.round(np.asarray(im)/3),0,4095).astype(np.uint16);z=np.zeros((640,640,3),np.uint8);z[...,0]=q>>4;z[...,1]=(q&15)*16+8
    os.makedirs('../site/public/terrain',exist_ok=True);Image.fromarray(z).save(f'../site/public/terrain/{r}.webp',lossless=True,quality=100,method=6);np.save(r+'_clean.npy',A[r])
json.dump(out,open('../site/src/routes.json','w') if os.path.isdir('../site/src') else open('routes.json','w'),separators=(',',':'))
