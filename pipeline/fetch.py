"""Download the seven official match filesets and check publisher-supplied MD5 transfer checksums."""
import hashlib, json, os, subprocess, sys
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
ROOT=Path(__file__).resolve().parents[1]
def main(folder):
    folder.mkdir(exist_ok=True,parents=True)
    records=json.loads((ROOT/'data/sources.json').read_text())
    def valid(p,item):
        if not p.exists() or p.stat().st_size!=item['size']:return False
        with open(p,'rb') as f:return hashlib.file_digest(f,'md5').hexdigest()==item['md5']
    def fetch(item):
        out=folder/item['file']
        if valid(out,item):return
        temp=out.with_suffix('.partial')
        subprocess.run(['curl','-fsSL','--max-time','360','--retry','2','-o',str(temp),item['url']],check=True)
        if not valid(temp,item):raise ValueError('Transfer checksum mismatch '+str(out))
        os.replace(temp,out);print('Verified',out.name,flush=True)
    with ThreadPoolExecutor(3) as pool:list(pool.map(fetch,records))
if __name__=='__main__':main(Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/'raw')
