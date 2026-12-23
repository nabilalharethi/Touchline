"""Build a self-contained HTML copy without a server or external requests."""
from pathlib import Path
from base64 import b64encode
import re,sys
ROOT=Path(__file__).resolve().parents[1]
src=ROOT/'dist'
def uri(path):
    kind={'.woff':'font/woff','.ttf':'font/ttf','.svg':'image/svg+xml'}[path.suffix]
    return 'data:'+kind+';base64,'+b64encode(path.read_bytes()).decode('ascii')
def bundle(out):
    text=(src/'index.html').read_text(encoding='utf-8')
    css=(src/'style.css').read_text(encoding='utf-8')
    css=re.sub(r'url\((fonts/[^)]+)\)',lambda x:'url('+uri(src/x[1])+')',css)
    text=text.replace('mark.svg',uri(src/'mark.svg')).replace('<link rel="stylesheet" href="style.css">','<style>'+css+'</style>')
    scripts=re.findall(r'<script defer src="([^"]+)"></script>',text)
    text=re.sub(r'<script defer src="([^"]+)"></script>','',text)
    code=''.join('<script>'+(src/f).read_text(encoding='utf-8')+'</script>' for f in scripts)
    notices='\n\n'.join(f.read_text(encoding='utf-8') for f in sorted((src/'fonts').glob('*.txt')))
    assert '</script' not in notices.lower()
    text=text.replace('</body>',code+'<script type="text/plain" id="font-licenses">'+notices+'</script></body>')
    assert len(scripts)==5 and '<script defer src' not in text and 'url(fonts/' not in text
    out.write_text(text,encoding='utf-8')
    print(out.name,out.stat().st_size)
if __name__=='__main__':bundle(Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/'Touchline.html')
