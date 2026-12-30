# Som do trailer: trilha, impactos, motores e mixagem, tudo sintetizado aqui. Só a narração vem de fora (voz/*.wav)
import numpy as np, json, os, sys, math
from numba import njit
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, fftconvolve, resample_poly, sosfiltfilt
SR=48000; FPS=24.; AQ=os.path.dirname(os.path.abspath(__file__))
CENAS=[('voo',125),('paz',79),('guaras',77),('farois',74),('_p1',12),('quatro',62),('roda',19),('lanternas',19),('traseira',19),('largada',68),('largada2',68),('juizo',70),('_p2',8),('topo',36),('lado',36),('crista',36),('cabine',24),('agua',36),('poeira',24),('perfil',84),('frente',60),('bigorna',72),('vem',48),('subida',72),('salto',144),('pouso',42),('mar',60),('dunas',60),('tres',84),('porta',36),('_p3',12),('titulo',108),('epilogo',120),('_fim',84)]
T0={};f=0
for n,k in CENAS: T0[n]=f/FPS; f+=k
DUR=f/FPS; N=int(DUR*SR)+SR
rng=np.random.default_rng(41)
buf=lambda:np.zeros((N,2))
db=lambda x:10**(x/20)
t_=lambda d:np.arange(int(d*SR))/SR
def put(b,x,t,g=1.,pan=0.):
    i=int(round(t*SR)); 
    if x.ndim==1:
        a=(pan+1)*math.pi/4; x=np.stack([x*math.cos(a)*1.414,x*math.sin(a)*1.414],1)
    if i<0: x=x[-i:]; i=0
    n=min(len(x),len(b)-i)
    if n>0: b[i:i+n]+=x[:n]*g
def bp(x,lo,hi,o=2):
    lo=max(lo,10); hi=min(hi,SR*.49)
    return sosfilt(butter(o,[lo,hi],'band',fs=SR,output='sos'),x,axis=0)
lp=lambda x,f,o=2:sosfilt(butter(o,min(f,SR*.49),'low',fs=SR,output='sos'),x,axis=0)
hp=lambda x,f,o=2:sosfilt(butter(o,f,'high',fs=SR,output='sos'),x,axis=0)
@njit(cache=True)
def svf(x,fc,q,modo): # filtro variável no tempo: 0 passa-baixa, 1 passa-faixa, 2 passa-alta
    y=np.zeros_like(x);a=0.;b=0.
    for i in range(len(x)):
        g=math.tan(math.pi*min(fc[i],20000.)/48000.);k=1./q;a1=1./(1.+g*(g+k));a2=g*a1;a3=g*a2
        v3=x[i]-b;v1=a1*a+a2*v3;v2=b+a2*a+a3*v3;a=2*v1-a;b=2*v2-b
        y[i]=v2 if modo==0 else v1 if modo==1 else x[i]-k*v1-v2
    return y
@njit(cache=True)
def seguidor(x,at,rl):
    y=np.zeros_like(x);e=0.;a=math.exp(-1/(at*48000.));r=math.exp(-1/(rl*48000.))
    for i in range(len(x)):
        v=abs(x[i]);e=a*e+(1-a)*v if v>e else r*e+(1-r)*v
        y[i]=e
    return y
@njit(cache=True)
def corda(n,per,brilho,dec,ex): # corda dedilhada (Karplus-Strong)
    P=int(per);fr=per-P;b=ex[:P+2].copy();y=np.zeros(n);k=0;L=P+2;ant=0.
    for i in range(n):
        j=(k-P)%L;j1=(k-P-1)%L;v=b[j]*(1-fr)+b[j1]*fr;v2=brilho*v+(1-brilho)*ant;ant=v;y[i]=v;b[k%L]=v2*dec;k=(k+1)%L
    return y
def saw(f,n,fase=None):
    ph=np.cumsum(np.broadcast_to(np.asarray(f,float),(n,))/SR)+(rng.random() if fase is None else fase)
    dt=np.broadcast_to(np.asarray(f,float),(n,))/SR;p=ph%1.;y=2*p-1
    m=p<dt;u=p/dt;y=y-np.where(m,2*u-u*u-1,0);m=p>1-dt;u=(p-1)/dt;y=y-np.where(m,u*u+2*u+1,0);return y
def sen(f,n,fase=0.): return np.sin(2*np.pi*(np.cumsum(np.broadcast_to(np.asarray(f,float),(n,))/SR)+fase))
def env(n,a,d,s=0.,r=.05):
    t=np.arange(n)/SR;e=np.where(t<a,t/max(a,1e-4),s+(1-s)*np.exp(-(t-a)/d));k=int(r*SR)
    if k<n: e[-k:]*=np.linspace(1,0,k)
    return e
# ---------- reverberação: impulso estéreo próprio
def ir(dur,claro,pre=.012,seed=1):
    r=np.random.default_rng(seed);n=int(dur*1.25*SR);t=np.arange(n)/SR;out=[]
    for c in range(2):
        w=r.normal(size=n);x=np.zeros(n)
        for lo,hi,k in ((40,250,1.15),(250,1200,1.),(1200,4000,.72),(4000,11000,.42)): x+=bp(w,lo,hi,1)*10**(-3*t/(dur*k))*(1. if hi<=4000 else claro)
        for _ in range(14): i=int((pre+r.random()*.07)*SR);x[i]+=r.choice([-1,1])*9*(1-r.random()*.6)
        x[:int(pre*SR)]=0;out.append(x)
    y=np.stack(out,1);return y/np.sqrt((y**2).sum(0).mean())
SALA=ir(1.1,.6,.008,3);HALL=ir(3.4,.5,.022,5);CAT=ir(6.0,.35,.030,7)
def rev(x,I): return np.stack([fftconvolve(x[:,c],I[:,c])[:len(x)] for c in (0,1)],1)
# ---------- percussão e impactos
def queda(f0,f1,tau,d): t=t_(d);return sen(f1+(f0-f1)*np.exp(-t/tau),len(t))
def taiko(v=1.,f=62.,d=1.1):
    t=t_(d);x=queda(f*2.1,f,.035,d)*np.exp(-t/.34)+.45*queda(f*3.4,f*1.59,.03,d)*np.exp(-t/.16);w=rng.normal(size=len(t))
    x+=lp(w,900)*np.exp(-t/.022)*1.5*v+bp(w,500,2600)*np.exp(-t/.030)*1.5*v+bp(w,1800,5200)*np.exp(-t/.010)*1.1*v;return np.tanh(x*1.6*v)*.8
def bumbo(d=.55): t=t_(d);return np.tanh((queda(165,46,.028,d)*np.exp(-t/.17)+hp(rng.normal(size=len(t)),2500)*np.exp(-t/.004)*.5)*2.)*.8
def caixa(v=1.,d=.32): t=t_(d);w=rng.normal(size=len(t));return (bp(w,900,7500)*np.exp(-t/.085)*.9+queda(320,185,.02,d)*np.exp(-t/.06)*.6)*v
def prato(d=3.2): t=t_(d);w=rng.normal(size=(len(t),2));m=sum(sen(f,len(t),rng.random())*g for f,g in ((3170,.3),(4310,.25),(5930,.2),(7420,.2)));return hp(w,3800)*np.exp(-t/.9)[:,None]*.6+(m*np.exp(-t/.5))[:,None]*.15
def metal(f=92.,d=3.): # chapa batida: parciais inarmônicos
    t=t_(d);x=np.zeros(len(t))
    for k,(r,g,tau) in enumerate(((1,1,1.2),(1.51,.8,.9),(2.27,.7,.8),(3.13,.55,.55),(4.02,.5,.42),(5.41,.4,.3),(6.88,.3,.22),(8.9,.25,.16))): x+=g*sen(f*r*(1+.002*np.exp(-t*4)),len(t),rng.random())*np.exp(-t/tau)
    return x/3
def impacto(k=1.,sub=1.,met=.6,d=5.): # impacto de cinema: soco + estalo médio (aparece no celular) + subgrave caindo + chapa + sala enorme
    t=t_(d);w=rng.normal(size=(len(t),2));at=np.exp(-t/.055)[:,None];soco=lp(w,420)*at*3.0
    est=bp(w,360,2500)*np.exp(-t/.080)[:,None]*3.6+bp(w,2300,7500)*np.exp(-t/.024)[:,None]*1.9;est=np.tanh(est*1.4)*.95
    sb=np.tanh((queda(92,33,.22,d)*np.exp(-t/.95)*1.5+queda(165,58,.05,d)*np.exp(-t/.22)*1.6)*1.7)*.85*sub;m=metal(74+rng.random()*22,d)*met;m2=metal(228+rng.random()*70,d)*np.exp(-t/.42)*met*1.15
    seco=np.tanh((soco+(sb+m*.8)[:,None])*1.2)*.85+est*.62+(m2*.55)[:,None];sala=rev(hp(soco*.4+est*.75+(m*.7+m2*.9)[:,None],140),CAT)
    return (seco+sala*.17)*k
def braam(nota,d=2.8,k=1.,abre=2600.): # metal grave de trailer
    n=int((d+1.6)*SR);t=np.arange(n)/SR;f=nota*(1-.012*np.exp(-t*7))*(1-.05*np.clip((t-d*.7)/d,0,1)**2);out=[]
    for c in range(2):
        x=np.zeros(n)
        for r,g in ((.5,.9),(1,1.),(1,1.),(1.498,.55),(2,.6),(2,.5),(3,.25)): x+=g*saw(f*r*(1+rng.normal()*.0035),n)
        x*=1+.22*np.sin(2*np.pi*27*t+c);x=svf(np.tanh(x*.42),180+abre*np.exp(-((t-.10)/.09)**2*(t<.10))*np.exp(-np.clip(t-.10,0,9)/(.55*d)),.9,0);out.append(x)
    e=np.minimum(t/.018,1)*np.where(t<d*.55,1,np.exp(-(t-d*.55)/(.33*d)));y=np.stack(out,1)*e[:,None]+(sen(nota*.5,n)*e*.55)[:,None];y=y+hp(np.tanh(y*2.6),420)*.45;return (np.tanh(y*1.3)+rev(y,HALL)*.10)*.62*k
def subida(d,f0=110,f1=880): # riser
    n=int(d*SR);t=np.arange(n)/n;w=rng.normal(size=(n,2));fc=300*(9000/300)**t;x=np.stack([svf(w[:,c].copy(),fc,1.6,1) for c in (0,1)],1)*(t**2.2)[:,None]*1.1
    g=f0*(f1/f0)**(t**1.4);s=sum(saw(g*r,n)*.2 for r in (1,1.006,1.5,2.01));tr=.55+.45*np.sin(2*np.pi*np.cumsum(4+20*t**2)/SR);return x+(lp(s,5200)*t**1.8*tr*.55)[:,None]
def vento(d,f0=500,f1=2600,pk=.5,q=1.1): # passagem de ar nos cortes
    n=int(d*SR);t=np.arange(n)/n;e=np.exp(-((t-pk)/.20)**2);w=rng.normal(size=n);x=svf(w,f0+(f1-f0)*e,q,1)*e;a=(np.clip((t-pk)*2.4,-1,1)+1)*np.pi/4;return np.stack([x*np.cos(a),x*np.sin(a)],1)*1.3
def reverso(d=1.6): return prato(d*1.6)[:int(d*SR)][::-1]*np.linspace(0,1,int(d*SR))[:,None]**1.5
# ---------- notas
mid=lambda m:440*2**((m-69)/12)
def violao(m,d,v=1.):
    f=mid(m);n=int(d*SR);P=SR/f-.5;ex=rng.uniform(-1,1,int(P)+3);ex=lp(np.concatenate([ex]*3),2600+v*2200,1)[len(ex):2*len(ex)];x=corda(n,P,.52,.9965-.0007*(f/220),ex)
    x=x*env(n,.001,9,1,.06);y=x+.8*bp(x,85,135,1)+.5*bp(x,190,240,1)+.25*bp(x,380,460,1);return lp(y,5200,1)*v*.5
def arco(m,d,v=1.,curto=True): # cordas em staccato
    f=mid(m);n=int((d+.10)*SR);t=np.arange(n)/SR;x=sum(saw(f*(1+rng.normal()*.0032),n) for _ in range(5))/3.2;x+=rng.normal(size=n)*.10*np.exp(-t/.02)
    e=np.minimum(t/.007,1)*(np.exp(-t/(d*.62)) if curto else np.minimum(1,np.exp(-(t-d)/.06)));fc=700+v*4200*np.exp(-t/(d*.8));return svf(x*e,fc,.8,0)*v*.42
def metais(ms,d,v=1.): # naipe de metais: ataque com brilho
    n=int((d+.35)*SR);t=np.arange(n)/SR;o=[]
    for c in range(2):
        x=np.zeros(n)
        for m in ms:
            f=mid(m)*(1-.02*np.exp(-t*28));x+=sum(saw(f*(1+rng.normal()*.0026),n) for _ in range(3))/3
        o.append(svf(np.tanh(x*.55),420+(900+3400*v)*np.minimum(t/.05,1)*np.exp(-t/(d*1.1)),.8,0))
    e=np.minimum(t/.022,1)*np.where(t<d,1,np.exp(-(t-d)/.09));return np.stack(o,1)*e[:,None]*v*.5
def coro(ms,d,v=1.):
    n=int((d+1.2)*SR);t=np.arange(n)/SR;o=[]
    for c in range(2):
        x=np.zeros(n)
        for m in ms: x+=sum(saw(mid(m)*(1+rng.normal()*.004)*(1+.0045*np.sin(2*np.pi*(4.6+rng.random())*t+rng.random()*6)),n) for _ in range(3))/3
        y=bp(x,560,860,1)*1.5+bp(x,980,1350,1)*.9+bp(x,2500,3100,1)*.35+lp(x,320,1)*.35;o.append(y)
    e=np.minimum(t/.28,1)*np.where(t<d,1,np.exp(-(t-d)/.38));return np.stack(o,1)*e[:,None]*v*.42
def baixo(m,d,v=1.): f=mid(m);n=int(d*SR);t=np.arange(n)/SR;x=saw(f,n)+.7*saw(f*1.004,n)+.9*sen(f,n);y=np.tanh(svf(x,260+2100*v*np.exp(-t/.09),1.2,0)*2.2);return (y*.8+bp(np.tanh(y*4),450,1700,1)*.42)*env(n,.004,d*1.2,.35,.03)*v*.5
