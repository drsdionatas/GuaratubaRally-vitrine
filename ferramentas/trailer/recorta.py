# junta foto e recorte: carros soltos do fundo, com transparência, para o letreiro passar atrás
import os,subprocess,sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
AQ=os.path.dirname(os.path.abspath(__file__));R=os.path.join(AQ,'..','..','');os.chdir(AQ);os.makedirs('fq',exist_ok=True)
def faz(n,video=None,janelas=True):
    M=np.asarray(Image.open(f'masc/{n}.png').convert('RGB')).astype(np.float32)/255;m=M[...,0].copy();rf=M[...,1]
    if video: subprocess.run(['ffmpeg','-y','-v','error','-i',R+video,'-frames:v','1','fq/t.png'],check=True);im=Image.open('fq/t.png').convert('RGB')
    else: im=Image.open(R+f'img/{n}.webp').convert('RGB')
    if janelas:  # vidros contam como carro (só buracos pequenos, a gaiola da caçamba fica vazada)
        b=m>.5;f=nd.binary_fill_holes(b)&~b;lab,k=nd.label(f);tam=nd.sum(f,lab,range(1,k+1)) if k else [];lim=janelas if janelas is not True else 1e9
        for i,t in enumerate(tam,1):
            if t<lim: m[lab==i]=1
    a=np.asarray(Image.fromarray((m*255).astype(np.uint8)).resize(im.size,Image.LANCZOS)).astype(np.float32)/255
    c=np.asarray(im).astype(np.float32)
    # tira a cor do céu da borda: usa a cor do ponto de dentro mais próximo
    d=nd.binary_erosion(a>.985,iterations=1);i=nd.distance_transform_edt(~d,return_distances=False,return_indices=True);bo=(a>0)&~d;lum=c.max(2)
    c2=c.copy();c2[bo]=c[i[0][bo],i[1][bo]]
    # clarão dos faróis continua por cima das letras
    luz=np.clip((c.min(2)-225)/30,0,1)*(a>.5);h=im.size[1];g=nd.gaussian_filter(luz,h*.006)*1.5+nd.gaussian_filter(luz,h*.016)*1.1;g=np.clip(g,0,.75)*(1-a);A=a+g;ex=(g>.004)
    cor=(c2*a[...,None]+np.array([255,252,244.])*g[...,None])/np.maximum(A,1e-4)[...,None];c2[ex]=cor[ex]
    o=np.dstack([np.clip(c2,0,255),np.clip(A,0,1)*255]).round().astype(np.uint8);o[o[...,3]==0]=0;p=R+f'img/{n}-r.webp';Image.fromarray(o,'RGBA').save(p,quality=80,alpha_quality=88,method=6);print(n,im.size,os.path.getsize(p)//1024,'KB')
    # onde o reflexo das letras pode aparecer: menos no carro e no reflexo do carro (borrado, como na areia)
    e=nd.gaussian_filter(rf,(h*.012,h*.006));lv=np.clip(1-1.25*e,0,1)*(1-m);q=Image.fromarray((lv*255).astype(np.uint8)).resize((im.size[0]//2,im.size[1]//2),Image.LANCZOS);z=Image.new('RGBA',q.size,(0,0,0,0));z.putalpha(q);p=R+f'img/{n}-m.webp';z.save(p,quality=60,alpha_quality=70,method=6);print('   reflexo',os.path.getsize(p)//1024,'KB')
faz('capa','video/capa.mp4');faz('capa_pe','video/capa_pe.mp4')
for n in ('guara','siri','papagaio','bemtevi'):
    for s in ('','-p'): faz('carro-'+n+s)
