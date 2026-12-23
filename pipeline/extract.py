"""Align DFL event tags with local ball contacts. Repack only anonymous number markers."""
from pathlib import Path
import math,sys,datetime as dt,json,re,xml.etree.ElementTree as ET
import numpy as np
from collections import Counter
ROOT=Path(__file__).resolve().parents[1]
TEST='J03WMX'
VAL='J03WR9'
FPS=25
def epoch(t):return dt.datetime.fromisoformat(t).timestamp()

def frames(raw):
    """Parse the publisher's fixed-order XML blocks without building an enormous DOM."""
    by_half={}
    with open(raw,'rb') as f:
        for line in f:
            if b'<FrameSet ' not in line:continue
            attr=ET.fromstring(line.strip()[:-1]+b'/>')
            half=attr.get('GameSection')
            team=attr.get('TeamId')
            if team=='referee':continue
            key='ball' if team=='BALL' else attr.get('PersonId')
            block=[]
            for row in f:
                if b'</FrameSet' in row:break
                if b'<Frame ' in row:block.append(row)
            if not block:continue
            seq=b''.join(block)
            pairs=re.findall(rb'<Frame N="([0-9]+)" T="[^"]+" X="([.0-9-]+)" Y="([.0-9-]+)"',seq)
            if len(pairs)!=len(block):raise ValueError('Unexpected frame schema')
            a=np.asarray(pairs,dtype=np.float64)
            origin=epoch(ET.fromstring(block[0]).get('T'))
            sec=by_half.setdefault(half,dict())
            sec[key]=(int(a[0,0]),origin,a)
    for half,allframes in by_half.items():
        first,origin,ball=allframes['ball']
        size=1+int(ball[-1,0])-first
        tracks={}
        for pid,(start,time,frameset) in allframes.items():
            track=np.full((size,2),np.nan)
            idx=frameset[:,0].astype(int)-first
            ok=(idx>=0)&(idx<size)
            track[idx[ok]]=frameset[ok,1:3]
            tracks[pid]=track
        yield half,origin,tracks

def contact(t0,ball,passer,source):
    cand=np.arange(max(12,t0-80),min(len(ball)-5,t0+81))
    if not cand.size:return None
    d=lambda x:np.linalg.norm(x,axis=1)
    gap=d(ball[cand]-passer[cand])
    change=d(ball[cand+3]+ball[cand-3]-2*ball[cand])
    # Reward a velocity change near the logged release location and time.
    offset=d(ball[cand]-source)
    cost=gap+.36*offset+.028*abs(cand-t0)-.72*np.minimum(change,3.8)
    if not np.isfinite(cost).any():return None
    j=np.nanargmin(cost)
    if gap[j]>1.35 or abs(int(cand[j])-t0)>=80 or offset[j]>5:return None
    return int(cand[j])

def one(raw,match):
    info=ET.parse(raw/(match+'.info.xml'))
    game=info.find('.//General')
    env=info.find('.//Environment')
    w,h=float(env.get('PitchX')),float(env.get('PitchY'))
    assert w==105 and h==68, (match,w,h)
    clubs=[game.get('GuestTeamId'),game.get('HomeTeamId')]
    names=[game.get('GuestTeamName'),game.get('HomeTeamName')]
    numbers={p.get('PersonId'):int(p.get('ShirtNumber')) for p in info.findall('.//Player') if p.get('ShirtNumber')}
    side={p.get('PersonId'):club.get('TeamId') for club in info.findall('.//Team') for p in club.findall('.//Player')}
    events=ET.parse(raw/(match+'.events.xml')).getroot()
    rows=[];stats=Counter()
    for half,origin,tracks in frames(raw/(match+'.pos.xml')):
        second=half=='secondHalf'
        kickoff=next(ev for ev in events if ev.find('KickOff') is not None and ev.find('KickOff').get('GameSection')==half)
        left=kickoff.find('KickOff').get('TeamLeft')
        kick=epoch(kickoff.get('EventTime'))
        b=tracks['ball']
        for ev in events:
            play=ev.find('Play')
            if play is None or play.find('Pass') is None or play.get('FromOpenPlay')!='true':continue
            time=epoch(ev.get('EventTime'))
            t0=round((time-origin)*FPS)
            if t0<0 or t0>=len(b):continue
            stats['open']+=1
            ok=play.get('Evaluation')=='successfullyCompleted'
            if not ok and play.get('Evaluation')!='unsuccessful':continue
            pid=play.get('Player');rid=play.get('Recipient');team=play.get('Team')
            if pid not in tracks or ev.get('X-Position') is None:continue
            start=np.array([float(ev.get('X-Position'))-w/2,float(ev.get('Y-Position'))-h/2])
            at=contact(t0,b,tracks[pid],start)
            if at is None:continue
            stats['aligned']+=1
            snap=at-8
            if at<80 or at+80>=len(b):continue
            active=[p for p in tracks if p in side and p in numbers and np.isfinite(tracks[p][snap,0])]
            mates=sorted([p for p in active if side[p]==team and p!=pid],key=numbers.get)
            opp=sorted([p for p in active if side[p]!=team],key=numbers.get)
            if pid not in active or len(mates)!=10 or len(opp)!=11:continue
            if ok and rid not in mates:continue
            order=[pid]+mates+opp
            pos=np.stack([tracks[p][at-80:at+81:4] for p in order+['ball']],1)
            if not np.isfinite(pos[[15,18]]).all():continue
            # Rotate each possession to attack right. Convert to top-left origin, metres.
            pos=pos*([1,-1] if team==left else [-1,1])+[w/2,h/2]
            # Require all players at the input frames. Only replay frames may be padded at substitutions.
            if not np.isfinite(pos).all():
                for p in range(23):
                    good=np.flatnonzero(np.isfinite(pos[:,p,0]))
                    for z in range(2):pos[:,p,z]=np.interp(np.arange(41),good,pos[good,p,z])
            seq=np.round(pos*10).astype(int)
            row=dict(id=ev.get('EventId'),team=clubs.index(team),half=2 if second else 1,second=round(time-kick)+(2700 if second else 0),numbers=[numbers[p] for p in order],outcome=(mates.index(rid)+1) if ok else 0,offset=at-t0)
            row['input']=seq[[15,18],:22].tolist()
            if match==TEST:row['frames']=seq.reshape(41,-1).tolist()
            stats['kept']+=1;stats['completed']+=ok
            rows.append(row)
    result=dict(match=match,teams=names,rows=rows,stats=dict(stats))
    print(match,names,dict(stats),flush=True)
    (raw/(match+'.processed.json')).write_text(json.dumps(result,separators=(',',':'),ensure_ascii=False),encoding='utf-8')
    return result

def compact(raw):
    games=[]
    for f in sorted(raw.glob('*.processed.json')):
        game=json.loads(f.read_text(encoding='utf-8'))
        for r in game['rows']:r.pop('frames',None)
        games.append(game)
    assert len(games)==7
    import gzip
    with open(ROOT/'data/decisions.json.gz','wb') as g:
        g.write(gzip.compress(json.dumps(games,separators=(',',':'),ensure_ascii=False).encode(),mtime=0))

if __name__=='__main__':
    raw=Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/'raw'
    if len(sys.argv)>2:
        for m in sys.argv[2:]:one(raw,m)
    else:
        for f in sorted(raw.glob('*.info.xml')):one(raw,f.name.split('.')[0])
        compact(raw)
