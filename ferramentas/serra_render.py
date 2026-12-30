import numpy as np, math, time
from numba import njit, prange
from nuvens import *
from serra import NX,NZ,CELL,X0
from PIL import Image
A0,A1=math.radians(-200.),math.radians(16.); E0,E1=math.radians(-0.25),math.radians(11.14)
@njit(fastmath=True,cache=True)
def bicub(H,fx,fz):
    ni,nj=H.shape
    fx=min(max(fx,1.),nj-3.);fz=min(max(fz,1.),ni-3.)
    j=int(fx);i=int(fz);u=fx-j;v=fz-i
    def w(t): return (((-.5*t+1)*t-.5)*t, (1.5*t-2.5)*t*t+1, ((-1.5*t+2)*t+.5)*t, (.5*t-.5)*t*t)
    a=w(u);b=w(v);r=0.
    for p in range(4):
        q=0.
        for k in range(4): q+=a[k]*H[i-1+p,j-1+k]
        r+=b[p]*q
    return r
@njit(fastmath=True,cache=True)
def bilh(H,fx,fz):
    ni,nj=H.shape
    fx=min(max(fx,0.),nj-1.001);fz=min(max(fz,0.),ni-1.001)
    j=int(fx);i=int(fz);u=fx-j;v=fz-i
    return (H[i,j]*(1-u)+H[i,j+1]*u)*(1-v)+(H[i+1,j]*(1-u)+H[i+1,j+1]*u)*v
@njit(fastmath=True,cache=True)
def extra(x,z):
    h=0.
    d=(x-6750)**2/(560.**2)+(z+60)**2/(360.**2); h=max(h,215*math.exp(-d))
    d=(x-7700)**2/(640.**2)+(z+900)**2/(520.**2); h=max(h,265*math.exp(-d))
    d=(x-9300)**2/(900.**2)+(z+1900)**2/(700.**2); h=max(h,190*math.exp(-d))
    d=(x-5200)**2/(420.**2)+(z+2300)**2/(420.**2); h=max(h,120*math.exp(-d))
    return h
@njit(fastmath=True,cache=True)
def ground(H,C,x,z,fine):
    if z>150.: 
        e=extra(x,z); return e if e>4. else -50.
    h=bicub(H,(x/.64-X0)/CELL,(z/.64+(NZ-1)*CELL)/CELL) if fine else bilh(H,(x/.64-X0)/CELL,(z/.64+(NZ-1)*CELL)/CELL)
    h=max(h*0.60-6.,2.)
    h=max(h,extra(x,z))
    if fine and h>12.:
        h+=ss(12.,120.,h)*((bil(C,x/2600.,z/2600.)-.5)*46+(bil(C,x/700.+.3,z/700.)-.5)*17+(bil(C,x/190.+.3,z/190.)-.5)*6)
    return h
@njit(fastmath=True,cache=True)
def build_h(x,z,o):
    # predios de Caioba/Matinhos: altura (0 = nenhum); o = cor/ id
    if x<4300. or x>5900. or z>-40. or z<-460.: return 0.
    i=math.floor(x/46.);j=math.floor(z/46.)
    r=h3(int(i),int(j),3,77)
    dens_=.66 if z>-260. else .42
    if r>dens_: return 0.
    w=.30+.16*h3(int(i),int(j),4,77);d=.28+.18*h3(int(i),int(j),5,77)
    fx=x/46.-i-.5;fz=z/46.-j-.5
    if abs(fx)>w or abs(fz)>d: return 0.
    hh=14.+58.*h3(int(i),int(j),6,77)**1.6*(1. if z>-330 else .55)
    o[0]=h3(int(i),int(j),7,77);o[1]=fx/w;o[2]=fz/d
    return hh
@njit(parallel=True,fastmath=True,cache=True)
def render_strip(T,M,B,D,C,H,sun,W,HH,skyup,gnd):
    out=np.zeros((HH,W,4),np.float32); dist=np.zeros((HH,W),np.float32)
    for i in prange(W):
        L=np.zeros(3);Tr=np.zeros(3);o=np.zeros(3);Lh=np.zeros(3);Th=np.zeros(3)
        az=A0+(A1-A0)*(i+.5)/W; ca=math.cos(az);sa=math.sin(az)
        sky(T,M,sun,ca*.99996,.009,sa*.99996,5.,-1.,32,Lh,Th)
        tprev=1500.
        for j in range(HH):            # de baixo para cima
            el=E0+(E1-E0)*(j+.5)/HH; dy=math.sin(el);ce=math.cos(el)
            dx=ce*ca;dz=ce*sa
            t=tprev; hit=0; tp=t
            while t<52000.:
                x=dx*t;z=dz*t;y=6.+dy*t+t*t/(2*Rg)
                if z<200. or x>4500.:
                    g=ground(H,C,x,z,False)
                    if y<g+70.: g=ground(H,C,x,z,True)
                    b=build_h(x,z,o)
                    if b>0. and y<g+b: hit=2;break
                    if y<g: hit=1;break
                    if x>4200. and x<6000. and z>-520. and z<40.: st=5.
                    else: st=max(14.,min((y-g)*.55,240.),t*.0012)
                else: st=60.
                tp=t; t+=st
            if hit==0: 
                tprev=min(t,52000.)*.0+tprev
                continue
            a=tp;b_=t
            for k in range(9):
                m=.5*(a+b_);x=dx*m;z=dz*m;y=6.+dy*m+m*m/(2*Rg);g=ground(H,C,x,z,True)
                if hit==2:
                    bb=build_h(x,z,o); inside=(bb>0. and y<g+bb)
                else: inside=y<g
                if inside: b_=m
                else: a=m
            t=b_; tprev=max(1500.,t-300.)
            x=dx*t;z=dz*t;y=6.+dy*t+t*t/(2*Rg)
            if hit==1:
                e=max(26.,t*.0016)
                g=ground(H,C,x,z,True)
                nx=-(ground(H,C,x+e,z,True)-ground(H,C,x-e,z,True))/(2*e);nz=-(ground(H,C,x,z+e,True)-ground(H,C,x,z-e,True))/(2*e)
                ii=int(x/11.);jj=int(z/11.)
                jn=.34*ss(26000.,5000.,t)
                nx+=(h3(ii,jj,1,5)-.5)*jn;nz+=(h3(ii,jj,2,5)-.5)*jn
                n=1/math.sqrt(1+nx*nx+nz*nz);nx*=n;nz*=n;ny=n
                slope=1-ny
                v=bil(C,x/1900.,z/1900.);v2=bil(C,x/420.+.2,z/420.);v3=h3(ii,jj,3,5)
                k=.62+.5*v2+.42*(v3-.5)
                r_=(.030+.026*v)*k;g_=(.058+.030*v)*k;b2=(.019+.009*v)*k
                rk=ss(.34,.52,slope)*ss(.52,.68,v2)
                r_=r_*(1-rk)+.17*rk;g_=g_*(1-rk)+.155*rk;b2=b2*(1-rk)+.13*rk
                hi=ss(880.,1180.,g)*.55
                r_=r_*(1-hi)+.085*hi;g_=g_*(1-hi)+.098*hi;b2=b2*(1-hi)+.04*hi
                if g<9.: r_=.05;g_=.075;b2=.035
                sh=1.
                q=t*.004+30.
                while q<9000.:
                    px=x+sun[0]*q;pz=z+sun[2]*q;py=y+sun[1]*q+8.
                    if py>1500.: break
                    gg=ground(H,C,px,pz,False)
                    if py<gg: sh=0.;break
                    q+=max(40.,(py-gg)*.7)
                hb=bilh(H,(x-X0)/CELL,(z+(NZ-1)*CELL)/CELL)*.56
                r8=430.
                av=.25*(ground(H,C,x+r8,z,False)+ground(H,C,x-r8,z,False)+ground(H,C,x,z+r8,False)+ground(H,C,x,z-r8,False))
                ao=min(max(1.-(av-g)/420.,.35),1.15)
            else:
                g=ground(H,C,x,z,True);bb=build_h(x,z,o)
                top=(y>g+bb-3.); r1=o[0]
                if top: nx=0.;ny=1.;nz=0.
                elif abs(o[1])>abs(o[2]): nx=1. if o[1]>0 else -1.;ny=0.;nz=0.
                else: nx=0.;ny=0.;nz=1. if o[2]>0 else -1.
                if top: r1=.1
                w=(.62+.25*r1)*(.45 if top else 1.)
                r_=w;g_=w*(.97-.06*(r1>.7));b2=w*(.92-.15*(r1>.7))
                fl=math.sin((y-g)*2.094);wn=.55+.45*(h3(int(x/3.5),int(y/3.),int(z/3.5),9)>.42)
                if not top:
                    r_*=wn*1.35;g_*=wn*1.38;b2*=wn*1.45
                sh=1.;ao=.55+.45*min((y-g)/25.,1.)
            nl=max(nx*sun[0]+ny*sun[1]+nz*sun[2],0.)*sh
            up=.5+.5*ny
            sky(T,M,sun,dx,dy,dz,5.,t,26,L,Tr)
            Es0=.90*nl;Es1=.796*nl;Es2=.648*nl
            c0=r_/PI*(Es0+ao*(skyup[0]*up+gnd[0]*(1-up)*.5)*PI*1.25)
            c1=g_/PI*(Es1+ao*(skyup[1]*up+gnd[1]*(1-up)*.5)*PI*1.25)
            c2=b2/PI*(Es2+ao*(skyup[2]*up+gnd[2]*(1-up)*.5)*PI*1.25)
            c0=c0*Tr[0]+L[0];c1=c1*Tr[1]+L[1];c2=c2*Tr[2]+L[2]
            # nevoa baixa da manha
            ym=.5*(6.+y); od=t*.75e-5*(math.exp(-max(y,0.)/260.)+math.exp(-ym/260.))*.9
            f=1-math.exp(-od)
            c0=c0*(1-f)+Lh[0]*f;c1=c1*(1-f)+Lh[1]*f;c2=c2*(1-f)+Lh[2]*f
            # nuvens na frente dos picos
            if dy>.02:
                t0=ray_sphere(Rg+5.,dy,Rg+H0);t1=min(ray_sphere(Rg+5.,dy,Rg+H1),t)
                if t0<t1:
                    n=max(8,min(70,int((t1-t0)/90.)));dt=(t1-t0)/n;TT=1.;k0=0.;k1=0.;k2=0.
                    cs=dx*sun[0]+dy*sun[1]+dz*sun[2]
                    p1=hg(cs,.62)*.72+hg(cs,-.18)*.28;p2=hg(cs,.31)*.72+hg(cs,-.09)*.28;p3=1/(4*PI)
                    for m in range(n):
                        q=t0+dt*(m+h3(i,j,m,2));px=dx*q;pz=dz*q;h=dy*q+q*q/(2*Rg)+5.
                        v=density(B,D,C,px,h,pz,True)
                        if v>0.:
                            od=0.;sl=60.;qq=0.
                            for l in range(8):
                                qq+=sl*.5;od+=density(B,D,C,px+sun[0]*qq,h+sun[1]*qq,pz+sun[2]*qq,l<3)*.03*sl;qq+=sl*.5;sl*=1.45
                            ph=(math.exp(-od)*p1+math.exp(-od*.38)*p2*.62+math.exp(-od*.13)*p3*.62)*2.15*(1.-.55*math.exp(-12.*v))
                            a_=math.exp(-v*.03*dt);wv=TT*(1-a_)
                            k0+=wv*(.955*ph+skyup[0]*1.1);k1+=wv*(.905*ph+skyup[1]*1.1);k2+=wv*(.825*ph+skyup[2]*1.1);TT*=a_
                    if TT<.999:
                        dm=.5*(t0+t1);sky(T,M,sun,dx,dy,dz,5.,dm,12,L,Tr);A=1-TT
                        c0=c0*TT+k0*Tr[0]+L[0]*A;c1=c1*TT+k1*Tr[1]+L[1]*A;c2=c2*TT+k2*Tr[2]+L[2]*A
            out[j,i,0]=c0;out[j,i,1]=c1;out[j,i,2]=c2;out[j,i,3]=1.;dist[j,i]=t
    return out,dist
def bridge(img,dist,Lhor):
    # Ponte de Guaratuba: 1.244 m, trecho estaiado de 320 m, dois mastros com 12 pares de estais cada
    HH,W,_=img.shape
    P0=np.array([2500.,-1750.]);P1=np.array([3560.,-1100.]);L=1244.;u=(P1-P0)/np.linalg.norm(P1-P0)
    cov=np.zeros((HH,W));colr=np.zeros((HH,W,3))
    def proj(s,h):
        p=P0+u*s;d=math.hypot(*p);a=math.atan2(p[1],p[0]);e=math.atan2(h-6.-d*d/(2*Rg),d)
        return (a-A0)/(A1-A0)*W,(e-E0)/(E1-E0)*HH,d
    def seg(a,b,w,c,op=1.):
        x0,y0,d0=proj(*a);x1,y1,d1=proj(*b);pw=w/((d0+d1)/2)/(E1-E0)*HH
        n=int(max(abs(x1-x0),abs(y1-y0))*2)+2
        for k in range(n):
            f=k/(n-1);x=x0+(x1-x0)*f;y=y0+(y1-y0)*f;r=pw/2+.5
            for yy in range(int(y-r-1),int(y+r+2)):
                for xx in range(int(x-r-1),int(x+r+2)):
                    if 0<=xx<W and 0<=yy<HH:
                        q=max(abs(xx+.5-x),abs(yy+.5-y));cv=min(max(pw/2+.5-q,0),min(1,pw))*op
                        if cv>cov[yy,xx]: cov[yy,xx]=cv;colr[yy,xx]=c
    conc=np.array([.150,.140,.122]);dark=np.array([.060,.066,.072]);cab=np.array([.235,.225,.205])
    H_=19.;mid=L*.52
    for s in np.arange(20,L,40.):
        if abs(s-mid)>165: seg((s,0),(s,H_),3.2,dark)
    seg((0,H_),(L,H_),3.4,conc)
    for m in (mid-82,mid+82):
        seg((m,0),(m,H_+44),4.6,conc)
        for k in range(12):
            for sg in (-1,1):
                seg((m,H_+41-k*1.9),(m+sg*(77-k*5.9),H_+1),1.25,cab,.75)
    a=cov[...,None]
    D_=2900.
    m=((dist==0)|(dist>D_))
    f=1-math.exp(-D_*2.0e-5)
    c=colr*(1-f)+Lhor*f
    a=a*m[...,None]
    img[...,:3]=img[...,:3]*(1-a)+c*a
    img[...,3:]=img[...,3:]*(1-a)+a
