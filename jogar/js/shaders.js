'use strict';
// ============================================================
// Shaders GLSL ES 3.00
// ============================================================
const SH = {};
SH.frame = `
layout(std140) uniform Frame{
  mat4 uVP; mat4 uPrevVP; mat4 uInvVP; mat4 uShM[3];
  vec4 uCam;    // posição da câmera, tempo
  vec4 uSun;    // direção do sol, exposição
  vec4 uSunE;   // irradiância do sol, raio de penumbra
  vec4 uSHc[9]; // luz ambiente (harmônicos esféricos)
  vec4 uRes;    // largura, altura, 1/largura, 1/altura
  vec4 uMisc;   // near, far, reflexo traçado (0/1), passos
  vec4 uCar[4]; // carros: x,y,z,yaw
  vec4 uCarB[4];// altura sobre o chão, meia-largura...
  vec4 uFog;    // extinção rgb, detalhe
  vec4 uWind;   // vento xz, amp, quadro
};
const float PI=3.14159265;
float sq(float x){return x*x;}
float pow5(float x){float y=x*x;return y*y*x;}
float h11(float n){float p=fract(n*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float vn1(float x){float i=floor(x),f=x-i;f=f*f*(3.-2.*f);return mix(h11(i),h11(i+1.),f);}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
`;
// ---------- mar: arrebentação e lâmina d'água na praia (mesma conta existe em JS) ----------
SH.sea = `
const float TW=8.6;
float shoreZ(float x){return 6.*sin(x*.00476+1.1)+3.*sin(x*.01205);}
float phx(float x){return .55*vn1(x*.0217)+.22*vn1(x*.061+9.);}
float ampS(float x,float i){return .34+.24*h11(i+3.)+.20*(vn1(x*.083+i*7.31)-.5)+.07*(vn1(x*.33+i*3.17)-.5)+.025*(vn1(x*1.15+i*2.3)-.5);}
float swS(float f){return f<.30?sin(f*5.23598):pow(max(1.-(f-.30)/.70,0.),1.35);}
// nível da lâmina (m), fase, e tempo (s) desde que a altura h ficou descoberta
vec4 swash(float x,float h,float t){
  float ph=t/TW+phx(x),i=floor(ph),f=ph-i,A=ampS(x,i),lv=A*swS(f),since;
  if(h<lv)since=0.;
  else{
    float q=h/A;
    if(f>.30&&q<1.){float fb=.30+.70*(1.-pow(max(q,0.),1./1.35));since=(f-fb)*TW;}
    else{float B=ampS(x,i-1.),r=h/B;if(r<1.){float fb=.30+.70*(1.-pow(max(r,0.),1./1.35));since=(f+1.-fb)*TW;}else since=TW*1.6+(r-1.)*14.;}
  }
  return vec4(lv,f,since,A);
}
float trav(float D){return 22.8*(sqrt(.028*max(D,0.)+.35)-.5916)/TW;}
// ondas chegando: x=altura, y=fase (0 = crista), z=quebra, w=modulação
vec4 surf(vec2 p,float t){
  float D=p.y-shoreZ(p.x); if(D<-3.||D>420.)return vec4(0.);
  float ps=t/TW+phx(p.x)*smoothstep(130.,10.,D)+phx(p.x*.55+40.)*.8*smoothstep(10.,130.,D)+trav(D),i=floor(ps),th=ps-i;
  float m0=vn1(p.x*.026+i*5.71)*.72+vn1(p.x*.083+i*2.13)*.28,m1=vn1(p.x*.026+(i+1.)*5.71)*.72+vn1(p.x*.083+(i+1.)*2.13)*.28;
  float E=.07+.86*smoothstep(0.,58.,D)-.62*smoothstep(60.,150.,D);
  float bk=exp(-pow(th/.17,1.25)),fr=exp(-pow((1.-th)/.062,1.6));
  float m=mix(m0,m1,step(.5,th));
  float a0=.45+.9*m0,a1=.45+.9*m1;
  float H=E*(a0*bk+a1*fr);
  float b=max(smoothstep(.50,.72,m)*(1.-smoothstep(46.,64.,D)),smoothstep(.22,.46,m)*(1.-smoothstep(18.,34.,D)));
  b=max(b,1.-smoothstep(4.,13.,D));
  return vec4(H*smoothstep(-3.,2.,D),th,b,m);
}
`;
SH.light = `
uniform sampler2D uEnv; uniform sampler2D uSky; uniform sampler2D uSerra; uniform sampler2DShadow uShT;
uniform sampler2D uPrevC; uniform sampler2D uPrevD;
vec3 dec(vec3 c){return pow(c,vec3(2.2))*.32;}
vec3 shIrr(vec3 n){return max(vec3(.0005),uSHc[0].rgb*.282095+.488603*(uSHc[1].rgb*n.y+uSHc[2].rgb*n.z+uSHc[3].rgb*n.x)+1.092548*(uSHc[4].rgb*n.x*n.y+uSHc[5].rgb*n.y*n.z+uSHc[7].rgb*n.x*n.z)+uSHc[6].rgb*.315392*(3.*n.z*n.z-1.)+uSHc[8].rgb*.546274*(n.x*n.x-n.y*n.y));}
vec3 envMap(vec3 r,float ro){
  float u=atan(r.z,r.x)*.15915494,v=clamp(asin(clamp(r.y,-1.,1.))*.31830989+.5,.004,.996);
  float l=ro<.2?ro/.2:ro<.35?1.+(ro-.2)/.15:ro<.5?2.+(ro-.35)/.15:ro<.7?3.+(ro-.5)/.2:4.+(ro-.7)/.3;
  float l0=min(floor(l),4.);
  return dec(mix(textureLod(uEnv,vec2(u,(l0+v)/6.),0.).rgb,textureLod(uEnv,vec2(u,(l0+1.+v)/6.),0.).rgb,l-l0));
}
// céu nítido + Serra do Mar
vec3 skyCol(vec3 d,float lod){
  float az=atan(d.z,d.x),el=asin(clamp(d.y,0.,1.));
  vec3 c=dec(textureLod(uSky,vec2(az*.15915494,1.-pow(el/1.5707963,.6)),lod).rgb);
  if(el<.196){
    float a=az*57.29578;if(a>16.)a-=360.;
    if(a>-199.9){float e=asin(clamp(d.y,-1.,1.))*57.29578;float v=clamp(1.-(e+.25)/11.39,.003,.997),u=(a+200.)/216.;
      float m=textureLod(uSerra,vec2(u,.5+v*.5),0.).r;vec3 s=dec(textureLod(uSerra,vec2(u,v*.5),0.).rgb);
      c=mix(c,s,smoothstep(.12,.88,m));}
  }
  return c;
}
vec3 envSharp(vec3 r){return r.y>.004?skyCol(r,1.):envMap(r,.0);}
float shTap(vec3 q){return texture(uShT,q);}
float shadow(vec3 P,vec3 N){
  float nl=dot(N,uSun.xyz);
  float sl=clamp(1.-nl,0.,1.);
  for(int i=0;i<3;i++){
    float tx=uShM[i][3][3]; // tamanho do texel (m)
    vec3 q=P+N*(tx*(.9+2.2*sl)+.004); mat4 M=uShM[i]; q=vec3(M[0][0]*q.x+M[1][0]*q.y+M[2][0]*q.z+M[3][0],M[0][1]*q.x+M[1][1]*q.y+M[2][1]*q.z+M[3][1],M[0][2]*q.x+M[1][2]*q.y+M[2][2]*q.z+M[3][2]);
    float m=float(NCAS)*.0+.012; if(q.x<m||q.x>1.-m||q.y<m||q.y>1.-m||q.z>1.)continue;
    float r=max(uSunE.w/tx,.85)*uShT_px; vec2 o=vec2(float(i),0.); float s=0.;
#if SHTAPS>1
    float a=ign(gl_FragCoord.xy)*6.2831853;
    for(int k=0;k<SHTAPS;k++){float f=(float(k)+.5)/float(SHTAPS),g=a+float(k)*2.399963;vec2 w=vec2(cos(g),sin(g))*sqrt(f)*r;vec2 uv=clamp(q.xy+w,vec2(.004),vec2(.996));s+=shTap(vec3((uv.x+o.x)/float(NCAS),uv.y,q.z));}
    s/=float(SHTAPS);
#else
    s=shTap(vec3((q.x+o.x)/float(NCAS),q.y,q.z));
#endif
    if(i==NCAS-1){vec2 e=abs(q.xy-.5)*2.;s=mix(s,1.,smoothstep(.8,.98,max(e.x,e.y)));}
    return s;
  }
  return 1.;
}
vec3 fogIt(vec3 c,vec3 P){vec3 d=P-uCam.xyz;float D=length(d);d/=D;vec3 T=exp(-D*uFog.rgb);return c*T+envMap(normalize(vec3(d.x,.03,d.z)),.25)*(1.-T);}
vec3 envBRDF(vec3 f0,float ro,float nv){vec4 r=ro*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a=min(r.x*r.x,exp2(-9.28*nv))*r.x+r.y;vec2 AB=vec2(-1.04,1.04)*a+r.zw;return f0*AB.x+AB.y;}
float ggx(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(PI*d*d);}
float visG(float nl,float nv,float a){float a2=a*a;return .5/(nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2)+1e-4);}
// superfície padrão (difuso + especular + ambiente)
vec3 shade(vec3 N,vec3 V,vec3 alb,float ro,float me,float ao,float sh,float sss){
  vec3 L=uSun.xyz,H=normalize(L+V);float nl=dot(N,L),nv=max(dot(N,V),.02),nh=max(dot(N,H),0.),vh=max(dot(V,H),0.);
  vec3 f0=mix(vec3(.04),alb,me),dif=alb*(1.-me);float a=max(ro*ro,.003);
  vec3 F=f0+(1.-f0)*pow5(1.-vh);float n=max(nl,0.);
  vec3 c=(dif/PI*(1.-F)+F*min(ggx(nh,a)*visG(n,nv,a),40.))*n*uSunE.rgb*sh;
  c+=dif/PI*uSunE.rgb*sss*sh*max(-nl*.6+.25,0.);
  vec3 R=reflect(-V,N);float so=clamp(ao*1.25-.1+.15*ao,0.,1.);
  c+=dif*shIrr(N)*ao+envMap(R,ro)*envBRDF(f0,ro,nv)*so;
  return c;
}
float linD(float z){float n=uMisc.x,f=uMisc.y;return 2.*n*f/(f+n-(z*2.-1.)*(f-n));}
// reflexo traçado no espaço da tela, usando o quadro anterior
vec4 trace(vec3 P,vec3 R,float lod){
#ifdef SSR
  if(uMisc.z<.5)return vec4(0.);
  float j=ign(gl_FragCoord.xy+vec2(7.,3.)),dt=.10,t=.05+dt*j,pt=0.;
  for(int i=0;i<SSR;i++){
    vec4 c=uPrevVP*vec4(P+R*t,1.);if(c.w<.2)break;vec2 uv=c.xy/c.w*.5+.5;
    if(uv.x<.002||uv.x>.998||uv.y<.002||uv.y>.998)break;
    float z=linD(textureLod(uPrevD,uv,0.).r),d=c.w-z;
    if(d>0.&&d<.30+dt*1.15+c.w*.006){
      float a=pt,b=t;for(int k=0;k<5;k++){float m=.5*(a+b);c=uPrevVP*vec4(P+R*m,1.);uv=c.xy/c.w*.5+.5;z=linD(textureLod(uPrevD,uv,0.).r);if(c.w>z)b=m;else a=m;}
      if(abs(c.w-z)<.10+c.w*.010){vec2 e=smoothstep(vec2(0.),vec2(.08),uv)*smoothstep(vec2(0.),vec2(.08),1.-uv);return vec4(min(textureLod(uPrevC,uv,lod).rgb,vec3(3.)),e.x*e.y*smoothstep(40.,22.,t));}
    }
    pt=t;t+=dt*(.8+.4*j);dt*=1.22;
  }
#endif
  return vec4(0.);
}
`;
// oclusão do chão embaixo dos carros
SH.carAO = `
float carAO(vec3 P){float a=1.;for(int i=0;i<4;i++){vec4 c=uCar[i];vec2 q=P.xz-c.xz;if(dot(q,q)>20.)continue;float s=sin(c.w),k=cos(c.w);q=vec2(q.x*k-q.y*s,q.x*s+q.y*k);vec2 e=abs(q)-vec2(2.05,.74);float d=length(max(e,0.))+min(max(e.x,e.y),0.),h=max(uCarB[i].x,0.);a*=1.-.86*smoothstep(.62+h*.8,-.42,d)*exp(-h*.9);}return a;}
`;
// ============================================================ TERRENO
SH.rut = `
uniform highp sampler2D uRut; uniform vec4 uRw; // sulcos: janela de 128 m com endereço circular; centro x, z
float rutJ(vec2 p){vec2 e=abs(p-uRw.xy);return 1.-smoothstep(40.,47.,max(e.x,e.y));}
float rutV(vec2 p){return textureLod(uRut,p/128.,0.).r*rutJ(p)*(1.-smoothstep(11.,23.,max(abs(p.x-uCam.x),abs(p.y-uCam.z))));}
`;
SH.terrVS = SH.frame + SH.rut + `
in vec3 aP; in vec4 iA; // iA: x0,z0,tamanho,nível
uniform highp sampler2D uH; uniform vec4 uWorld; uniform vec4 uLod; // alcance base, células por lado
out vec3 vW;
float hAt(vec2 p){vec2 s=vec2(textureSize(uH,0));vec2 t=clamp((p-uWorld.xy)*uWorld.zw*s-.5,vec2(0.),s-1.001);ivec2 i=ivec2(t);vec2 f=t-vec2(i);ivec2 m=ivec2(s)-1;
  float a=texelFetch(uH,i,0).r,b=texelFetch(uH,min(i+ivec2(1,0),m),0).r,c=texelFetch(uH,min(i+ivec2(0,1),m),0).r,d=texelFetch(uH,min(i+ivec2(1,1),m),0).r;return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
void main(){
  float cell=iA.z/uLod.y;vec2 p=iA.xy+aP.xz*iA.z;float R=uLod.x*exp2(iA.w);
  float d=max(abs(p.x-uCam.x),abs(p.y-uCam.z));
  float k=clamp((d/R-.68)/.27,0.,1.);vec2 g=aP.xz*uLod.y;p-=fract(g*.5)*2.*cell*k;
  float k2=clamp((d/(2.*R)-.68)/.27,0.,1.);g=(p-iA.xy)/cell*.5;p-=fract(g*.5)*2.*cell*2.*k2*step(.999,k);
  vW=vec3(p.x,hAt(p)+rutV(p),p.y);gl_Position=uVP*vec4(vW,1.);
}`;
SH.terrFS = SH.frame + SH.sea + SH.light + SH.carAO + SH.rut + `
uniform sampler2D uG,uS1,uS2,uSS,uFoam; uniform vec4 uWorld; uniform vec4 uEsp; // espelho ligado, reforço, duração da película (s), película fixa
#if defined(ESPELHO)&&!defined(REFLETIDA)
uniform sampler2D uMir,uMirD; uniform mat4 uMirVP;
#endif
#if defined(ESPELHO)||defined(REFLETIDA)
uniform vec4 uPl; // plano da praia molhada
#endif
in vec3 vW; out vec4 o;
void main(){
#ifdef REFLETIDA
  if(dot(vW,uPl.xyz)+uPl.w<.30)discard;
#endif
  vec2 p=vW.xz;vec3 V=uCam.xyz-vW;float D=length(V);V/=D;float h=vW.y;
  vec4 g=texture(uG,(p-uWorld.xy)*uWorld.zw);
  float n1=texture(uSS,p*.0231).b,n2=texture(uSS,p*.107+.3).b,gr=texture(uSS,p*.83).b;
  float up=shoreZ(p.x)-p.y; // distância praia adentro
  // --- água na praia
  vec4 sw=vec4(0.,0.,99.,.5);if(h<1.4&&up<70.)sw=swash(p.x,h+(n2-.5)*.012,uCam.w);
  float cov=smoothstep(-.004,.010,sw.x-h),film=h<1.2?max(cov,exp(-sw.z/uEsp.z)):0.;if(up<70.)film=max(film,uEsp.w*smoothstep(.92,.50,h+(n1-.5)*.20)*(mix(.62,.90,uEsp.y)+mix(.38,.10,uEsp.y)*smoothstep(.36,.60,n1*.6+n2*.4)));
  // --- sulcos gravados pelos carros: altura, inclinação e sombra própria
  float ru=0.,ruD=0.,ruA=0.,ruS=1.;vec2 ruG=vec2(0.);
  if(D<62.){ruA=rutJ(p)*smoothstep(62.,40.,D);if(ruA>0.){
    const float E=.0009766;vec2 q=p/128.;ru=textureLod(uRut,q,0.).r;
    ruG=vec2(textureLod(uRut,q+vec2(E,0.),0.).r-textureLod(uRut,q-vec2(E,0.),0.).r,textureLod(uRut,q+vec2(0.,E),0.).r-textureLod(uRut,q-vec2(0.,E),0.).r)*4.*ruA;
    ruD=clamp(-ru*9.,0.,1.)*ruA;
    if(D<38.){vec2 l=uSun.xz/max(uSun.y,.2);for(int k=1;k<5;k++){float y=.035*float(k);ruS=min(ruS,1.-smoothstep(.0,.022,textureLod(uRut,(p+l*y)/128.,0.).r-ru-y));}ruS=mix(1.,ruS,.8*ruA);}
  }}
  float damp=1.-smoothstep(.50,.98,h+(n1-.5)*.34+(n2-.5)*.10);if(up>70.)damp=0.;
  film=max(film,.85*ruD*smoothstep(.35,.8,damp)*smoothstep(1.02,.72,h)); // a água brota no fundo do sulco
  // --- pesos dos relevos
  float d=g.z,ad=abs(d),beach=smoothstep(82.,64.,up);
  float trk=1.-smoothstep(4.6,9.5,ad+(n1-.5)*4.);
  float tr=beach*smoothstep(.72,1.25,h+(n1-.5)*.3)+(1.-beach)*smoothstep(.52,.70,n1+.20*smoothstep(26.,8.,ad)*(1.-trk));
  tr*=1.-.93*trk;tr=clamp(tr,0.,1.);
  float st=length(g.xy);
  float rp=(1.-tr)*(1.-damp*.86)*(1.-.88*trk)*smoothstep(.62,.40,st)*(.35+.65*smoothstep(.30,.62,n2));
  float fx=uFog.w;
  vec2 s=vec2(0.);float sv=1.,ao=1.;
  if(D<260.){
    vec3 a=texture(uS1,p/5.6).rgb;vec4 q=texture(uSS,p/5.6);s+=(a.xy-.5)*2.2*tr;sv*=mix(1.,q.r,tr);ao*=mix(1.,a.z,tr);
    vec3 b=texture(uS2,p/4.2).rgb;s+=(b.xy-.5)*2.2*rp*1.25;ao*=mix(1.,b.z,rp);
    if(fx>.5){float w=.62*max(tr,.42*(1.-damp)*(1.-trk*.6));vec3 c=texture(uS1,p/17.9+.31).rgb;float r=texture(uSS,p/17.9+.31).r;s+=(c.xy-.5)*2.2*w;sv*=mix(1.,r,w);ao*=mix(1.,c.z,w);}
  }
  // --- sulcos de pneu ao longo da pista
  vec2 dx=dFdx(p),dz=dFdy(p);float da=dFdx(d),db=dFdy(d),dt=dx.x*dz.y-dx.y*dz.x;vec2 lat=abs(dt)>1e-9?vec2(da*dz.y-db*dx.y,db*dx.x-da*dz.x)/dt:vec2(0.,1.);lat/=max(length(lat),1e-3);
  float rt=0.;
  if(trk>.01&&D<150.){
    float ws=0.;
    for(int k=0;k<3;k++){float fk=float(k),w=vn1(dot(p,vec2(.013,.017))+fk*17.3)*5.2-2.6+(fk-1.)*2.1,e=ad*0.+d-w,ha=.82+.03*fk;
      for(int m=0;m<2;m++){float x=(e+(m==0?-ha:ha))/.17;float g0=exp(-x*x);ws+=-g0*x*2./.17*.030;rt+=g0;float x2=(abs(x)-1.75)/.55;ws+=.012*exp(-x2*x2)*-2.*x2/.55*sign(x)/.17*.55;}}
    float k=trk*(1.-damp*.45)*smoothstep(150.,60.,D);s-=lat*ws*-1.*k;rt=min(rt,1.)*k;
    float lump=(texture(uS1,p/2.7).r-.5)*rt*.55;s+=lat*lump;
  }
  s*=1.-.90*film;s*=1.-.62*damp;s*=1.-.35*ruD;
  s-=ruG*(1.-.55*film);ao*=1.-.42*ruD;sv*=ruS;
  vec3 N=normalize(vec3(-g.x+s.x,1.,-g.y+s.y));
  sv=mix(sv,ruS,film);
  // --- cor da areia
  vec3 dry=mix(vec3(.628,.508,.358),vec3(.515,.402,.270),smoothstep(.25,.8,n1*.6+n2*.4))*(.84+.32*gr);
  dry*=1.-.10*rt;dry*=mix(1.,.80,ruD);dry*=1.+.10*clamp(ru*18.,0.,1.)*ruA;
  float wet=max(damp*.62,film);vec3 alb=dry*mix(vec3(1.),vec3(.40,.385,.37),wet);
  // conchas e detritos na linha da maré
  float lit=smoothstep(.80,.845,texture(uSS,p*.41+.7).b)*smoothstep(.55,.72,h)*smoothstep(1.05,.85,h)*step(up,70.);alb=mix(alb,vec3(.10,.08,.05),lit*.55*smoothstep(60.,20.,D));
  // --- vegetação rasteira da restinga
  float vg=g.w;if(vg>.02){float v1=texture(uSS,p*.047+.11).b,v2=texture(uSS,p*.23+.6).b,v3=mix(texture(uSS,p*.53+.2).b,texture(uSS,p*.147+.4).b,smoothstep(10.,55.,D)),vm=smoothstep(.02,.20,vg*1.25-.98*(v1*.42+v2*.34+v3*.24)-.18);
    vec3 vc=mix(vec3(.052,.066,.022),vec3(.150,.140,.066),smoothstep(.30,.72,v2*.6+v3*.4))*(.45+1.1*v3);vc=mix(vc,vec3(.21,.175,.095),smoothstep(.60,.78,v1*.5+v3*.5)*.6);
    alb=mix(alb,vc,vm*.94);ao*=1.-.45*vm*(1.-v3);sv=mix(sv,.42+.72*v3,vm*.8);s*=1.-vm;s+=(vec2(v3,texture(uSS,p*.41+.71).b)-.5)*1.1*vm;N=normalize(vec3(-g.x+s.x,1.,-g.y+s.y));}
  // --- luz
  float sh=shadow(vW,normalize(vec3(-g.x,1.,-g.y)))*sv,ca=carAO(vW);
  vec3 L=uSun.xyz;float nl=max(dot(N,L),0.),nv=max(dot(N,V),.02);
  float ss_=dot(L,V)-nl*nv,A=1./(PI+.904*.85),tt=ss_>0.?max(nl,nv):1.;
  vec3 c=alb*nl*(A+.85*A*ss_/max(tt,.05))*uSunE.rgb*sh;
  c+=alb*shIrr(N)*ao*ca;
  // brilho dos grãos
  c+=uSunE.rgb*sh*nl*(1.-wet)*step(.9975,h12(floor(p*230.)))*smoothstep(9.,1.5,D)*.07;
  // --- areia molhada: verniz de água
  if(wet>.02){
    float ro=mix(.52,.055,smoothstep(.25,1.,film));vec2 rip=(texture(uFoam,p*.21+uCam.w*.012).r-.5)*vec2(.020,.024)*cov+s*.32;
    vec3 M=normalize(vec3(-g.x*.9+rip.x,1.,-g.y*.9+rip.y));float mv=max(dot(M,V),.02);vec3 R=reflect(-V,M);R.y=abs(R.y);
    float F=(.02+.98*pow5(1.-mv)*(1.-ro*.75))*mix(.55,1.,film)*smoothstep(.0,.35,wet);
    vec3 e=film>.35?envSharp(R):envMap(R,ro*.8);
#if defined(ESPELHO)&&!defined(REFLETIDA)
    float mk=uEsp.x*smoothstep(.34,.12,abs(dot(vW,uPl.xyz)+uPl.w));
    if(mk>.0&&film>.05){
      vec2 u0=gl_FragCoord.xy*uRes.zw;float zp=1./gl_FragCoord.w,Tq=clamp(D*(linD(textureLod(uMirD,u0,0.).r)/zp-1.),.03,70.);
      for(int k=0;k<2;k++){vec4 q=uMirVP*vec4(vW+R*Tq,1.);u0=clamp(q.xy/q.w*.5+.5,.002,.998);Tq=clamp(D*(linD(textureLod(uMirD,u0,0.).r)/zp-1.),.03,70.);}
      float rm=ro*(1.-.8*uEsp.y),bl=clamp(log2(1.+rm*Tq/(D+Tq)*uRes.y*.50),0.,6.);
      vec2 eg=smoothstep(vec2(0.),vec2(.03),u0)*smoothstep(vec2(0.),vec2(.03),1.-u0);
      // borrão alongado na vertical, como em piso molhado visto de raspão
      vec3 m=vec3(0.);float ws=0.;for(int k=-2;k<=2;k++){float f=float(k),w=exp(-f*f*.38);m+=w*min(textureLod(uMir,clamp(u0+vec2(0.,f*1.35*exp2(bl)*uRes.w),.002,.998),bl).rgb,vec3(3.));ws+=w;}
      e=mix(e,m/ws,mk*eg.x*eg.y*smoothstep(.05,.30,film));
    }else
#endif
    if(film>.12&&D<120.){vec4 r=trace(vW+vec3(0.,.02,0.),R,ro*5.);e=mix(e,r.rgb,r.a*smoothstep(.12,.5,film));}
    F=mix(F,1.,uEsp.y*.62*smoothstep(.2,.8,film));
    vec3 H=normalize(L+V);float a=max(ro*ro,.012);
    c=c*(1.-F)+e*F*mix(ca,1.,.35)+uSunE.rgb*sh*nl*min(ggx(max(dot(M,H),0.),a)*visG(nl,mv,a),18.)*(.02+.98*pow5(1.-max(dot(V,H),0.)))*smoothstep(.1,.6,wet);
  }
  // --- espuma da lâmina d'água
  if(h<1.2&&up<70.){
    float df=sw.x-h,rise=1.-smoothstep(.24,.40,sw.y),fo=texture(uFoam,p*.30+vec2(0.,sw.x*.35)).r,fo2=texture(uFoam,p*.083+.4).r;
    float am=cov*mix(.26,.80,rise)*(1.-.62*smoothstep(.35,1.,sw.y))*mix(1.,.62,smoothstep(.02,.16,df));
    float f=smoothstep(1.-am,1.-am+.20,fo*.72+fo2*.34);
    float ed=smoothstep(-.002,.004,df)*(1.-smoothstep(.006,.030+.035*fo2,df))*rise;f=max(f,ed*smoothstep(.12,.6,fo+.25));
    float ln=exp(-sq((h-sw.w)/.0045))*(1.-cov)*exp(-sw.y*2.6)*step(.3,sw.y);f=max(f,ln*.75*smoothstep(.35,.7,fo));
    vec3 fc=vec3(.80)*(uSunE.rgb*(.30+.70*max(dot(normalize(vec3(s.x*.5+(fo-.5)*.5,1.,(fo2-.5)*.5)),L),0.))/PI*mix(.35,1.,sh)+shIrr(vec3(0.,1.,0.))*ca);
    c=mix(c,fc,f*.93);
    // cor da água rasa
    float w=clamp(df*2.6,0.,.55)*cov;c=mix(c,(vec3(.10,.125,.105))*(uSunE.rgb*.2*sh+shIrr(vec3(0,1,0))),w*(1.-f)*.55);
  }
  o=vec4(fogIt(c,vW),1.);
}`;
// ============================================================ MAR
SH.seaVS = SH.frame + SH.sea + `
in vec3 aP; uniform vec4 uGrid; out vec3 vW; out vec2 vD;
void main(){float x=uGrid.x+aP.x,D=aP.z;float z=shoreZ(x)+D;vec4 w=D<420.?surf(vec2(x,z),uCam.w):vec4(0.);w.x*=mix(.12,1.,smoothstep(150.,55.,distance(vec2(x,z),uCam.xz)));
  float s=.10*sin(x*.055+z*.031+uCam.w*.62)+.08*sin(x*.021-z*.062+uCam.w*.74+1.3)+.05*sin(x*.13+z*.09-uCam.w*.95);s*=smoothstep(25.,120.,D)*smoothstep(1400.,300.,D);
  vW=vec3(x,w.x-.02+s,z);vD=vec2(D,w.x);gl_Position=uVP*vec4(vW,1.);gl_Position.z-=.0022+.030/max(gl_Position.w,.5);}`;
SH.seaFS = SH.frame + SH.sea + SH.light + `
uniform sampler2D uHs,uW,uFoam; uniform vec4 uWorld; in vec3 vW; in vec2 vD; out vec4 o;
void main(){
  vec2 p=vW.xz;vec3 V=uCam.xyz-vW;float Ds=length(V);V/=Ds;float D=vD.x,t=uCam.w;
  float h=texture(uHs,(p-uWorld.xy)*uWorld.zw).r;vec2 wuv=(p-uWorld.xy)*uWorld.zw;
  if(wuv.x<0.||wuv.x>1.||wuv.y>1.)h=-3.-min(D*.012,9.);
  float dep=vW.y-h;if(dep<-.02)discard;
  vec4 w=vec4(0.);vec2 s=vec2(0.);
  if(D<300.&&Ds<420.){float e=.28+Ds*.0022;w=surf(p,t);float a=surf(p+vec2(e*1.5,0.),t).x,b=surf(p+vec2(0.,e),t).x;s=vec2(w.x-a,(w.x-b))/vec2(e*1.5,e);s=clamp(s,-1.1,1.1);}
  float lf=1./(1.+Ds*.010);
  vec2 q1=texture(uW,p*.137+t*vec2(.011,-.052)).rg-.5,q2=texture(uW,p*.047+t*vec2(-.009,-.021)).rg-.5,q3=texture(uW,p*.0113+t*vec2(.002,-.0062)).rg-.5;
  float ch=mix(.35,1.,smoothstep(2.,40.,D));
  vec2 n=(q1*.26*mix(.35,1.,lf)+q2*.24+q3*.17)*ch+s;
  vec3 N=normalize(vec3(n.x,1.,n.y));if(dot(N,V)<.03)N=normalize(N+V*(.04-dot(N,V)));
  float nv=max(dot(N,V),.02),F=.02+.98*pow5(1.-nv);F*=mix(1.,.72,smoothstep(300.,2500.,Ds));
  float sh=Ds<200.?shadow(vW,vec3(0.,1.,0.)):1.;
  // --- volume da água: extinção e cor de espalhamento
  float path=dep/max(sqrt(1.-(1.-sq(max(V.y,.0)))/1.777),.35);
  vec3 sig=vec3(.62,.27,.245);vec3 T=exp(-sig*path);
  vec3 Li=uSunE.rgb*(.55+.25*sh)*uSun.y+shIrr(vec3(0.,1.,0.))*PI;
  float turb=smoothstep(95.,8.,D);
  vec3 sc=mix(vec3(.0048,.0210,.0268),vec3(.034,.066,.055),turb)*Li*.62;
  // luz atravessando a crista
  float cr=smoothstep(.22,.95,w.x);sc+=vec3(.014,.072,.060)*cr*uSunE.rgb*(.35+.65*pow(max(dot(-V,normalize(uSun.xyz+N*.35)),0.),3.))*1.25;
  vec3 R=reflect(-V,N);R.y=abs(R.y)+.004;R=normalize(R);
  float ro=mix(.06,.30,smoothstep(20.,900.,Ds));
  vec3 e=Ds<500.?envSharp(R):envMap(normalize(vec3(R.x,R.y+.08,R.z)),.2);
  if(Ds<70.){vec4 r=trace(vW,R,1.5);e=mix(e,r.rgb,r.a*.9);}
  vec3 H=normalize(uSun.xyz+V);float a=max(ro*ro,.006),nl=max(dot(N,uSun.xyz),0.);
  float sp=min(ggx(max(dot(N,H),0.),a)*visG(nl,nv,a),70.)*(.02+.98*pow5(1.-max(dot(V,H),0.)));
  float av=dot(T,vec3(.25,.45,.30));vec3 c=sc*(1.-T)/max(1.-av,.08)*(1.-av);
  c=c*(1.-F)+e*F+uSunE.rgb*sp*nl*sh;float al=1.-av*(1.-F);
  // --- espuma
  float f=0.;
  if(D<300.){
    float f1=texture(uFoam,p*.105+vec2(t*.010,-t*.03)).r,f2=texture(uFoam,p*.31+vec2(-t*.016,t*.02)).r,fx=f1*.62+f2*.45;
    float bk=exp(-w.y/.10),tr=exp(-w.y/.34),fr=smoothstep(.915,.985,w.y);
    float am=w.z*max(max(bk*1.05,fr*1.12),tr*.62)+.20*smoothstep(38.,6.,D)*(1.-w.y);
    am=max(am,.36*smoothstep(1.,.0,dep*2.4)*smoothstep(0.,.06,dep));
    f=smoothstep(1.-am,1.-am+.30,fx);f=max(f,w.z*max(bk,fr)*smoothstep(.62,1.,max(bk,fr))*.92*smoothstep(.18,.5,fx+.12));
  }else{float f1=texture(uFoam,p*.021+t*.004).r;f=smoothstep(.965,.995,f1*.75+.25*texture(uW,p*.006+t*.002).b*1.35)*.55*smoothstep(1500.,500.,Ds);}
  vec3 fn=normalize(vec3(n.x*1.6,1.,n.y*1.6));
  vec3 fc=vec3(.83,.85,.85)*(uSunE.rgb*(max(dot(fn,uSun.xyz),0.)*.82+.18)*mix(.4,1.,sh)/PI+shIrr(fn));
  f*=smoothstep(-.01,.05,dep);c=mix(c,fc,f);al=mix(al,1.,f);
  al*=smoothstep(-.02,.07,dep);c*=smoothstep(-.02,.07,dep);
  // névoa (pré-multiplicada)
  vec3 dd=-V;vec3 Tf=exp(-Ds*uFog.rgb*1.15);c=c*Tf+envMap(normalize(vec3(dd.x,.03,dd.z)),.25)*(1.-Tf)*al;
  o=vec4(c,al);
}`;
// ============================================================ CÉU
SH.skyVS = `out vec2 vU;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vU=p;gl_Position=vec4(p*2.-1.,DEPTHZ,1.);}`;
SH.skyFS = SH.frame + SH.light + `
in vec2 vU; out vec4 o;
void main(){vec4 a=uInvVP*vec4(vU*2.-1.,1.,1.);vec3 d=normalize(a.xyz/a.w-uCam.xyz);
  vec3 c=skyCol(d,0.);
  if(d.y<.0015){vec3 g=envMap(normalize(vec3(d.x,.02,d.z)),.2);c=mix(c,g*vec3(.55,.70,.78),smoothstep(.0015,-.004,d.y));}
  float s=dot(d,uSun.xyz);c+=uSunE.rgb*(smoothstep(.999966,.999982,s)*46.+pow(max(s,0.),1800.)*1.1+pow(max(s,0.),160.)*.10);
  o=vec4(c,1.);}`;
// ============================================================ OBJETOS (padrão / instâncias / tecido / folhagem / pessoas)
SH.objVS = SH.frame + `
in vec3 aP;in vec3 aN;in vec2 aUV;in vec4 aC;in vec4 aM;
#ifdef INST
in vec4 iA;in vec4 iB;in vec4 iC;in vec4 iD;
#else
uniform mat4 uM;
#endif
#ifdef FLAG
uniform vec4 uFl; // amplitude, frequência, velocidade, tipo
#endif
out vec3 vW;out vec3 vN;out vec2 vUV;out vec4 vC;out vec4 vM;out vec3 vL;
#ifdef INST
flat out vec4 vI1;flat out vec4 vI2;flat out float vSeed;
#endif
mat3 rY(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}
mat3 rX(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
mat3 rZ(float a){float c=cos(a),s=sin(a);return mat3(c,s,0.,-s,c,0.,0.,0.,1.);}
#ifdef BIRD
uniform float uFlap;
#endif
#ifdef WHIP
uniform vec4 uWh; // flexão x,z; vento 0..1; fase
#endif
void main(){
  vec3 p=aP,n=aN;float T=uCam.w;
#ifdef WHIP
  {float k=clamp(p.y/2.1,0.,1.1);if(aM.a>.5){float u=aUV.x,a=mix(1.2,.07,uWh.z),L=u*.50,w=T*(8.+15.*uWh.z)+uWh.w-u*7.;p=vec3(-cos(a)*L,p.y-sin(a)*L,((.03+.055*uWh.z)*sin(w)+.03*sin(w*1.7+1.))*u);n=normalize(vec3(.45*cos(w),.12,1.));}p.xz+=uWh.xy*k*k;p.y-=dot(uWh.xy,uWh.xy)*k*k*.17;}
#endif
#ifdef BIRD
  {float id=floor(aM.a*255.+.5);if(id>0.){float s=id==1.?-1.:1.,z=abs(p.z);mat3 R=rX(-s*uFlap*(.75+z*.55));p=R*p;n=R*n;}}
#endif
#ifdef PEOPLE
  // ossos por id: 1 = braço esq, 2 = braço dir, 3 = cabeça
  float id=floor(aM.a*255.+.5),sd=iB.w,md=floor(sd*4.),ph=sd*61.,sp=4.2+3.*fract(sd*17.);
  float up=md<1.?1.:md<2.?.55:md<3.?.12:.85,w=sin(T*sp+ph);
  if(id==1.||id==2.){float s=id==1.?-1.:1.;vec3 pv=vec3(0.,1.43,.19*s);float lift=(md==1.&&id==1.)?.06:up;
    float a=-s*(lift*2.72+(lift>.3?.24*w:.05*w)),b=(lift>.3?-.18:-.05)+.10*sin(T*sp*.7+ph+s);mat3 R=rZ(b*1.0)*rX(a);p=R*(p-pv)+pv;n=R*n;}
  if(id==3.){mat3 R=rY(.35*sin(T*.5+ph));p=R*p;n=R*n;}
  p.y+=(md<1.||md==3.?.05*abs(sin(T*sp*.5+ph)):.0);p.x+=.02*sin(T*1.3+ph)*p.y;
#endif
#ifdef FLAG
  if(uFl.w<.5){float k=aUV.x,a=T*uFl.z+aP.x*uFl.y+aP.y*1.3
#ifdef INST
    +iB.w*40.
#endif
    ;float A=uFl.x*k;p.z+=A*sin(a)+A*.45*sin(a*1.9+1.7);p.y-=.10*k*k*uFl.x*3.;float dz=A*uFl.y*(cos(a)+.45*1.9*cos(a*1.9+1.7))+uFl.x*(sin(a)+.45*sin(a*1.9+1.7))*1.2;n=normalize(vec3(-dz,0.,1.));}
  else{float k=clamp(aP.y/3.6,0.,1.),a=T*uFl.z
#ifdef INST
    +iB.w*40.
#endif
    ;p.z+=k*k*(.14*sin(a)+.09*sin(a*2.3+aP.y*1.7))+aUV.x*.05*sin(a*3.1+aP.y*4.);p.x+=k*k*.07*sin(a*.8);n=normalize(vec3(.25*cos(a*3.1+aP.y*4.)*aUV.x,0.,1.));}
#endif
#ifdef INST
  p*=iB.xyz;n/=iB.xyz;mat3 R=rY(iA.w);p=R*p;n=normalize(R*n);
#ifdef WIND
  {float a=T*1.7+iA.x*.13+iA.z*.17,k=aM.a*iB.y;vec2 w=uWind.xy*(.5+.5*sin(a))+vec2(.5*sin(a*2.7+aP.y*2.),.5*cos(a*3.1+aP.x*3.))*.35;p.xz+=w*k*uWind.z;p.y+=sin(a*2.3+aP.x*4.)*.03*k;}
#endif
  p+=iA.xyz;vI1=iC;vI2=iD;vSeed=iB.w;
#else
  vL=aP;p=(uM*vec4(p,1.)).xyz;n=normalize(mat3(uM)*n);
#endif
#ifdef INST
  vL=aP;
#endif
  vW=p;vN=n;vUV=aUV;vC=vec4(pow(aC.rgb,vec3(2.2)),aC.a);vM=aM;gl_Position=uVP*vec4(p,1.);
#ifdef DEPTHONLY
  gl_Position.z=max(gl_Position.z,-gl_Position.w);
#endif
}`;
SH.depthFS = `
#ifdef CUT
uniform sampler2D uTex;in vec2 vUV;
#endif
void main(){
#ifdef CUT
  if(texture(uTex,vUV).a<.45)discard;
#endif
}`;
SH.objFS = SH.frame + SH.light + `
in vec3 vW;in vec3 vN;in vec2 vUV;in vec4 vC;in vec4 vM;in vec3 vL;out vec4 o;
#ifdef INST
flat in vec4 vI1;flat in vec4 vI2;flat in float vSeed;
#endif
#ifdef TEX
uniform sampler2D uTex;
#endif
uniform vec4 uP; // parâmetros livres (alfa do desfoque, ...)
void main(){
  vec3 V=uCam.xyz-vW;float D=length(V);V/=D;vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;
  vec3 alb=vC.rgb;float ao=vC.a,ro=vM.r,me=vM.g,sss=0.;
#ifdef TEX
  vec4 tx=texture(uTex,vUV);
#ifdef CUT
#ifdef A2C
  tx.a=(tx.a-.45)/max(fwidth(tx.a),.0001)+.5;if(tx.a<.05)discard;
#else
  if(tx.a<.45)discard;
#endif
#endif
  alb*=pow(tx.rgb,vec3(2.2));
#endif
#ifdef PEOPLE
  // canais: r = camisa, g = bermuda, b = pele (id de material no vértice)
  float k=vM.b*255.;vec3 sk=mix(vec3(.62,.40,.27),vec3(.13,.065,.04),vI1.a),hr=mix(vec3(.03,.018,.012),vec3(.30,.19,.08),step(.82,fract(vSeed*7.7)));
  alb=k<.5?sk:k<1.5?pow(vI1.rgb,vec3(2.2)):k<2.5?pow(vI2.rgb,vec3(2.2)):k<3.5?hr:pow(vI2.rgb,vec3(2.2))*.6+.25;ro=k<.5?.55:.92;sss=k<.5?.35:.25;
  if(k>.5&&k<1.5&&fract(vSeed*13.1)>.72)alb*=mix(.35,1.,step(.5,fract(vL.y*9.)));
  ao*=.55+.45*smoothstep(0.,1.1,vL.y);
#endif
#ifdef TINT
  alb*=pow(vI1.rgb,vec3(2.2));
#endif
#ifdef TWOTONE
  alb*=mix(pow(vI1.rgb,vec3(2.2)),pow(vI2.rgb,vec3(2.2)),step(.5,vM.a));
#endif
#ifdef CLOTH
  sss=.55;ro=.85;
#endif
#ifdef LEAF
  sss=.30;ro=.70;alb*=mix(.55,1.25,vC.a);ao=mix(.22,1.,vC.a);
#endif
  float sh=shadow(vW,N);
  vec3 c=shade(N,V,alb,ro,me,ao,sh,sss);
#if defined(CLOTH)||defined(LEAF)
  c+=alb/PI*uSunE.rgb*sh*max(-dot(N,uSun.xyz),0.)*.38;
#endif
  c=fogIt(c,vW);
  o=vec4(c,1.);
#ifdef WHIP
  o.a=uP.x;
#endif
#ifdef A2C
  o.a=tx.a;
#endif
}`;
// ============================================================ CARRO
SH.carFS = SH.frame + SH.light + `
in vec3 vW;in vec3 vN;in vec2 vUV;in vec4 vC;in vec4 vM;in vec3 vL;out vec4 o;
uniform sampler2D uTex,uSS; uniform vec4 uP; // máscara de desfoque, freio, sujeira, água
uniform vec4 uP2; // farol, altura do chão, vidro/interior, detalhe
void main(){
  vec3 V=uCam.xyz-vW;float D=length(V);V/=D;vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;
  float id=floor(vM.a*255.+.5),ro=vM.r,me=vM.g,coat=vM.b,ao=vC.a;vec3 alb=vC.rgb;vec3 em=vec3(0.);
  if(id==3.&&!gl_FrontFacing){alb=vec3(.004);ro=.9;}else if(id==1.||id==3.){vec4 t=texture(uTex,vUV);alb=pow(t.rgb,vec3(2.2));if(id==1.)coat*=t.a;}
  float sh=shadow(vW,N);
  float nv=max(dot(N,V),.02);
#ifdef GLASS
  vec3 R=reflect(-V,N);float F=.04+.96*pow5(1.-nv);vec3 e=envSharp(R);vec3 H=normalize(uSun.xyz+V);
  float du=texture(uSS,vL.xy*.9+vL.z*.3).b,dd=clamp(smoothstep(.30,.75,du+uP.z*.35-.25)*uP.z,0.,1.)*.40;
  vec3 c=e*F+uSunE.rgb*sh*min(ggx(max(dot(N,H),0.),.004)*.25,60.)*F;
  vec3 dc=vec3(.50,.41,.30)*(max(dot(N,uSun.xyz),0.)*uSunE.rgb*sh/PI+shIrr(N));
  float al=mix(uP2.z,1.,F);c+=vec3(.010,.012,.012)*(1.-F)*al*shIrr(N)*6.;c=mix(c,dc,dd);al=mix(al,1.,dd);
  c=fogIt(c,vW);o=vec4(c,al);
#else
  // --- poeira de areia: mais embaixo, atrás e em faces voltadas para cima
  float n1=texture(uSS,vL.xy*.55+vL.z*.21).b,n2=texture(uSS,vL.zy*1.9+vL.x*.4).b;
  float low=uP2.w>1.5?.62:smoothstep(1.25,.25,vL.y),dust=low*.85+.18*smoothstep(-1.2,-2.4,vL.x)+.22*max(N.y,0.);
  dust=clamp(smoothstep(.38,.88,dust*1.05+(n1-.5)*.85+(n2-.5)*.45+uP.z*.30-.10)*uP.z*1.12,0.,1.);if(id>=10.)dust*=.35;if(coat<.05&&id<1.)dust=min(dust*1.15,1.);
  vec3 dc=vec3(.50,.405,.285)*(.80+.40*n2);
  float wt=uP.w*smoothstep(1.3,.3,vL.y);dc*=mix(1.,.45,wt);
  alb=mix(alb,dc,dust*.93);ro=mix(ro,mix(.95,.35,wt),dust);me*=1.-dust;coat*=1.-dust;
  if(id==10.){em=vec3(1.,.035,.015)*(.05+uP.y*.85)*(.55+.45*step(.35,fract(vUV.y*5.)));ro=.12;coat=.8;}
  if(id==11.){em=vec3(1.,.95,.85)*uP2.x;}
  if(id==12.){em=pow(texture(uTex,vUV).rgb,vec3(2.2))*.22;alb=vec3(.01);ro=.2;}
  if(id==13.){em=vec3(1.,.35,.02)*.05;}
  float gh=clamp((vW.y-uP2.y)*.9+.25,0.,1.);
  vec3 c=shade(N,V,alb,ro,me,ao*mix(1.,gh,.35*max(-N.y*.8+.4,0.)),sh,0.);
  // --- verniz da pintura
  if(coat>.03){vec3 R=reflect(-V,N);float F=(.04+.96*pow5(1.-nv))*coat;vec3 e=uP2.w>.5&&uP2.w<1.5?envSharp(R):envMap(R,.05);
    if(R.y<0.)e*=mix(.35,1.,gh);vec3 H=normalize(uSun.xyz+V);float nh=max(dot(N,H),0.),nl=max(dot(N,uSun.xyz),0.);
    c=c*(1.-F)+e*F*clamp(ao*1.4-.15,0.,1.)+uSunE.rgb*sh*nl*(min(ggx(nh,.0032)*visG(nl,nv,.0032),90.)*(.04+.96*pow5(1.-max(dot(V,H),0.)))*coat+min(ggx(nh,.09)*visG(nl,nv,.09),8.)*.05*coat*vec3(1.,.75,.65));}
  c+=em;c=fogIt(c,vW);o=vec4(c,uP.x);
#endif
}`;
// ============================================================ MARCAS DE PNEU (multiplicam a areia)
SH.trkVS = SH.frame + SH.rut + `in vec3 aP;in vec4 aN;in vec4 aUV;out vec3 vW;out vec4 vU;out vec4 vK;void main(){vW=aP;vec2 rc=aP.xz-vec2(aN.y,-aN.x)*.185*aUV.x;vW.y+=min(rutV(rc),0.);vU=aUV;vK=aN;vec4 c=uVP*vec4(vW,1.);c.z-=.00035*c.w+.0006;gl_Position=c;}`;
SH.trkFS = SH.frame + `in vec3 vW;in vec4 vU;in vec4 vK;out vec4 o;
void main(){float u=vU.x,v=vU.y,a=vU.z,wet=vU.w;float D=distance(uCam.xyz,vW);
  float lug=smoothstep(.25,.6,abs(fract(v*4.2+abs(u)*.55)-.5)*2.)*smoothstep(.88,.66,abs(u));
  float in_=smoothstep(1.,.70,abs(u));
  float su=(smoothstep(.55,.72,abs(u))-smoothstep(.80,.98,abs(u))*1.5)*sign(u)*.62;    // parede do sulco
  float sl=(fract(v*4.2+abs(u)*.55)>.5?1.:-1.)*.30*smoothstep(.72,.5,abs(u))*smoothstep(30.,6.,D);
  vec3 T=normalize(vec3(vK.x,0.,vK.y)),B=vec3(-T.z,0.,T.x);
  vec3 N=normalize(vec3(0.,1.,0.)+B*su+T*sl);float r=max(dot(N,uSun.xyz),.05)/uSun.y;
  r=mix(1.,r,.85)*mix(1.,.80,in_*(1.-lug*.5));r=mix(r,mix(1.,.86,in_),wet);
  o=vec4(vec3(mix(1.,r,a*smoothstep(140.,50.,D))*.5),1.);}`;
// ============================================================ PARTÍCULAS (poeira, água, areia)
SH.parVS = SH.frame + `in vec2 aP;in vec4 iA;in vec4 iB;in vec4 iC;out vec2 vU;out vec4 vK;out vec3 vW;out vec4 vX;uniform vec4 uR3[2];
void main(){vec3 R=uR3[0].xyz,U=uR3[1].xyz;float a=iB.y,c=cos(a),s=sin(a);vec2 q=mat2(c,s,-s,c)*aP;float sz=iA.w;vec3 w=iA.xyz;
  if(iC.w>1.5){ // gota esticada pela velocidade
    vec3 v=iC.xyz;vec3 Fv=normalize(w-uCam.xyz);vec3 ax=normalize(v+vec3(0.,1e-3,0.)),sd=normalize(cross(ax,Fv));w+=ax*aP.y*(sz+min(length(v),45.)*.0050)+sd*aP.x*sz;}
  else w+=(R*q.x+U*q.y)*sz;
  vU=aP*.5+.5;vK=iB;vX=iC;vW=w;gl_Position=uVP*vec4(w,1.);}`;
SH.parFS = SH.frame + SH.light + `in vec2 vU;in vec4 vK;in vec3 vW;in vec4 vX;out vec4 o;uniform sampler2D uSS,uFoam;
void main(){vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;float k=vX.w,al=vK.x;vec3 L=uSun.xyz,V=normalize(uCam.xyz-vW);
  float n=texture(uSS,vU*.23+vK.z*vec2(.37,.71)).b*.6+texture(uSS,vU*.61+vK.z*vec2(.77,.13)-vK.w*.02).b*.4;
  float sh=shadow(vW,vec3(0.,1.,0.));vec3 c;float a;
  if(k<.5){ // poeira
    a=smoothstep(1.,.15,r+(n-.5)*1.15)*al;a*=smoothstep(.0,.55,vW.y-vX.x);
    vec3 N=normalize(vec3(0.,.35,0.)+cross(vec3(0.,1.,0.),V)*q.x+vec3(0.,1.,0.)*q.y+V*sqrt(max(1.-r*r,0.))*.8);
    float ph=pow(max(dot(-V,L),0.),6.)*.55;vec3 cl=vec3(.60,.49,.355);
    c=cl*(uSunE.rgb*(max(dot(N,L)*.5+.5,0.)*.82+ph)*mix(.32,1.,sh)/PI+shIrr(N));
  }else if(k<1.5){ // névoa d'água
    a=smoothstep(1.,.1,r+(n-.5)*1.5)*al;a*=smoothstep(.0,.35,vW.y-vX.x);float ph=pow(max(dot(-V,L),0.),5.)*.9;
    c=vec3(.88,.91,.92)*(uSunE.rgb*(.62+ph)*mix(.35,1.,sh)/PI+shIrr(vec3(0.,1.,0.)));
  }else{ // gotas
    float z=sqrt(max(1.-r*r,0.));vec3 N=normalize(cross(vec3(0.,1.,0.),V)*q.x+vec3(0.,1.,0.)*q.y+V*z);
    if(vK.w>.5){a=al*smoothstep(1.,.7,r);c=vec3(.42,.335,.235)*(uSunE.rgb*max(dot(N,L),0.)*sh/PI+shIrr(N));}
    else{float F=.05+.95*pow5(1.-z);a=al*smoothstep(1.,.75,r)*(.30+.6*F);c=envMap(reflect(-V,N),.05)*F*1.6+vec3(.55,.62,.62)*(shIrr(N)*.8+uSunE.rgb*.10*sh)+uSunE.rgb*sh*smoothstep(.93,1.,dot(N,normalize(L+V)))*2.5;}
  }
  c=fogIt(c,vW);o=vec4(c*a,a);}`;
// ============================================================ PÓS
SH.fsVS = `out vec2 vU;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vU=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
// profundidade de campo (só no trailer): junta amostras cujo próprio borrão alcança o ponto
SH.dofFS = SH.frame + `in vec2 vU;out vec4 o;uniform sampler2D uT,uD;uniform vec4 uP; // foco (m), abertura (px no infinito), raio máximo (px), pontos
float lz(float z){float n=uMisc.x,f=uMisc.y;return 2.*n*f/(f+n-(z*2.-1.)*(f-n));}
float cc(float z){return clamp(uP.y*(1.-uP.x/max(z,.02)),-uP.z,uP.z);}
void main(){vec3 c0=texture(uT,vU).rgb;float z0=lz(textureLod(uD,vU,0.).r),r0=abs(cc(z0)),N=uP.w,a=ign(gl_FragCoord.xy)*6.2831853;vec3 s=c0;float w0=1.,fg=0.;
  for(float i=0.;i<N;i++){float r=sqrt((i+.5)/N)*uP.z,g=i*2.399963+a*.15;vec2 u=vU+vec2(cos(g),sin(g))*r*uRes.zw;float z=lz(textureLod(uD,u,0.).r),k=abs(cc(z));vec3 c=textureLod(uT,u,clamp(log2(max(min(k,uP.z)*.40,1.)),0.,2.6)).rgb;
    float w=smoothstep(r-1.2,r+1.2,k);if(z>z0*1.01)w=min(w,smoothstep(r-1.2,r+1.2,r0));else if(z<z0*.97)fg+=w;w*=1.+min(max(c.r,max(c.g,c.b)),3.)*2.2;s+=c*w;w0+=w;}
  o=vec4(s/w0,max(r0,min(fg/N*3.,1.)*uP.z*.5));}`;
SH.dofMix = SH.frame + `in vec2 vU;out vec4 o;uniform sampler2D uT,uD,uB;uniform vec4 uP;
float lz(float z){float n=uMisc.x,f=uMisc.y;return 2.*n*f/(f+n-(z*2.-1.)*(f-n));}
void main(){vec4 c=textureLod(uT,vU,0.),b=texture(uB,vU);float r=abs(clamp(uP.y*(1.-uP.x/max(lz(textureLod(uD,vU,0.).r),.02)),-uP.z,uP.z));o=vec4(mix(c.rgb,b.rgb,smoothstep(.7,2.3,max(r,min(b.a,uP.z)*step(1.6,b.a)*.9))),c.a);}`;
SH.downFS = `in vec2 vU;out vec4 o;uniform sampler2D uT;uniform vec4 uP;
void main(){vec2 h=uP.xy;vec3 a=texture(uT,vU).rgb*4.;a+=texture(uT,vU+h*vec2(-1.,-1.)).rgb+texture(uT,vU+h*vec2(1.,-1.)).rgb+texture(uT,vU+h*vec2(-1.,1.)).rgb+texture(uT,vU+h).rgb;a/=8.;
  if(uP.z>.5){float l=max(a.r,max(a.g,a.b));a*=smoothstep(.10,.55,l)*.85+.15;a=min(a,vec3(4.));}o=vec4(a,1.);}`;
SH.upFS = `in vec2 vU;out vec4 o;uniform sampler2D uT;uniform vec4 uP;
void main(){vec2 h=uP.xy;vec3 a=texture(uT,vU+vec2(-2.*h.x,0.)).rgb+texture(uT,vU+vec2(2.*h.x,0.)).rgb+texture(uT,vU+vec2(0.,2.*h.y)).rgb+texture(uT,vU+vec2(0.,-2.*h.y)).rgb;a+=2.*(texture(uT,vU+vec2(-h.x,h.y)).rgb+texture(uT,vU+h).rgb+texture(uT,vU+vec2(h.x,-h.y)).rgb+texture(uT,vU-h).rgb);o=vec4(a/12.*uP.z,1.);}`;
SH.finFS = SH.frame + `in vec2 vU;out vec4 o;uniform sampler2D uT,uD,uB;uniform vec4 uP;uniform vec4 uQ; // blur, bloom, fade, grão | água na lente, saturação
vec3 aces(vec3 c){c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c;vec3 a=c*(c+.0245786)-.000090537,b=c*(.983729*c+.4329510)+.238081;c=a/b;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);}
void main(){
  vec2 uv=vU;vec4 b=texture(uT,uv);vec3 c=b.rgb;
#ifdef MBLUR
  if(uP.x>.001){float z=texture(uD,uv).r;vec4 w=uInvVP*vec4(uv*2.-1.,z*2.-1.,1.);w/=w.w;vec4 q=uPrevVP*w;vec2 v=(uv-(q.xy/q.w*.5+.5))*uP.x*(b.a>.5?1.:b.a*2.);
    float l=length(v);v*=min(1.,.045/max(l,1e-5));if(l*uRes.x>1.2){float j=ign(gl_FragCoord.xy),n=1.;for(int i=0;i<MBLUR;i++){vec2 k=uv+v*((float(i)+j)/float(MBLUR)-.5);vec4 s=textureLod(uT,k,0.);float g=b.a>.5?step(.5,s.a):step(s.a,.5);c+=s.rgb*g;n+=g;}c/=n;}}
#endif
  c+=texture(uB,uv).rgb*uP.y;
  vec2 e=uv-.5;c*=1.-dot(e,e)*.42;
  c=aces(c*uSun.w);
  c=pow(c,vec3(1./2.2));
  float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,uQ.y);c=mix(c,c*c*(3.-2.*c),.16);
  c+=(h12(gl_FragCoord.xy+uWind.w*17.)-.5)*uP.w;c*=uP.z;
  o=vec4(c,1.);}`;
SH.fxaaFS = `in vec2 vU;out vec4 o;uniform sampler2D uT;uniform vec4 uP;
void main(){vec2 h=uP.xy;vec3 m=texture(uT,vU).rgb;const vec3 L=vec3(.299,.587,.114);float a=dot(texture(uT,vU+h*vec2(-1.,-1.)).rgb,L),b=dot(texture(uT,vU+h*vec2(1.,-1.)).rgb,L),c=dot(texture(uT,vU+h*vec2(-1.,1.)).rgb,L),d=dot(texture(uT,vU+h).rgb,L),e=dot(m,L);
  float mn=min(e,min(min(a,b),min(c,d))),mx=max(e,max(max(a,b),max(c,d)));vec2 g=vec2(-((a+b)-(c+d)),(a+c)-(b+d));float r=max((a+b+c+d)*.03125,.0078125),k=1./(min(abs(g.x),abs(g.y))+r);g=clamp(g*k,-8.,8.)*h;
  vec3 A=.5*(texture(uT,vU+g*(1./3.-.5)).rgb+texture(uT,vU+g*(2./3.-.5)).rgb),B=A*.5+.25*(texture(uT,vU-g*.5).rgb+texture(uT,vU+g*.5).rgb);float l=dot(B,L);o=vec4(l<mn||l>mx?A:B,1.);}`;
