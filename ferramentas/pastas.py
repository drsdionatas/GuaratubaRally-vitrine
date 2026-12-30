import os
AQUI = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.environ.get('ASSETS') or os.path.join(AQUI, '..', 'jogar', 'assets')
ASSETS = os.path.join(ASSETS, '')
TMP = os.path.join(AQUI, 'tmp', '')
os.makedirs(TMP, exist_ok=True)
os.makedirs(ASSETS, exist_ok=True)
