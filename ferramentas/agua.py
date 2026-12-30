# Agua: microondas (espectro direcional) e rede de espuma
from pastas import ASSETS, TMP
import numpy as np, math
from numba import njit, prange
from PIL import Image
rng=np.random.default_rng(3)
# --- microondas (espectro direcional) : tile 512, inclinacoes
N=512
k=np.fft.fftfreq(N)*N;kx,kz=np.meshgrid(k,k);r=np.hypot(kx,kz);r[0,0]=1
th=np.arctan2(kz,kx);w=math.radians(-105)
D=.35+.65*np.maximum(np.cos(th-w),0)**2
P=np.where((r>=3)&(r<=170),r**-1.62*np.exp(-(3.2/r)**2)*D,0)
f=np.fft.fft2(rng.normal(size=(N,N)))*P
nx=np.fft.ifft2(f*1j*kx).real;nz=np.fft.ifft2(f*1j*kz).real;h=np.fft.ifft2(f).real
s=np.sqrt((nx**2+nz**2).mean());nx/=s;nz/=s;h/=h.std()
e=lambda a:np.clip((a/3.2*.5+.5)*255+.5,0,255).astype(np.uint8)
Image.fromarray(np.dstack([e(nx),e(nz),e(h)])).save(ASSETS+'ondas.jpg',quality=85,subsampling=0,optimize=True)
# --- espuma: rede de bolhas (Voronoi F2-F1) em varias escalas, com deformacao
N=1024
@njit(parallel=True,cache=True)
def vor(N,C,seed,wx,wz):
    np.random.seed(seed);P=np.empty((C,C,2))
    for i in range(C):
        for j in range(C): P[i,j,0]=np.random.random();P[i,j,1]=np.random.random()
    o=np.zeros((N,N))
    for y in prange(N):
        for x in range(N):
            px=(x/N*C+wx[y,x]*C)%C;py=(y/N*C+wz[y,x]*C)%C;ix=int(px);iy=int(py);a=9.;b=9.
            for q in range(-2,3):
                for p in range(-2,3):
                    jx=ix+p;jy=iy+q;dx=jx+P[jy%C,jx%C,0]-px;dy=jy+P[jy%C,jx%C,1]-py;d=dx*dx+dy*dy
                    if d<a: b=a;a=d
                    elif d<b: b=d
            o[y,x]=math.sqrt(b)-math.sqrt(a)
    return o
def sn(beta,kmin,kmax,seed):
    rg=np.random.default_rng(seed);k=np.fft.fftfreq(N)*N;kx,ky=np.meshgrid(k,k);r=np.hypot(kx,ky);r[0,0]=1
    a=np.where((r>=kmin)&(r<=kmax),r**-beta,0);f=np.fft.ifft2(np.fft.fft2(rg.normal(size=(N,N)))*a).real;return f/f.std()
wx=sn(1.9,1,40,1)*.018+sn(1.2,20,120,5)*.0016;wz=sn(1.9,1,40,2)*.018+sn(1.2,20,120,6)*.0016
z=np.zeros((N,N))
v1=vor(N,9,1,wx,wz);v2=vor(N,22,2,wx,wz);v3=vor(N,60,3,wx*.7,wz*.7);v4=vor(N,150,4,wx*.5,wz*.5)
edge=lambda v,w:np.exp(-(v/w)**1.15)
n1=np.clip(sn(1.7,1,30,8)*.5+.5,0,1);n2=np.clip(sn(1.5,2,60,9)*.5+.5,0,1)
F=np.maximum.reduce([edge(v1,.17)*.97*(.55+.45*n1),edge(v2,.21)*.86*(.35+.65*n2),edge(v3,.30)*.66*(.3+.7*n1),edge(v4,.42)*.52])
F=F*.86+.14*np.clip(sn(1.0,8,300,10)*.28+.5,0,1)
r=F.argsort(axis=None).argsort().reshape(N,N)/(N*N-1.)   # equaliza: limiar = fracao coberta
r=.72*r+.28*(F-F.min())/(F.max()-F.min())
Image.fromarray((r*255).astype(np.uint8)).save(ASSETS+'espuma.jpg',quality=84,optimize=True)
pv=[np.clip((r-(1-a))/.14,0,1) for a in (.18,.4,.7)]
Image.fromarray((np.hstack(pv+[ (nx[:,:]*.2+.5).clip(0,1).repeat(2,0).repeat(2,1)])*255).astype(np.uint8)).resize((2048,512)).save(TMP+'agua_prev.png')
import os
for f in ('ondas.jpg','espuma.jpg'): print(f,os.path.getsize(ASSETS+f)//1024,'KB')
