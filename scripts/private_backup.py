"""Back up only encrypted .dtbook files to a verified private GitHub repository."""
import argparse
from pathlib import Path
import hashlib
import json
import re
import subprocess
import tempfile

def api(endpoint, *args, raw=False):
    cmd = ['gh', 'api', '--hostname', 'github.com', endpoint, *args]
    result = subprocess.run(cmd, capture_output=True, check=True, timeout=150)
    return result.stdout if raw else json.loads(result.stdout)

def private(repo):
    if not re.fullmatch(r'[a-zA-Z0-9-]+/[a-zA-Z0-9_.-]+', repo) or repo.endswith(('/.','/..')):
        raise ValueError('Use owner/repository')
    r=api('repos/'+repo)
    if r.get('private') is not True or r.get('visibility')!='private' or r.get('full_name','').lower()!=repo.lower():
        raise ValueError('A matching private repository is required.')
    return 'repos/'+repo+'/contents/books/'

def upload(repo, path):
    if path.suffix.lower()!='.dtbook' or not 52<path.stat().st_size<=95*1024*1024:
        raise ValueError('Select an encrypted .dtbook under 95 MiB.')
    with path.open('rb') as f:
        if f.read(8) not in (b'DTBOOK1\n', b'DTBOOK2\n'):
            raise ValueError('Invalid backup.')
    import base64
    payload=path.read_bytes()
    name=hashlib.sha256(payload).hexdigest()+'.dtbook'
    dest=private(repo)+name
    with tempfile.TemporaryDirectory() as tmp:
        body=Path(tmp)/'payload.json'
        body.write_text(json.dumps(dict(message='Store encrypted study book',content=base64.b64encode(payload).decode())),encoding='utf-8')
        api(dest,'--method','PUT','--input',str(body))
    return name

def fetch(repo,name,path):
    if not re.fullmatch(r'[0-9a-f]{64}\.dtbook',name):
        raise ValueError('Use the backup ID including .dtbook')
    data=api(private(repo)+name,'-H','Accept: application/vnd.github.raw+json',raw=True)
    if not data.startswith((b'DTBOOK1\n', b'DTBOOK2\n')) or hashlib.sha256(data).hexdigest()!=name.split('.')[0]:
        raise ValueError('Invalid backup.')
    with path.open('xb') as f:
        f.write(data)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('repo')
    p.add_argument('file',type=Path)
    p.add_argument('--restore')
    args=p.parse_args()
    try:
        if args.restore:
            fetch(args.repo,args.restore,args.file)
        else:
            print(upload(args.repo,args.file))
    except (OSError, ValueError,subprocess.CalledProcessError) as e:
        p.exit(1,'Failed. Check the file, private repository and GitHub CLI login. '+str(e)+'\n')
