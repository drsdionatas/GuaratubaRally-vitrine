# Grava ceu.jpg e serra.jpg e calcula a luz ambiente (ambiente.png e os coeficientes LUZ.sh de js/render.js)
from pastas import ASSETS, TMP
import numpy as np, math, json
from numba import njit, prange
from PIL import Image
from atmosfera import SUN,PI
A0,A1=math.radians(-200.),math.radians(16.); E0,E1=math.radians(-0.25),math.radians(11.14)
K=0.32
sky=np.load(TMP+'sky_f.npy');st=np.load(TMP+'strip_f.npy')
def enc(L): return (np.clip(L/K,0,1)**(1/2.2)*255+0.5)
rng=np.random.default_rng(1)
s8=np.clip(enc(sky)+rng.random(sky.shape)*.8-.4,0,255).astype(np.uint8)
Image.fromarray(s8[::-1]).save(ASSETS+'ceu.jpg',quality=86,subsampling=0,optimize=True)
# faixa da serra: cor (topo) + mascara (base)
a=st[...,3:];rgb=np.where(a>1e-3,st[...,:3]/np.maximum(a,1e-3),0)
# dilata a cor para cima (evita franja)
h,w,_=rgb.shape
for x in range(w):
    col=a[:,x,0]>1e-3
    ys=np.where(col)[0]
    if len(ys): rgb[ys[-1]+1:,x]=rgb[ys[-1],x]
    else: rgb[:,x]=np.nan
bad=np.isnan(rgb[:,:,0]).any(0)
good=np.where(~bad)[0]
for x in np.where(bad)[0]: rgb[:,x]=rgb[:,good[np.argmin(abs(good-x))]]
out=np.zeros((h*2,w,3),np.uint8)
out[:h]=enc(rgb[::-1]).astype(np.uint8); out[h:]=(np.clip(a[::-1],0,1)*255).astype(np.uint8)
Image.fromarray(out).save(ASSETS+'serra.jpg',quality=88,subsampling=0,optimize=True)
# mapa de ambiente 256x128 esfera completa
W,H=256,128
E=np.zeros((H,W,3))
Es=np.array([.904,.796,.648]);skE=np.array([.10,.15,.22])
sandL=np.array([.56,.455,.325])/PI*(Es*math.sin(math.radians(39))+skE)
greenL=np.array([.10,.12,.05])/PI*(Es*.6+skE)
from scipy.ndimage import uniform_filter
hor=sky[2:14].mean(0)
for j in range(H):
    el=(j+.5)/H*PI-PI/2
    for i in range(W):
        az=(i+.5)/W*2*PI
        if el>0:
            y0=int((max(el-PI/H/2,0)/(PI/2))**.6*1024);y1=max(y0+1,int(((el+PI/H/2)/(PI/2))**.6*1024));y1=min(y1,1024);y0=min(y0,1023)
            c=sky[y0:y1,i*16:(i+1)*16].mean((0,1))
            aa=az if az<=A1 else az-2*PI
            if A0<=aa<=A1 and el<E1:
                u=int((aa-A0)/(A1-A0)*w);v0=int(max((el-PI/H/2-E0)/(E1-E0),0)*h);v1=min(int((el+PI/H/2-E0)/(E1-E0)*h)+1,h)
                s=st[v0:v1,max(u-10,0):u+10].mean((0,1)) if v1>v0 else np.zeros(4)
                c=c*(1-s[3])+s[:3]
        else:
            z=math.sin(az)*math.cos(el)
            f=min(max((z+.02)/.10+.5,0),1); f=f*f*(3-2*f)
            up=-math.sin(el)
            r=(1-up)**5*.85+.03
            sea=np.array([.010,.030,.036])+hor[i*16:(i+1)*16].mean(0)*r
            gr=sandL*(1-math.exp(-up*9))+hor[i*16:(i+1)*16].mean(0)*math.exp(-up*9)*.7+greenL*0
            c=gr*(1-f)+sea*f
        E[j,i]=c
@njit(parallel=True,fastmath=True)
def pre(E,rough):
    H,W,_=E.shape;out=np.zeros_like(E);a2=max(rough,.02)**4
    D=np.zeros((H,W,3));om=np.zeros(H)
    for j in range(H):
        el=(j+.5)/H*math.pi-math.pi/2;om[j]=math.cos(el)
        for i in range(W):
            az=(i+.5)/W*2*math.pi;D[j,i,0]=math.cos(el)*math.cos(az);D[j,i,1]=math.sin(el);D[j,i,2]=math.cos(el)*math.sin(az)
    for j in prange(H):
        for i in range(W):
            r0,r1,r2=D[j,i,0],D[j,i,1],D[j,i,2];s=0.;a=0.;b=0.;c=0.
            for y in range(H):
                for x in range(W):
                    d=r0*D[y,x,0]+r1*D[y,x,1]+r2*D[y,x,2]
                    if d<=0: continue
                    nh2=.5+.5*d
                    q=nh2*(a2-1)+1; wt=a2/(q*q)*d*om[y]
                    s+=wt;a+=wt*E[y,x,0];b+=wt*E[y,x,1];c+=wt*E[y,x,2]
            out[j,i,0]=a/s;out[j,i,1]=b/s;out[j,i,2]=c/s
    return out
levels=[0,.2,.35,.5,.7,1.0]
atlas=np.zeros((H*len(levels),W,3))
for k,r in enumerate(levels): atlas[k*H:(k+1)*H]=(E if r==0 else pre(E,r))
Image.fromarray(enc(atlas).astype(np.uint8)).save(ASSETS+'ambiente.png',optimize=True)
# SH
j,i=np.mgrid[0:H,0:W];el=(j+.5)/H*PI-PI/2;az=(i+.5)/W*2*PI
x=np.cos(el)*np.cos(az);y=np.sin(el);z=np.cos(el)*np.sin(az);dw=np.cos(el)*(PI/H)*(2*PI/W)
Y=[0.282095*np.ones_like(x),0.488603*y,0.488603*z,0.488603*x,1.092548*x*y,1.092548*y*z,0.315392*(3*z*z-1),1.092548*x*z,0.546274*(x*x-y*y)]
Al=[PI,2*PI/3,2*PI/3,2*PI/3,PI/4,PI/4,PI/4,PI/4,PI/4]
sh=[[float((E[...,c]*Y[k]*dw).sum()*Al[k]/PI) for c in range(3)] for k in range(9)]
json.dump(dict(sh=sh,sun=SUN.tolist(),sunE=Es.tolist(),K=K),open(TMP+'luz.json','w'))
print(json.dumps(np.round(np.array(sh),5).tolist()))
print('up irr/pi',[sum(sh[k][c]*[0.282095,0.488603,0,0,0,0,-.315392,0,-.546274][k] for k in range(9)) for c in range(3)])
import os
for f in os.listdir(ASSETS): print(f,os.path.getsize(ASSETS+f)//1024,'KB')
