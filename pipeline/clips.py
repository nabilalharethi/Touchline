"""Pack the test game's 6.4 s clips in a compact, dependency-free delta format."""
from extract import *
import base64

def encode(frames):
    data=bytearray()
    last=[0]*46
    for frame in frames:
        for i,k in enumerate(frame):
            diff=k-last[i]
            last[i]=k
            n=2*diff if diff>=0 else -2*diff-1
            while n>127:
                data.append(128+(n&127));n>>=7
            data.append(n)
    return base64.b64encode(data).decode('ascii')

def export(raw):
    game=json.loads((raw/(TEST+'.processed.json')).read_text(encoding='utf-8'))
    tree=ET.parse(raw/(TEST+'.info.xml'))
    teams=[]
    for team in game['teams']:
        players=next(t for t in tree.findall('.//Team') if t.get('TeamName')==team)
        teams.append({p.get('ShirtNumber'):(p.get('LastName') or p.get('Shortname')) for p in players.findall('.//Player') if p.get('ShirtNumber')})
    rows=sorted(game['rows'],key=lambda x:(x['half'],x['second'],x['id']))
    for r in rows:
        r.pop('input');r.pop('offset')
        r['track']=encode(r.pop('frames'))
    payload=json.dumps(dict(roster=teams,clips=rows),ensure_ascii=False,separators=(',',':'))
    (ROOT/'dist/clips.js').write_text('/* DFL | Bassek et al. 2025 | CC BY 4.0 | Derived 6.25 Hz excerpts. See SOURCES.md */\nglobalThis.TouchData='+payload+';\n',encoding='utf-8')
    print(teams,len(rows))
if __name__=='__main__':export(Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/'raw')
