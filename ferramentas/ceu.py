# Ceu e serra em alta definicao: panorama com nuvens volumetricas e a faixa da Serra do Mar
from pastas import ASSETS, TMP
import numpy as np, math, time, json
from numba import njit, prange
from nuvens import *
from serra_render import render_strip, bridge, A0,A1,E0,E1
from PIL import Image
B,D,C=make_noise();HM=np.load(TMP+'serra_h.npy')
T=build_T();M=build_MS(T,.25)
skyup=np.array([0.016,0.027,0.046]);ground=np.array([0.05,0.055,0.045]);gnd=np.array([.03,.045,.03])
t0=time.time()
W,H=4096,1024
acc=0
img,a=render(T,M,B,D,C,SUN,W*2,H*2,0.6,240,skyup,ground,1)
img=img.reshape(H,2,W,2,3).mean((1,3)); print('ceu',time.time()-t0,flush=True)
t0=time.time()
SS=3;w,h=4096,216
st,dist=render_strip(T,M,B,D,C,HM,SUN,w*SS,h*SS,skyup,gnd)
L=np.zeros(3);Tr=np.zeros(3);sky(T,M,SUN,.98,.01,-.2,5.,-1.,32,L,Tr)
bridge(st,dist,L)
st=st.reshape(h,SS,w,SS,4).mean((1,3)); print('serra',time.time()-t0,flush=True)
np.save(TMP+'sky_f.npy',img.astype(np.float32));np.save(TMP+'strip_f.npy',st.astype(np.float32))
