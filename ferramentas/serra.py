# Serra do Mar: relevo por erosao fluvial (stream power) + render por ray marching
from pastas import ASSETS, TMP
import numpy as np, math, time
from numba import njit, prange
from nuvens import *
NX,NZ=1500,760; CELL=66.0          # ~99 x 50 km
X0=-NX*CELL/2; 
def fbm2(shape,scale,octs,seed,ridged=False,gain=.5):
    rng=np.random.default_rng(seed); from scipy.ndimage import zoom
    out=np.zeros(shape); amp=1.
    for o in range(octs):
        n0=max(2,int(shape[0]/scale*2**o)+3); n1=max(2,int(shape[1]/scale*2**o)+3)
        g=rng.random((n0,n1)); z=zoom(g,(shape[0]/(n0-2),shape[1]/(n1-2)),order=3)[:shape[0],:shape[1]]
        if ridged: z=1-np.abs(2*z-1)
        out+=amp*z; amp*=gain
    return out
@njit(cache=True)
def fastscape(h,U,K,m,dt,it,cell,kd):
    ni,nj=h.shape; n=ni*nj
    rec=np.zeros(n,np.int64); dist=np.zeros(n); 
    di=np.array([-1,-1,-1,0,0,1,1,1]);dj=np.array([-1,0,1,-1,1,-1,0,1])
    for t in range(it):
        hf=h.ravel()
        for i in range(ni):
            for j in range(nj):
                p=i*nj+j; best=0.; rec[p]=p; dist[p]=cell
                if i==ni-1: continue     # borda do mar (nivel de base)
                for k in range(8):
                    a=i+di[k];b=j+dj[k]
                    if a<0 or a>=ni or b<0 or b>=nj: continue
                    L=cell*(1.41421356 if di[k]!=0 and dj[k]!=0 else 1.)
                    s=(hf[p]-hf[a*nj+b])/L
                    if s>best: best=s;rec[p]=a*nj+b;dist[p]=L
        # pilha (ordem topologica)
        nd=np.zeros(n+1,np.int64)
        for p in range(n):
            if rec[p]!=p: nd[rec[p]+1]+=1
        for p in range(n): nd[p+1]+=nd[p]
        don=np.zeros(n,np.int64);w=np.zeros(n,np.int64)
        for p in range(n):
            r=rec[p]
            if r!=p: don[nd[r]+w[r]]=p;w[r]+=1
        st=np.zeros(n,np.int64);c=0;tmp=np.zeros(n,np.int64)
        for p in range(n):
            if rec[p]==p:
                tp=0;tmp[0]=p;tp=1
                while tp>0:
                    tp-=1;q=tmp[tp];st[c]=q;c+=1
                    for k in range(nd[q],nd[q+1]): tmp[tp]=don[k];tp+=1
        A=np.full(n,cell*cell)
        for c in range(n-1,-1,-1):
            p=st[c]
            if rec[p]!=p: A[rec[p]]+=A[p]
        for c in range(n):
            p=st[c];r=rec[p]
            if r==p: continue
            hf[p]+=U.ravel()[p]*dt
            f=K*dt*A[p]**m/dist[p]
            hf[p]=(hf[p]+f*hf[r])/(1+f)
        h=hf.reshape(ni,nj)
        # difusao de encosta
        h2=h.copy();f=kd*dt/(cell*cell)
        for i in range(1,ni-1):
            for j in range(1,nj-1):
                h2[i,j]=h[i,j]+f*(h[i-1,j]+h[i+1,j]+h[i,j-1]+h[i,j+1]-4*h[i,j])
        h=h2
    return h
def ssn(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def build():
    z=-(NZ-1-np.arange(NZ))[:,None]*CELL   # linha 0 = interior, ultima = costa
    x=(X0+np.arange(NX)*CELL)[None,:]
    d=-z
    w1=fbm2((NZ,NX),260,4,5)*1.0; w1=(w1-w1.mean())*5200
    w2=fbm2((NZ,NX),200,4,8); w2=(w2-w2.mean())*3000
    dd=d+w1
    env=ssn(12500,24000,dd)*1.0
    # Serra da Prata: macico proximo, a frente-esquerda
    px,pz=x+w2,d+w1*.45
    u=np.clip(((px-6500)*13500+(pz-10800)*3500)/(13500**2+3500**2),0,1)
    dist=np.sqrt((px-6500-u*13500)**2+(pz-10800-u*3500)**2)
    prata=np.exp(-(dist/2700)**2)*1.25
    # macico ao sul (atras-esquerda)
    u=np.clip(((px+26000)*13000+(pz-15500)*-2500)/(13000**2+2500**2),0,1)
    dist2=np.sqrt((px+26000-u*13000)**2+(pz-15500+u*2500)**2)
    sul=np.exp(-(dist2/3400)**2)*1.0
    # morros isolados na planicie
    rng=np.random.default_rng(4); hills=np.zeros_like(w1)
    for k in range(26):
        hx=rng.uniform(-30000,22000);hd=rng.uniform(5200,12000);s=rng.uniform(350,950);a=rng.uniform(.10,.33)
        hills+=a*np.exp(-(((x+w2*.12-hx)/s/1.35)**2+((d+w1*.05-hd)/s)**2))
    U=np.maximum(np.maximum(env,prata),np.maximum(sul,hills))+.0015
    rg=np.random.default_rng(2)
    h=U*60+rg.random((NZ,NX))*8
    h[-1,:]=0
    t0=time.time()
    h=fastscape(h.astype(np.float64),U*60.0,2.1,0.44,1.0,170,CELL,900.)
    print('erosao',time.time()-t0,h.max())
    return h,U
if __name__=='__main__':
    h,U=build()
    print(h.max(),np.percentile(h,[50,90,99]))
    np.save(TMP+'serra_h.npy',h)
    from PIL import Image
    gx=np.gradient(h,axis=1)/CELL;gz=np.gradient(h,axis=0)/CELL
    s=np.clip((-gx*.3+1*.6+gz*.75)/np.sqrt(1+gx**2+gz**2),0,1)
    Image.fromarray((np.clip(s,0,1)*255).astype(np.uint8)).save(TMP+'serra_shade.png')
