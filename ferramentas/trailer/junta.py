# junta as cenas, o preto e o cartão final; põe o som; gera a versão para a internet
import subprocess, os, sys
from som import CENAS, AQ
os.chdir(AQ);X='-c:v libx264 -preset veryfast -crf 14 -pix_fmt yuv420p -r 24'.split();run=lambda *a:subprocess.run([str(x) for x in a],check=True)
L=[]
for n,k in CENAS:
    f=f'filme/{n}.mp4'
    if n in ('_p1','_p2','_p3'): run('ffmpeg','-y','-v','error','-f','lavfi','-i','color=c=black:s=1280x536:r=24','-frames:v',k,*X,f)
    elif n=='_fim': run('ffmpeg','-y','-v','error','-framerate','24','-i','cartao.png','-vf',f'format=yuv420p,loop=-1:1,trim=end_frame={k},fade=t=in:st=0:d=0.12:color=white,fade=t=out:st={k/24-.5:.3f}:d=0.5',*X,f)
    q=int(subprocess.run(['ffprobe','-v','error','-count_packets','-select_streams','v','-show_entries','stream=nb_read_packets','-of','csv=p=0',f],capture_output=True,text=True).stdout.strip().strip(','))
    assert q==k,(n,q,k); L.append(f"file '{f}'")
open('lista.txt','w').write('\n'.join(L)+'\n');run('ffmpeg','-y','-v','error','-f','concat','-safe','0','-i','lista.txt','-c','copy','bruto.mp4')
if '--so-som' not in sys.argv: run('ffmpeg','-y','-v','error','-i','bruto.mp4','-vf','hqdn3d=1.6:1.2:4:3','-c:v','libx264','-preset','veryfast','-crf','23','-maxrate','3400k','-bufsize','7000k','-profile:v','high','-pix_fmt','yuv420p','-g','48','-an','web.mp4')
run('ffmpeg','-y','-v','error','-i','web.mp4','-i','mix.wav','-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','192k','-shortest','-movflags','+faststart','trailer.mp4')
print(os.path.getsize('trailer.mp4')/1e6,'MB');print(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration,bit_rate:stream=codec_name,width,height,r_frame_rate','-of','default=nw=1','trailer.mp4'],capture_output=True,text=True).stdout)
