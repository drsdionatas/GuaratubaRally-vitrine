# Areia: pegadas com desmoronamento, ondulacao do vento, sombra do sol e oclusao ja calculadas
from pastas import ASSETS, TMP
import numpy as np, math, time
from numba import njit, prange
from PIL import Image
from atmosfera import SUN
N=1024
def specnoise(N,beta,kmin,kmax,seed):
    rng=np.random.default_rng(seed);k=np.fft.fftfreq(N)*N;kx,ky=np.meshgrid(k,k);r=np.hypot(kx,ky);r[0,0]=1
    a=np.where((r>=kmin)&(r<=kmax),r**-beta,0);f=np.fft.ifft2(np.fft.fft2(rng.normal(size=(N,N)))*a).real
    return f/f.std()
@njit(cache=True)
def stamp(h,cx,cz,ang,L,W,dep,rim,cell,heel):
    N=h.shape[0];R=int((L*1.1)/cell);ca=math.cos(ang);sa=math.sin(ang)
    ix=int(cx/cell);iz=int(cz/cell)
    for a in range(-R,R+1):
        for b in range(-R,R+1):
            x=b*cell;z=a*cell;u=(x*ca+z*sa)/(L*.5);v=(-x*sa+z*ca)/(W*.5)
            v=v/(1.-.22*math.exp(-((u+.12)/.35)**2))      # arco do pe
            r=math.sqrt(u*u+v*v)
            if r<2.2:
                d=-dep*math.exp(-(r**2.6)*1.0)*(1.+heel*u)
                d+=rim*dep*math.exp(-((r-1.32)/.24)**2)*(1.+.5*u)
                i=(iz+a)%N;j=(ix+b)%N
                h[i,j]+=d
@njit(cache=True)
def slump(h,cell,tal,it,rate):
    N=h.shape[0]
    for t in range(it):
        d=np.zeros_like(h)
        for i in range(N):
            for j in range(N):
                c=h[i,j]
                for q in range(4):
                    a=(i+(1 if q==0 else -1 if q==1 else 0))%N;b=(j+(1 if q==2 else -1 if q==3 else 0))%N
                    s=c-h[a,b]-tal*cell
                    if s>0: d[i,j]-=s*rate;d[a,b]+=s*rate
        h+=d
@njit(cache=True)
def diffuse(h,it,k):
    N=h.shape[0]
    for t in range(it):
        g=h.copy()
        for i in range(N):
            for j in range(N):
                h[i,j]=g[i,j]+k*(g[(i+1)%N,j]+g[i-1,j]+g[i,(j+1)%N]+g[i,j-1]-4*g[i,j])
@njit(cache=True)
def ripples(h,it,L0,b,q,D,ang,seed):
    # modelo de saltacao + rastejo (Nishimori & Ouchi)
    N=h.shape[0];ca=math.cos(ang);sa=math.sin(ang)
    for t in range(it):
        g=np.zeros_like(h)
        for i in range(N):
            for j in range(N):
                L=L0+b*h[i,j]
                x=j+L*ca;z=i+L*sa;a=int(math.floor(z));c=int(math.floor(x));fz=z-a;fx=x-c
                g[i,j]-=q
                g[a%N,c%N]+=q*(1-fx)*(1-fz);g[a%N,(c+1)%N]+=q*fx*(1-fz);g[(a+1)%N,c%N]+=q*(1-fx)*fz;g[(a+1)%N,(c+1)%N]+=q*fx*fz
        h+=g
        g=h.copy()
        for i in range(N):
            for j in range(N):
                h[i,j]=g[i,j]+D*((g[(i+1)%N,j]+g[i-1,j]+g[i,(j+1)%N]+g[i,j-1])/6+(g[(i+1)%N,(j+1)%N]+g[i-1,j-1]+g[(i+1)%N,j-1]+g[i-1,(j+1)%N])/12-g[i,j])
@njit(cache=True)
def bl(h,x,z):
    N=h.shape[0];i=int(math.floor(z));j=int(math.floor(x));fz=z-i;fx=x-j;i%=N;j%=N;a=(i+1)%N;b=(j+1)%N
    return (h[i,j]*(1-fx)+h[i,b]*fx)*(1-fz)+(h[a,j]*(1-fx)+h[a,b]*fx)*fz
@njit(parallel=True,cache=True)
def light(h,cell,sun):
    N=h.shape[0];sv=np.zeros((N,N),np.float32);ao=np.zeros((N,N),np.float32)
    az=math.atan2(sun[2],sun[0]);el=math.asin(sun[1])
    for i in prange(N):
        for j in range(N):
            h0=h[i,j];v=0.
            for s in range(7):          # disco solar (borda macia)
                a=az+(s-3)*.011;mx=-9.
                r=1.4
                while r<120.:
                    q=(bl(h,j+math.cos(a)*r,i+math.sin(a)*r)-h0)/(r*cell)
                    if q>mx: mx=q
                    r*=1.13;r+=.35
                e=math.atan(mx);v+=min(max((el-e)/.050+.5,0.),1.)
            sv[i,j]=v/7
            o=0.
            for s in range(12):
                a=s/12*2*math.pi+.13;mx=0.;r=1.5
                while r<70.:
                    q=(bl(h,j+math.cos(a)*r,i+math.sin(a)*r)-h0)/(r*cell)
                    if q>mx: mx=q
                    r*=1.35;r+=.5
                sn=mx/math.sqrt(1+mx*mx);o+=1-sn
            ao[i,j]=o/12
    return sv,ao
def pack(h,cell):
    sx=(np.roll(h,-1,1)-np.roll(h,1,1))/(2*cell);sz=(np.roll(h,-1,0)-np.roll(h,1,0))/(2*cell)
    return -sx,-sz
S=1.1   # escala: inclinacao +-S -> 0..255
rng=np.random.default_rng(7)
t0=time.time()
# --- 1) areia pisoteada
CELL=5.6/N
h=specnoise(N,1.9,1,40,3)*.011+specnoise(N,1.2,8,120,4)*.0022
for r in range(16):
    for k in range(44):
        stamp(h,rng.random()*5.6,rng.random()*5.6,rng.random()*6.283,rng.uniform(.20,.40),rng.uniform(.13,.27),rng.uniform(.012,.060)*(1.15 if r>9 else .9),rng.uniform(.18,.5),CELL,rng.uniform(-.35,.35))
    slump(h,CELL,.60,16,.17);diffuse(h,5 if r<9 else 3 if r<14 else 2,.14)
    h+=specnoise(N,1.5,6,90,100+r)*.0011
h+=specnoise(N,.55,60,420,9)*.00060+specnoise(N,1.1,20,140,19)*.0011
slump(h,CELL,.66,8,.17)
sv1,ao1=light(h,CELL,SUN);nx1,nz1=pack(h,CELL);h1=h.copy()
print('pisoteada',time.time()-t0,h.std(),np.abs(nx1).mean(),sv1.mean(),ao1.mean(),flush=True)
# --- 2) ondulacoes de vento
C2=4.2/N
g=specnoise(256,.4,1,100,12)*.0004
g=g.astype(np.float64)*100
# simula em 512 para rapidez (unidade: celulas)
h=(specnoise(512,.3,2,200,12)*.12).astype(np.float64)
ripples(h,520,6.2,1.0,.42,.62,math.radians(118),1)
h=h-h.mean();print('ripple std',h.std())
from scipy.ndimage import zoom
h=np.tile(h,(2,2));h=zoom(h,2,order=3,mode='grid-wrap')[512:512+N,512:512+N] if False else None
h=(specnoise(512,.3,2,200,12)*.12).astype(np.float64);ripples(h,520,6.2,1.0,.42,.62,math.radians(118),1);h-=h.mean()
F=np.fft.fft2(h);G=np.zeros((N,N),complex);m=256
G[:m,:m]=F[:m,:m];G[:m,-m:]=F[:m,-m:];G[-m:,:m]=F[-m:,:m];G[-m:,-m:]=F[-m:,-m:]
h=np.fft.ifft2(G).real*4;h=h/h.std()*.0031
amp=np.clip(.75+specnoise(N,2.2,1,7,31)*.33,.18,1.25);h=h*amp+specnoise(N,1.8,1,24,33)*.0035+specnoise(N,.5,70,420,35)*.00042
sv2,ao2=light(h,C2,SUN);nx2,nz2=pack(h,C2)
print('vento',time.time()-t0,h.std(),np.abs(nx2).mean(),sv2.mean(),ao2.mean(),flush=True)
def e(a): return np.clip((a/S*.5+.5)*255+.5,0,255).astype(np.uint8)
def u(a): return np.clip(a*255+.5,0,255).astype(np.uint8)
Image.fromarray(np.dstack([e(nx1),e(nz1),u(ao1)])).save(ASSETS+'areia1.jpg',quality=84,subsampling=0,optimize=True)
Image.fromarray(np.dstack([e(nx2),e(nz2),u(ao2)])).save(ASSETS+'areia2.jpg',quality=84,subsampling=0,optimize=True)
gr=specnoise(N,.35,30,500,51)*.10+specnoise(N,1.4,2,60,52)*.10+.5
Image.fromarray(np.dstack([u(sv1),u(sv2),u(gr)])).save(ASSETS+'areias.jpg',quality=84,subsampling=0,optimize=True)
# previa iluminada
def shade(nx,nz,sv,ao):
    n=1/np.sqrt(1+nx**2+nz**2);nl=np.clip((nx*SUN[0]+SUN[1]+nz*SUN[2])*n,0,1)
    c=np.array([.56,.455,.325])/math.pi*(nl[...,None]*sv[...,None]*np.array([.904,.796,.648])+ao[...,None]*np.array([.10,.13,.18]))
    x=c*6.;return (np.clip(x*(1+x*.12)/(1+x*.75),0,1)**(1/2.2)*255).astype(np.uint8)
Image.fromarray(np.hstack([shade(nx1,nz1,sv1,ao1),shade(nx2,nz2,sv2,ao2)])).save(TMP+'areia_prev.png')
import os
for f in ('areia1.jpg','areia2.jpg','areias.jpg'): print(f,os.path.getsize(ASSETS+f)//1024,'KB')
