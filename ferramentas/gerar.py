# Gera de novo todas as imagens de assets/. Uso: python3 gerar.py  (ou python3 gerar.py areia agua)
# Precisa de: pip install numpy scipy numba pillow
import subprocess, sys, os, time
ORDEM = ['serra', 'ceu', 'ambiente', 'areia', 'agua']  # ceu usa a serra; ambiente usa o ceu
for nome in (sys.argv[1:] or ORDEM):
    t = time.time(); print('==', nome, flush=True)
    subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), nome + '.py')], check=True)
    print('   %.0f s' % (time.time() - t), flush=True)
