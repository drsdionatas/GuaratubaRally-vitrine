from som import *
B=.5 # tempo da batida (120 bpm)
MUS=buf();MSEC=buf();HIT=buf();AMB=buf();MOT=buf();VOZ=buf();EXTRA=buf()
s16=B/4
# ============ 1. praia calma: violão sozinho, em fá maior (tema próprio)
def dedilha(t0,barras,g=1.,ralenta=False):
    ac=[(41,57,60,64,67),(38,57,60,65,69),(43,58,62,65,69),(36,58,60,64,67)];mel=[(1.5,72),(2.5,74),(3.5,69),(5.5,72),(6.5,70),(9.5,69),(11.,67),(13.5,70),(14.5,67)]
    q=.36
    for b in range(barras):
        a=ac[b%4];pat=[(0,0),(1,2),(1.5,3),(2,1),(2.5,4),(3,0),(3.5,2)]
        for (p,i) in pat:
            t=t0+(b*4+p)*q
            if ralenta: t=t0+((b*4+p)*q)*(1+.0)
            put(MSEC,violao(a[i],2.2,.62 if i else .80),t+rng.normal()*.006,g*.75,(-.18 if i%2 else .14))
    for p,m in mel:
        if p<barras*4: put(MSEC,violao(m,2.4,.9),t0+p*q+rng.normal()*.006,g*.95,.05)
dedilha(.55,8,.80)
# fita parando quando os faróis aparecem
i0=int((T0['_p1']-1.15)*SR);i1=int(T0['_p1']*SR);seg=MSEC[i0:i1].copy();n=len(seg);u=np.linspace(0,1,n);pos=(u-.5*u*u)*n
for c in (0,1): MSEC[i0:i1,c]=np.interp(pos,np.arange(n),seg[:,c])*(1-u**3)
MSEC[i1:]=0
# ronco crescente sob os faróis
d=T0['_p1']-T0['farois'];n=int(d*SR);t=np.arange(n)/n;r=np.stack([lp(rng.normal(size=n),95)*6 for _ in (0,1)],1)*(t**2)[:,None]*.55+(sen(38+10*t,n)*t**2*.55)[:,None];put(HIT,r,T0['farois'],.9)
put(HIT,subida(d,70,190)*.55,T0['farois'],.55)
# ============ 2. os quatro: impactos e tensão
put(HIT,impacto(1.12,1.15,.9),T0['quatro'],1.12);put(HIT,braam(mid(38),1.9,1.),T0['quatro']+.02,.80)
for k,(c,p) in enumerate((('roda',0),('lanternas',2),('traseira',5))): put(HIT,impacto(.95+.07*k,.9,.75,2.2),T0[c],1.02);put(HIT,braam(mid(38+p),.42,.8,3200),T0[c]+.01,.52)
def ostin(t0,barras,acordes,g=1.,v0=.6,v1=1.,oit=0,so8=False):
    pat=[0,0,1,0,2,0,1,0,0,0,1,0,3,2,1,4];ac=[1.,.45,.6,.95,.5,.55,.9,.5,.55,.95,.5,.6,1.,.6,.8,.7]
    for b in range(int(barras*16)):
        if so8 and b%2: continue
        r,ter,qui=acordes[(b//16)%len(acordes)];nt=[r+12,r+12+ter,r+12+qui,r+20,r+11][pat[b%16]];v=(v0+(v1-v0)*b/(barras*16))*ac[b%16]
        put(MUS,arco(nt+oit,s16*(1.7 if so8 else .95),v),t0+b*s16,g*.80,-.35);put(MUS,arco(nt+12+oit,s16*.9,v*.7),t0+b*s16,g*.42,.38)
def tambores(t0,barras,g=1.,meio=False,rufo=False):
    A=[1,0,0,.6,0,0,.85,0,1,0,.5,0,.8,.5,.75,.6]
    for b in range(int(barras*16)):
        k=b%16;v=A[k]*(1 if not meio else (1 if k in (0,8) else .35))
        if v>0: put(MUS,taiko(v,58 if k%8==0 else 74+6*(k%3)),t0+b*s16+rng.normal()*.002,g*.95*v,(-.4,.35,.1,-.15)[k%4])
        if not meio and k in (0,6,10): put(MUS,bumbo(),t0+b*s16,g*.75)
        if not meio and k in (4,12): put(MUS,caixa(1.),t0+b*s16,g*.62,.08);put(MUS,taiko(1.,96),t0+b*s16,g*.4,.2)
        if not meio: put(MUS,hp(rng.normal(size=int(.05*SR)),7500)*np.exp(-t_(.05)/.012),t0+b*s16,g*(.16 if k%2 else .24),.3)
def graves(t0,barras,acordes,g=1.):
    for b in range(int(barras*8)): r=acordes[(b//8)%len(acordes)][0];put(MUS,baixo(r-12,.24,1. if b%8 in (0,3,6) else .7),t0+b*B/2,g*.62)
Dm=(38,3,7);Bb=(34,4,7);Fa=(41,4,7);Do=(36,4,7);La=(33,4,7);Sol=(31,3,7)
TL=T0['largada'];ostin(TL,(T0['juizo']+1.2-TL)/2,[Dm],.62,.35,.85,so8=True)
for k,tt in enumerate((T0['largada'],T0['largada']+1.,T0['largada']+2.,T0['largada2']+.17,T0['largada2']+1.17,T0['largada2']+2.17)): put(MUS,taiko(.8,56),tt,.8)
put(HIT,impacto(.85,1.,.6,3.),T0['largada']+.17,.85);put(HIT,impacto(.92,1.,.65,3.),T0['largada2'],.9)
# "juízo": tudo murcha
tz=T0['juizo']+1.42;put(HIT,impacto(.8,1.3,.3,3.),tz,.9);n=int(1.1*SR);put(HIT,sen(np.linspace(mid(50),mid(26),n),n)*env(n,.01,.6)*.35,tz,.6)
# ============ 3. corrida: percussão cheia
TM=T0['topo'];P1=[Dm,Bb,Fa,Do];put(HIT,impacto(1.05,1.2,.8),TM,1.);put(HIT,braam(mid(38),1.2,.9,3000),TM+.01,.6);put(MUS,prato(),TM,.50)
ostin(TM,4,P1,1.,.85,1.);tambores(TM,4,1.);graves(TM,4,P1,1.)
for b,a in enumerate(P1):
    r=a[0]+12
    for st,dd,v in ((0,.42,1.),(1.5,.2,.8),(2.5,.2,.75),(3.,.42,.95)): put(MUS,metais([r,r+a[1],r+a[2],r+12],dd,v),TM+b*2+st*B,.60)
for c in ('lado','crista','cabine','agua','poeira'): put(HIT,impacto(.50,.7,.5,1.6),T0[c],.62);put(HIT,vento(.42),T0[c]-.22,.55)
# ============ 4. a Guará: meio tempo, sob a narração
TG=T0['perfil'];P2=[Dm,Dm,Bb,Sol,La,Dm];put(HIT,impacto(.85,1.1,.6,4.),TG,.85)
ostin(TG,4.5,[Dm,Dm,Bb,Sol,La],.42,.55,.7,so8=True);tambores(TG,4.5,.72,meio=True)
for b in range(5): put(MUS,coro([P2[b][0]+12,P2[b][0]+12+P2[b][2],P2[b][0]+24+P2[b][1]],1.8,.7),TG+b*2,.40)
put(HIT,vento(.42),T0['frente']-.22,.45);put(HIT,vento(.42),T0['bigorna']-.22,.45)
# onda explodindo
tw=T0['bigorna']+.52;n=int(2.6*SR);t=np.arange(n)/SR;ag=np.stack([bp(rng.normal(size=n),260,7000,1) for _ in (0,1)],1)*(np.minimum(t/.03,1)*np.exp(-t/.55))[:,None]*1.5;put(HIT,ag,tw,.85);put(HIT,impacto(.8,1.1,.35,2.5),tw,.75)
# ============ 5. rumo ao salto
TV=T0['vem'];n5=T0['salto']-TV;ostin(TV,n5/2,[Dm,Bb,La],.80,.5,1.);tambores(TV,n5/2,.55,meio=True)
put(HIT,subida(n5,mid(38),mid(74)),TV,.80)
tr=T0['salto']-2.;k=0
while tr<T0['salto']-.02: v=.25+.75*(k/40.);put(MUS,caixa(v),tr,.62);put(MUS,taiko(v,88),tr,.40,.2);tr+=.125 if k<8 else .0833 if k<20 else .0625;k+=1
rv=reverso(1.5);put(HIT,rv,T0['salto']-1.5,.55)
for b in (MUS,MSEC): # corte seco: silêncio no ar
    a=int(T0['salto']*SR);z=int((T0['mar']-.02)*SR);b[a:a+480]*=np.linspace(1,0,480)[:,None];b[a+480:z]=0
put(HIT,np.stack([queda(70,24,.5,2.6)*np.exp(-t_(2.6)/.9)]*2,1),T0['salto'],.85)
def coracao(t,g): put(HIT,np.stack([lp(queda(88,40,.03,.5)*np.exp(-t_(.5)/.09),170)]*2,1),t,g*1.5);put(HIT,np.stack([lp(queda(76,36,.03,.5)*np.exp(-t_(.5)/.075),150)]*2,1),t+.27,g*1.05)
for k in range(5): coracao(T0['salto']+.85+k*1.02,.75+.05*k)
rv=reverso(1.1);
# ============ 6. pouso
L=json.load(open(AQ+'/filme/pouso.json')) if os.path.exists(AQ+'/filme/pouso.json') else None
tp=T0['pouso']+.42
if L:
    for a,b in zip(L,L[1:]):
        if a['c'][0][8]==0 and b['c'][0][8]>0: tp=T0['pouso']+b['t'];break
put(HIT,rv,tp-1.1,.70);put(HIT,impacto(1.35,1.5,.9,6.),tp,1.12);put(HIT,braam(mid(38),1.0,.9,2400),tp+.02,.55)
n=int(1.8*SR);t=np.arange(n)/SR;put(HIT,np.stack([bp(rng.normal(size=n),180,5200,1) for _ in (0,1)],1)*(np.minimum(t/.01,1)*np.exp(-t/.38))[:,None]*1.2,tp,.75)
for k,(f,g) in enumerate(((210,.5),(330,.35),(515,.22))): put(HIT,sen(f,int(.4*SR))*np.exp(-t_(.4)/.05)*g,tp+.03+k*.012,.5,.1)
# ============ 7. tema cheio
TF=T0['mar'];P3=[Dm,Bb,Fa,Do,Dm];put(HIT,impacto(1.,1.1,.7),TF,.92);put(MUS,prato(),TF,.50);ostin(TF,5,P3,.95,.9,1.);tambores(TF,5,.95);graves(TF,5,P3,.95)
mel=[(0,1.5,62),(1.5,.5,65),(2,2,69),(4,1.5,70),(5.5,.5,69),(6,2,65),(8,1,67),(9,1,69),(10,2,72),(12,1.5,71),(13.5,.5,67),(14,2,64),(16,1.,65),(17,1.,69),(18,1.8,74)]
for b,dd,m in mel: put(MUS,metais([m,m-12],dd*B*.95,1.),TF+b*B,.72);put(MUS,arco(m+12,dd*B*.9,.9,False),TF+b*B,.40,.3);put(MUS,arco(m+12,dd*B*.9,.9,False),TF+b*B,.34,-.3)
for b,a in enumerate(P3): put(MUS,coro([a[0]+24,a[0]+24+a[1],a[0]+24+a[2]],1.9,.9),TF+b*2,.50)
for c in ('dunas','tres','porta'): put(HIT,impacto(.62,.8,.5,2.),T0[c],.66);put(HIT,vento(.42),T0[c]-.22,.5)
a=int(T0['_p3']*SR);z=int((T0['titulo']-.01)*SR);MUS[a:a+960]*=np.linspace(1,0,960)[:,None];MUS[a+960:z]=0
put(HIT,impacto(.6,1.2,.2,3.),T0['_p3'],.55)
# ============ 8. título e epílogo
TT=T0['titulo'];put(HIT,impacto(1.3,1.4,1.,6.),TT,1.05);put(HIT,braam(mid(38),3.0,1.05),TT+.02,.92);put(MUS,prato(),TT,.55);put(MUS,coro([50,57,62,65,69],3.2,1.),TT,.55);put(HIT,impacto(.45,.5,.8,2.),TT+.72,.55)
dedilha(T0['epilogo']+.35,3,.72);i1=int((T0['_fim']-.35)*SR);MSEC[i1:i1+int(.3*SR)]*=np.linspace(1,0,int(.3*SR))[:,None];MSEC[i1+int(.3*SR):]=0
put(HIT,impacto(1.15,1.3,.9,6.),T0['_fim'],1.);put(HIT,braam(mid(38),1.6,.9),T0['_fim']+.02,.70)
# ============ ambiente: mar, vento e gaivotas
n=N;w=np.stack([np.cumsum(rng.normal(size=n)) for _ in (0,1)],1);mar=np.stack([bp(rng.normal(size=n),110,900,1)*.9+bp(rng.normal(size=n),900,5200,1)*.55 for _ in (0,1)],1);tt=np.arange(n)/SR
on=np.stack([.35+.65*np.clip(np.sin(2*np.pi*tt/6.2+c*.7),0,1)**2 for c in (0,1)],1);nivel=np.interp(tt,[0,1.2,T0['farois'],T0['_p1'],T0['_p1']+.05,T0['largada'],T0['juizo'],T0['_p2'],T0['topo'],T0['perfil'],T0['vem'],T0['salto'],T0['titulo'],T0['epilogo']-.2,T0['epilogo']+.6,T0['_fim']-.4,T0['_fim'],DUR],[0,.9,.8,.35,.0,.25,.35,.3,.15,.25,.1,.0,.2,.35,.95,.8,.1,0]);AMB+=mar*on*nivel[:,None]*.34
te=T0['epilogo'];r7=np.random.default_rng(77);q7=np.interp(tt,[0,te+1.5,te+2.7,te+3.9,te+4.5,te+4.98,DUR],[0,0,.55,1.,.6,0,0])**1.4  # onda do epílogo: chega, passa por baixo da picape e vem até a câmera
AMB+=np.stack([bp(r7.normal(size=n),260,1500,1)*.8+bp(r7.normal(size=n),1500,7500,1)*.6 for _ in (0,1)],1)*q7[:,None]*.30
va=np.stack([bp(rng.normal(size=n),240,1500,1) for _ in (0,1)],1);nv=np.interp(tt,[0,T0['salto']-.05,T0['salto']+.3,tp-.6,tp-.05,tp,DUR],[0,0,.8,1.,.6,0,0]);AMB+=va*(nv*(.75+.25*np.sin(tt*2.1)))[:,None]*.30
def gaivota(t0,g,pan,k=1.):
    for j in range(rng.integers(3,6)):
        dd=.20+.12*rng.random();n=int(dd*SR);u=np.linspace(0,1,n);f=(1500+650*np.sin(np.pi*np.minimum(u*1.5,1))-520*u)*k*(1+.02*np.sin(u*60));x=sum(sen(f*h,n)*a for h,a in ((1,.6),(2,1.),(3,.7),(4,.35)))*np.sin(np.pi*u)**.6;put(EXTRA,bp(x,1200,7000,1)*.10*g,t0+j*(.30+rng.random()*.07),1.,pan)
for a in ((1.9,.8,-.5,1.),(6.9,.6,.6,1.1),(9.3,.7,-.2,.95),(T0['epilogo']+.8,.9,.5,1.),(T0['epilogo']+3.9,.6,-.6,1.08)): gaivota(*a)
# ============ motores, pneus e água a partir dos dados de cada quadro
VOLC=dict(farois=.55,quatro=.55,roda=.8,lanternas=.7,traseira=.9,largada=1.,largada2=.95,juizo=1.,topo=.55,lado=.85,crista=1.,cabine=.8,agua=1.,poeira=.9,perfil=.62,frente=.62,bigorna=.8,vem=.72,subida=.9,salto=.20,pouso=.9,mar=.62,dunas=.55,tres=.62,porta=.8,titulo=.30,epilogo=.22)
def motor(id,dados,vol):
    nf=len(dados);n=int(nf/FPS*SR);tq=np.arange(nf)/FPS;ta=np.arange(n)/SR;out=np.zeros((n,2));I=lambda v:np.interp(ta,tq,v)
    e=I([q['e'] for q in dados]);fp=.42+.58*np.clip(e,0,1)
    for c in range(4):
        C=np.array([q['c'][c] for q in dados],float);dist=C[:,0]
        if dist.min()>75: continue
        rpm=I(np.maximum(C[:,3],900));th=I(C[:,4]);dd=I(dist);pan=np.clip(I(C[:,1]),-1,1)*.75;vr=I(C[:,2]);sp=I(C[:,5]);sl=I(C[:,6]);ag=I(C[:,7]);on=I(C[:,8])/4
        f0=rpm/120.*(1/(1+np.clip(vr,-60,60)/343.*1.4))*fp*(1+.004*c);ph=2*np.pi*np.cumsum(f0)/SR+c
        x=np.zeros(n);r=np.random.default_rng(10+c)
        for k in range(1,34):
            fk=k*f0;am=(1.6 if k%4==0 else .75 if k%2==0 else .42)*(1/(1+(fk/260)**1.15))*(1+1.5*np.exp(-((fk-115)/38)**2)+1.1*np.exp(-((fk-235)/60)**2)+.8*np.exp(-((fk-520)/120)**2))*(fk<9000);x+=am*np.sin(k*ph+r.random()*6.28)
        nz=bp(r.normal(size=n),90,2600,1)*(.5+.5*np.sin(4*ph))**3;x=np.tanh((x*.30+nz*.8)*(.75+1.5*th))*(.42+.58*th)
        x=x*.75+hp(np.tanh(x*3),1200,1)*.16*th
        ar=lp(r.normal(size=n),900,1)*np.clip(sp/38,0,1)**1.6*on*.55+bp(r.normal(size=n),700,4200,1)*np.clip(sl/7,0,1)*on*.42;agua=bp(r.normal(size=n),500,8000,1)*np.clip(ag/3,0,1)*np.clip(sp/20,0,1)*.62
        at=1/(1+(dd/5.5)**1.25);fc=np.clip(14000/(1+dd/11),700,14000)*(.45+.55*fp);y=svf((x*.95+(ar+agua)*np.sqrt(fp)),fc,.75,0)*at;a=(pan+1)*np.pi/4;out+=np.stack([y*np.cos(a),y*np.sin(a)],1)*1.41
    k=int(.012*SR);out[:k]*=np.linspace(0,1,k)[:,None];out[-k:]*=np.linspace(1,0,k)[:,None];return out*vol
for id,_ in CENAS:
    p=AQ+'/filme/'+id+'.json'
    if id in VOLC and os.path.exists(p): put(MOT,motor(id,json.load(open(p)),VOLC[id]),T0[id],1.)
# ============ narração
def fala(arq,ini,fim):
    r,x=wavfile.read(AQ+'/voz/'+arq+'.wav');x=x.astype(float)/32768;x=x[int(ini*r):int(fim*r)];x=resample_poly(x,2,1);k=int(.012*SR);x[:k]*=np.linspace(0,1,k);x[-k*3:]*=np.linspace(1,0,k*3)
    x=hp(x,62);x=x+.55*bp(x,85,150,1)-.30*bp(x,280,460,1)+.75*hp(x,2600,1);ex=bp(x,1800,4600,1);x=x+.55*hp(np.tanh(ex*9)/9*3.2,3400,1)  # peso embaixo, brilho em cima
    e=seguidor(x,.004,.12);th=.085;g=np.where(e>th,(th/np.maximum(e,1e-6))**.70,1.);x=x*g;x=np.tanh(x*2.1/ max(1e-6,np.percentile(np.abs(x),99.6))*.62);s=x-lp(x,5600,1);es=seguidor(s,.002,.05);x=x-s*np.clip((es-.10)*4,0,.65);return x
FALAS=[('l01',.30,3.62,T0['voo']+1.25),('l02',0,5.75,T0['paz']+.15),('l03',0,2.90,T0['farois']+.22),('l04',0,1.62,T0['quatro']+.62),('l05',0,7.80,T0['largada']+.17),('l06',.74,9.0,T0['perfil']+.32),('l07',0,4.45,T0['vem']+.12),('l08',0,3.45,T0['salto']+1.75),('l09',0,9.70,T0['mar']+.22),('l10',0,2.25,T0['titulo']+.95),('l11',.28,3.75,T0['epilogo']+1.15)]
for a,i,f_,t0 in FALAS: put(VOZ,fala(a,i,f_),t0,1.)
VR=rev(VOZ,SALA)*.035+rev(VOZ,HALL)*.012
# ============ mixagem
ev=seguidor(np.abs(VOZ[:,0]),.05,.28);duck=1/(1+np.clip(ev/.10,0,1)*.95);duck2=1/(1+np.clip(ev/.10,0,1)*.40)
MUS=MUS+.55*hp(MUS,850,1);HIT=HIT+.30*hp(HIT,850,1);MUSr=MUS+rev(MUS,HALL)*.085;MS=MSEC+rev(MSEC,SALA)*.10+rev(MSEC,HALL)*.05
G=dict(mus=.66,ms=1.30,hit=.70,amb=1.35,mot=.62,ext=.42,voz=.66);G.update({k:float(v) for k,v in (a.split('=') for a in sys.argv[1:] if '=' in a)})
mix=MUSr*(G['mus']*duck)[:,None]+MS*(G['ms']*duck2)[:,None]+HIT*(G['hit']*duck2)[:,None]+(AMB+rev(EXTRA,HALL)*.4+EXTRA*G['ext'])*(G['amb']*duck2)[:,None]+(MOT+rev(MOT,SALA)*.04)*(G['mot']*duck)[:,None]+(VOZ+VR)*G['voz']
mix=hp(mix,24);mix=np.tanh(mix*1.05)/1.05*1.
@njit(cache=True)
def limita(x,teto,la,rl):
    n=len(x);g=np.ones(n);pk=np.maximum(np.abs(x[:,0]),np.abs(x[:,1]));c=1.;r=math.exp(-1/(rl*48000.))
    alvo=np.minimum(1.,teto/np.maximum(pk,1e-9));m=alvo.copy()
    for i in range(n-2,-1,-1): m[i]=min(alvo[i],m[i+1]+(1-m[i+1])/la)
    for i in range(n): c=min(m[i],1-(1-c)*r);g[i]=c
    return g
fim=int(DUR*SR);mix=mix[:fim];k=int(1.2*SR);mix[-k:]*=(np.cos(np.linspace(0,np.pi,k))*.5+.5)[:,None]
if __name__=='__main__':
    import subprocess
    ganho=1.
    for _ in range(3):
        y=mix*ganho;y=y*limita(y,.86,190.,.09)[:,None];wavfile.write(AQ+'/mix.wav',SR,(np.clip(y,-1,1)*32767).astype(np.int16));r=subprocess.run(['ffmpeg','-hide_banner','-nostats','-i',AQ+'/mix.wav','-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True).stderr;I=float(r.split('Integrated loudness:')[1].split('I:')[1].split('LUFS')[0]);TP=float(r.split('True peak:')[1].split('Peak:')[1].split('dBFS')[0]);print('volume %.1f LUFS, pico %.1f dBTP, ganho %.2f'%(I,TP,ganho));ganho*=10**((-14.-I)/20*.9)
        if abs(-14-I)<.35: break
    lufs=lambda x:20*math.log10(max(1e-6,math.sqrt((x**2).mean())))
    for n_,k_ in CENAS: a=int(T0[n_]*SR);b=a+int(k_/FPS*SR);print(f"{n_:10s} {T0[n_]:6.2f}s  total {lufs(y[a:b]):6.1f}  mus {lufs((MUSr*(G['mus']*duck)[:,None])[a:b]+(MS*(G['ms']*duck2)[:,None])[a:b]):6.1f}  hit {lufs((HIT*(G['hit']*duck2)[:,None])[a:b]):6.1f}  mot {lufs((MOT*(G['mot']*duck)[:,None])[a:b]):6.1f}  amb {lufs((AMB*(G['amb']*duck2)[:,None])[a:b]):6.1f}  voz {lufs(VOZ[a:b]*G['voz']):6.1f}")
