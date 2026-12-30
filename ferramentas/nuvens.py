# Nuvens volumetricas (cumulus) + cirrus, renderizadas em panorama
import numpy as np, math, time, sys
from numba import njit, prange
from atmosfera import *

@njit(cache=True)
def h3(i,j,k,s):
    n=(i*374761393+j*668265263+k*2147483647*3+s*1274126177)&0xffffffff
    n=((n^(n>>13))*1274126177)&0xffffffff
    n=((n^(n>>16))*2246822519)&0xffffffff
    return ((n^(n>>15))&0xffffff)/16777216.0
@njit(parallel=True,cache=True)
def worley(N,C,seed):
    V=np.zeros((N,N,N),np.float32)
    for x in prange(N):
        for y in range(N):
            for z in range(N):
                px=x/N*C; py=y/N*C; pz=z/N*C
                ix=int(px);iy=int(py);iz=int(pz); m=9.
                for a in range(-1,2):
                    for b in range(-1,2):
                        for c in range(-1,2):
                            jx=ix+a;jy=iy+b;jz=iz+c
                            wx=jx%C;wy=jy%C;wz=jz%C
                            qx=jx+h3(wx,wy,wz,seed)-px;qy=jy+h3(wx,wy,wz,seed+1)-py;qz=jz+h3(wx,wy,wz,seed+2)-pz
                            d=qx*qx+qy*qy+qz*qz
                            if d<m: m=d
                V[x,y,z]=1.-min(1.,math.sqrt(m))
    return V
@njit(cache=True)
def grad(i,j,k,s,x,y,z):
    h=int(h3(i,j,k,s)*12)
    u=x if h<8 else y
    v=y if h<4 else (x if (h==12 or h==14) else z)
    return (u if h&1==0 else -u)+(v if h&2==0 else -v)
@njit(parallel=True,cache=True)
def perlin(N,C,seed):
    V=np.zeros((N,N,N),np.float32)
    for x in prange(N):
        for y in range(N):
            for z in range(N):
                px=x/N*C; py=y/N*C; pz=z/N*C
                i=int(px);j=int(py);k=int(pz); fx=px-i;fy=py-j;fz=pz-k
                u=fx*fx*fx*(fx*(fx*6-15)+10);v=fy*fy*fy*(fy*(fy*6-15)+10);w=fz*fz*fz*(fz*(fz*6-15)+10)
                r=0.
                for a in range(2):
                    for b in range(2):
                        for c in range(2):
                            g=grad((i+a)%C,(j+b)%C,(k+c)%C,seed,fx-a,fy-b,fz-c)
                            r+=g*(u if a else 1-u)*(v if b else 1-v)*(w if c else 1-w)
                V[x,y,z]=r
    return V
def make_noise():
    N=128
    p=sum(perlin(N,4*2**o,11+o)*0.5**o for o in range(5)); p=(p-p.min())/(p.max()-p.min())
    w=worley(N,6,3)*.625+worley(N,12,7)*.25+worley(N,24,9)*.125
    w=(w-w.min())/(w.max()-w.min())
    pw=np.clip((p-(1-w)*0.62)/(1-(1-w)*0.62),0,1)
    base=np.clip(pw*0.55+w*0.45,0,1).astype(np.float32); base=(base-base.min())/(base.max()-base.min())
    det=worley(64,8,21)*.625+worley(64,16,23)*.25+worley(64,32,25)*.125
    det=((det-det.min())/(det.max()-det.min())).astype(np.float32)
    # ruido 2D para cobertura
    M=512
    cov=sum(perlin(128,3*2**o,41+o)[:,:,7*(o+1)]*0.55**o for o in range(5)); cov=(cov-cov.min())/(cov.max()-cov.min())
    return base,det,cov.astype(np.float32)

@njit(fastmath=True,cache=True)
def tri(V,x,y,z):
    N=V.shape[0]; x*=N;y*=N;z*=N
    i=math.floor(x);j=math.floor(y);k=math.floor(z);fx=x-i;fy=y-j;fz=z-k
    i=int(i)%N;j=int(j)%N;k=int(k)%N;a=(i+1)%N;b=(j+1)%N;c=(k+1)%N
    return ((V[i,j,k]*(1-fz)+V[i,j,c]*fz)*(1-fy)+(V[i,b,k]*(1-fz)+V[i,b,c]*fz)*fy)*(1-fx)+((V[a,j,k]*(1-fz)+V[a,j,c]*fz)*(1-fy)+(V[a,b,k]*(1-fz)+V[a,b,c]*fz)*fy)*fx
@njit(fastmath=True,cache=True)
def bil(V,x,y):
    N=V.shape[0]; x*=N;y*=N
    i=math.floor(x);j=math.floor(y);fx=x-i;fy=y-j
    i=int(i)%N;j=int(j)%N;a=(i+1)%N;b=(j+1)%N
    return (V[i,j]*(1-fy)+V[i,b]*fy)*(1-fx)+(V[a,j]*(1-fy)+V[a,b]*fy)*fx
@njit(fastmath=True,cache=True)
def ss(a,b,x):
    t=min(max((x-a)/(b-a),0.),1.); return t*t*(3-2*t)

H0=1350.; H1=3400.
@njit(fastmath=True,cache=True)
def density(B,D,C,x,h,z,det):
    # x,z metros; h altura em metros
    if h<H0 or h>H1: return 0.
    dist=math.sqrt(x*x+z*z)
    land=ss(3000.,-16000.,z)           # mais nuvem sobre a serra (z negativo = terra)
    cov=bil(C,x/31000.+.13,z/31000.+.37)*0.62+bil(C,x/9500.+.61,z/9500.+.07)*0.38
    near=ss(4500.,15000.,dist)
    c=cov+(-0.30+0.115*land)*1.0-0.22*(1-near)
    if c<=0.30: return 0.
    c=min((c-0.30)/0.34,1.)
    top=H0+(500.+1500.*c*(0.55+0.45*land))
    hn=(h-H0)/(top-H0)
    if hn>=1.: return 0.
    prof=ss(0.,.09,hn)*(1.-hn)**0.55
    b=tri(B,x/5200.,h/5200.+.2,z/5200.)
    d=b*0.62+0.38*tri(B,x/1900.+.3,h/1900.,z/1900.+.7)
    v=d-(1.-c*0.80*prof-0.13*prof)
    if v<=0.: return 0.
    if det:
        e=tri(D,x/640.,h/640.,z/640.)*.65+.35*tri(D,x/210.,h/210.,z/210.)
        v=v-0.17*(1.-e)*(1.-min(v*3.2,1.)) 
        if v<=0.: return 0.
    return min(v*5.,1.)

@njit(fastmath=True,cache=True)
def hg(c,g): return (1-g*g)/(4*PI*(1+g*g-2*g*c)**1.5)

@njit(parallel=True,fastmath=True,cache=True)
def render(T,M,B,D,C,sun,W,H,exp_el,steps,skyup,ground,seed):
    out=np.zeros((H,W,3),np.float32); alpha=np.zeros((H,W),np.float32)
    for j in prange(H):
        L=np.zeros(3);Tr=np.zeros(3);tr=np.zeros(3);L2=np.zeros(3);T2=np.zeros(3)
        el=((j+.5)/H)**(1./exp_el)*PI/2
        se=math.sin(el);ce=math.cos(el)
        for i in range(W):
            az=(i+.5)/W*2*PI
            dx=ce*math.cos(az);dz=ce*math.sin(az);dy=se
            sky(T,M,sun,dx,dy,dz,5.,-1.,32,L,Tr)
            cs=dx*sun[0]+dy*sun[1]+dz*sun[2]
            col0=L[0];col1=L[1];col2=L[2]
            # cirrus
            tc=ray_sphere(Rg+5.,dy,Rg+8600.)
            if dy>0.03:
                x=dx*tc;z=dz*tc
                wx=x*.82+z*.57; wz=-x*.57+z*.82
                q1=bil(C,wx/52000.+.2,wz/52000.+.5)
                n1=bil(C,wx/30000.+q1*.35,wz/7000.+q1*.9)
                n2=bil(C,wx/12000.+q1*.6+.4,wz/2300.+q1*1.3)
                n3=bil(C,wx/3800.+q1*.8,wz/700.+q1*1.1)
                ci=ss(.55,.92,q1*.42+n1*.44+n2*.2)*(.45+.55*n2)*(.62+.38*n3)
                ci*=ss(.03,.16,dy)*.42
                pc=(hg(cs,.72)*.55+hg(cs,-.1)*.45)
                for k in range(3):
                    s=0.955*pc*2.3*[0.97,0.93,0.87][k]+skyup[k]*.9
                    if k==0: col0=col0*(1-ci)+s*ci
                    elif k==1: col1=col1*(1-ci)+s*ci
                    else: col2=col2*(1-ci)+s*ci
            # cumulus
            if dy>0.004:
                t0=ray_sphere(Rg+5.,dy,Rg+H0); t1=ray_sphere(Rg+5.,dy,Rg+H1)
                t1=min(t1,t0+26000.)
                if t0<95000.:
                    n=steps; dt=(t1-t0)/n
                    jt=h3(i,j,5,seed)
                    t=t0+dt*jt; TT=1.; c0=0.;c1=0.;c2=0.; wd=0.;ws=0.
                    p1=hg(cs,.62)*.72+hg(cs,-.18)*.28; p2=hg(cs,.31)*.72+hg(cs,-.09)*.28; p3=1/(4*PI)
                    while t<t1 and TT>.01:
                        x=dx*t;z=dz*t;h=dy*t+t*t*ce*ce/(2*Rg)+5.
                        v=density(B,D,C,x,h,z,True)
                        if v>0.:
                            sg=v*0.030
                            # luz ate o sol
                            od=0.; sl=60.
                            q=0.
                            for l in range(9):
                                q+=sl*.5
                                od+=density(B,D,C,x+sun[0]*q,h+sun[1]*q,z+sun[2]*q,l<4)*0.030*sl
                                q+=sl*.5; sl*=1.45
                            hn=min(max((h-H0)/1400.,0.),1.)
                            mst=.80
                            e1=math.exp(-od);e2=math.exp(-od*.38);e3=math.exp(-od*.13)
                            ph=(e1*p1+e2*p2*.62*1.+e3*p3*.62)*2.15
                            pw=1.-.55*math.exp(-2.*v*6.) 
                            stp=dt; a=math.exp(-sg*stp)
                            amb=.40+.60*hn
                            g=(1-hn)*.42
                            S0=.955*ph*pw+(skyup[0]*amb+ground[0]*g)*1.35
                            S1=.905*ph*pw+(skyup[1]*amb+ground[1]*g)*1.35
                            S2=.825*ph*pw+(skyup[2]*amb+ground[2]*g)*1.35
                            w=TT*(1-a)
                            c0+=w*S0;c1+=w*S1;c2+=w*S2; wd+=w*t;ws+=w; TT*=a
                        t+=dt
                    if ws>0.:
                        dm=wd/ws
                        sky(T,M,sun,dx,dy,dz,5.,dm,14,L2,T2)
                        A=1-TT
                        col0=col0*TT+c0*T2[0]+L2[0]*A
                        col1=col1*TT+c1*T2[1]+L2[1]*A
                        col2=col2*TT+c2*T2[2]+L2[2]*A
                        alpha[j,i]=A
            out[j,i,0]=col0;out[j,i,1]=col1;out[j,i,2]=col2
    return out,alpha
def aces(x):
    a=x*(2.51*x+.03);b=x*(2.43*x+.59)+.14
    return np.clip(a/b,0,1)
