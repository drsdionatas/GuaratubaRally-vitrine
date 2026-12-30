# Atmosfera fisica (Rayleigh + Mie + ozonio) com espalhamento multiplo aproximado
import numpy as np, math
from numba import njit, prange
Rg=6360e3; Rt=6460e3
HZ=1.55
bR=np.array([5.802e-6,13.558e-6,33.1e-6])
bMs=3.996e-6*HZ; bMe=4.44e-6*HZ
bO=np.array([0.650e-6,1.881e-6,0.085e-6])
PI=math.pi
SUN_ALT=math.radians(39.0); SUN_AZ=math.radians(66.0)
SUN=np.array([math.cos(SUN_ALT)*math.cos(SUN_AZ), math.sin(SUN_ALT), math.cos(SUN_ALT)*math.sin(SUN_AZ)])

@njit(fastmath=True,cache=True)
def dens(h):
    r=math.exp(-h/8000.); m=math.exp(-h/1200.); o=max(0.,1.-abs(h-25000.)/15000.)
    return r,m,o

@njit(fastmath=True,cache=True)
def ray_sphere(r,mu,R):
    d=r*r*(mu*mu-1.)+R*R
    if d<0: return -1.
    return -r*mu+math.sqrt(d)

@njit(fastmath=True,cache=True)
def optical(r,mu,out):
    # transmitancia ate o topo
    t=ray_sphere(r,mu,Rt); n=60; dt=t/n; a=0.;b=0.;c=0.
    for i in range(n):
        s=(i+.5)*dt; rr=math.sqrt(r*r+s*s+2*r*mu*s); h=rr-Rg
        d=dens(max(h,0.)); a+=d[0]*dt; b+=d[1]*dt; c+=d[2]*dt
    for k in range(3): out[k]=math.exp(-(bR[k]*a+bMe*b+bO[k]*c))

NTH,NTM=64,256
@njit(parallel=True,cache=True)
def build_T():
    T=np.zeros((NTH,NTM,3))
    for i in prange(NTH):
        h=(i/(NTH-1))**2*100e3
        for j in range(NTM):
            mu=-0.25+1.25*j/(NTM-1)
            r=Rg+h
            # intersecta o chao?
            if mu<0 and r*r*(mu*mu-1.)+Rg*Rg>0: continue
            optical(r,mu,T[i,j])
    return T
@njit(fastmath=True,cache=True)
def sampT(T,h,mu,out):
    x=math.sqrt(max(h,0.)/100e3)*(NTH-1); y=(mu+0.25)/1.25*(NTM-1)
    x=min(max(x,0.),NTH-1.001); y=min(max(y,0.),NTM-1.001)
    i=int(x); j=int(y); fx=x-i; fy=y-j
    for k in range(3):
        out[k]=(T[i,j,k]*(1-fy)+T[i,j+1,k]*fy)*(1-fx)+(T[i+1,j,k]*(1-fy)+T[i+1,j+1,k]*fy)*fx

NM=24
@njit(parallel=True,cache=True)
def build_MS(T,galb):
    M=np.zeros((NM,NM,3))
    for i in prange(NM):
        h=(i/(NM-1))**2*60e3+10.
        for j in range(NM):
            mus=-0.2+1.2*j/(NM-1); r=Rg+h
            sx=math.sqrt(max(0.,1-mus*mus)); L2=np.zeros(3); F=np.zeros(3); tr=np.zeros(3)
            ND=8
            for a in range(ND):
                for b in range(ND):
                    ct=1-2*(a+.5)/ND; st=math.sqrt(1-ct*ct); ph=2*PI*(b+.5)/ND
                    dx=st*math.cos(ph); dy=ct
                    hit=False
                    t=ray_sphere(r,dy,Rt)
                    dg=r*r*(dy*dy-1)+Rg*Rg
                    if dy<0 and dg>0:
                        t=-r*dy-math.sqrt(dg); hit=True
                    n=20; dt=t/n; od=np.ones(3)
                    for s in range(n):
                        q=(s+.5)*dt; px=dx*q; py=r+dy*q; pz2=(st*math.sin(ph)*q)**2
                        rr=math.sqrt(px*px+py*py+pz2); hh=max(rr-Rg,0.)
                        d=dens(hh); mu2=(px*sx+py*mus)/rr
                        sampT(T,hh,mu2,tr)
                        for k in range(3):
                            sc=bR[k]*d[0]+bMs*d[1]; ex=bR[k]*d[0]+bMe*d[1]+bO[k]*d[2]
                            st_=math.exp(-ex*dt); 
                            integ=(1-st_)/max(ex,1e-12)
                            L2[k]+=od[k]*sc*tr[k]*integ/(4*PI)/(ND*ND)
                            F[k]+=od[k]*sc*integ/(ND*ND)
                            od[k]*=st_
                    if hit:
                        for k in range(3): L2[k]+=od[k]*galb*max(mus,0.)*T[0,min(NTM-1,int((max(mus,-.24)+0.25)/1.25*(NTM-1))),k]/PI/(ND*ND)
            for k in range(3): M[i,j,k]=L2[k]/(1-F[k])
    return M
@njit(fastmath=True,cache=True)
def sampM(M,h,mu,out):
    x=math.sqrt(max(h-10.,0.)/60e3)*(NM-1); y=(mu+0.2)/1.2*(NM-1)
    x=min(max(x,0.),NM-1.001); y=min(max(y,0.),NM-1.001)
    i=int(x); j=int(y); fx=x-i; fy=y-j
    for k in range(3):
        out[k]=(M[i,j,k]*(1-fy)+M[i,j+1,k]*fy)*(1-fx)+(M[i+1,j,k]*(1-fy)+M[i+1,j+1,k]*fy)*fx

@njit(fastmath=True,cache=True)
def sky(T,M,sun,dx,dy,dz,h0,maxd,n,L,Tr):
    # radiancia espalhada ao longo do raio (irradiancia solar = 1 no topo)
    r=Rg+h0
    t=ray_sphere(r,dy,Rt)
    dg=r*r*(dy*dy-1)+Rg*Rg
    if dy<0 and dg>0:
        t=min(t,-r*dy-math.sqrt(dg))
    if maxd>0: t=min(t,maxd)
    cs=dx*sun[0]+dy*sun[1]+dz*sun[2]
    pr=3/(16*PI)*(1+cs*cs); g=0.78
    pm=3/(8*PI)*(1-g*g)*(1+cs*cs)/((2+g*g)*(1+g*g-2*g*cs)**1.5)
    tr=np.zeros(3); ms=np.zeros(3)
    for k in range(3): L[k]=0.; Tr[k]=1.
    prev=0.
    for i in range(n):
        q1=((i+1)/n)**2*t if maxd<=0 else (i+1)/n*t
        dt=q1-prev; q=prev+.5*dt; prev=q1
        px=dx*q; py=r+dy*q; pz=dz*q
        rr=math.sqrt(px*px+py*py+pz*pz); hh=max(rr-Rg,0.)
        mu=(px*sun[0]+py*sun[1]+pz*sun[2])/rr
        d=dens(hh); sampT(T,hh,mu,tr); sampM(M,hh,mu,ms)
        for k in range(3):
            sR=bR[k]*d[0]; sM=bMs*d[1]; ex=sR+bMe*d[1]+bO[k]*d[2]
            S=(sR*pr+sM*pm)*tr[k]+(sR+sM)*ms[k]
            e=math.exp(-ex*dt)
            L[k]+=Tr[k]*S*(1-e)/max(ex,1e-12)
            Tr[k]*=e
