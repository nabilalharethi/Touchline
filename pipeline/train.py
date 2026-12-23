"""Small permutation-equivariant pass model. NumPy only. Run from repository root."""
import os
for key in ['OMP_NUM_THREADS','OPENBLAS_NUM_THREADS','MKL_NUM_THREADS']:os.environ[key]='1'
import numpy as np
from pathlib import Path
import gzip,json,csv
from extract import ROOT,TEST,VAL

def get_data():
    with gzip.open(ROOT/'data/decisions.json.gz','rt',encoding='utf-8') as f:games=json.load(f)
    return games,[dict(row,match=m['match']) for m in games for row in m['rows']]

def norm(x):return np.sqrt((x*x).sum(-1))
def features(inputs):
    v=(inputs[:,1]-inputs[:,0])/.48
    pos=inputs[:,1]
    p=pos[:,0:1];r=pos[:,1:11];d=pos[:,11:]
    h=r-p
    dist=np.maximum(.1,norm(h));ux,uy=(h/dist[:,:,None]).transpose(2,0,1)
    vel=v[:,1:11];vp=v[:,0:1]
    mark=norm(d[:,None,:,:]-r[:,:,None,:])
    pmark=norm(d-p)
    rel=d[:,None,:,:]-p[:,None,:,:]
    along=(rel*h[:,:,None,:]).sum(-1)/dist[:,:,None]**2
    lane=norm(rel-along.clip(0,1)[:,:,:,None]*h[:,:,None,:])
    crowd=lane.min(2)
    free=mark.min(2)
    # Messages from 11 defenders to each potential recipient. The gate emphasizes local interactions.
    gate=np.exp(-lane/5.)
    edges=np.stack([np.exp(-mark/5),np.exp(-lane/2),along.clip(-.5,1.5),
                    np.broadcast_to(np.exp(-pmark[:,None,:]/6),lane.shape),
                    (d[:,None,:,0]-r[:,:,None,0]).clip(-10,10)/10,
                    (v[:,None,11:,0]-vel[:,:,None,0]).clip(-10,10)/10],axis=-1)
    vv=lambda x:np.broadcast_to(x,dist.shape)
    nodes=np.stack([dist/30,np.log1p(dist)/3,h[:,:,0]/30,ux,abs(uy),r[:,:,0]/105,
      abs(r[:,:,1]-34)/34,(abs(r[:,:,1]-34)-abs(p[:,:,1]-34))/20,
      np.exp(-free/5),np.exp(-crowd/2),np.minimum(free,15)/10,np.minimum(crowd,8)/5,
      vel[:,:,0]/6,norm(vel)/6,(vel[:,:,0]*ux+vel[:,:,1]*uy)/6,
      (vp[:,:,0]*ux+vp[:,:,1]*uy)/6,
      vv(pmark.min(1,keepdims=True).clip(0,12)/8),vv(p[:,:,0]/105),
      (r[:,:,0]-np.partition(d[:,:,0],-2,axis=1)[:,-2,None]).clip(0,10)/4,
      vv(norm(vp)/6)],axis=2)
    summary=np.stack([p[:,0,0]/105,abs(p[:,0,1]-34)/34,pmark.min(1).clip(0,12)/8,
      np.exp(-pmark/5).sum(1),dist.min(1)/20,dist.mean(1)/30,np.exp(-free/5).mean(1),
      np.exp(-crowd/2).mean(1),norm(vp[:,0])/6,vp[:,0,0]/6,(dist<15).sum(1)/4,
      np.mean(np.exp(-dist/15)*(1-np.exp(-crowd/2)),axis=1)],1)
    return nodes,edges,gate,summary

def soft(x):
    z=np.exp(x-x.max(axis=1,keepdims=True))
    return z/z.sum(axis=1,keepdims=True)
def nll(p,y):return float(-np.log(np.maximum(1e-12,p[np.arange(len(y)),y])).mean())
def metric(p,y):
    ranks=np.argsort(-p,axis=1,kind='stable')
    rank=(ranks==y[:,None]).argmax(1)+1
    return dict(n=len(y),first=int(sum(rank==1)),three=int(sum(rank<=3)),top1=float((rank==1).mean()),top3=float((rank<=3).mean()),nll=nll(p,y))
def predict(w,x,e,g):
    a,b,c,h,j=w
    msg=np.tanh(e@a+b)
    pooled=(msg*g[:,:,:,None]).sum(2)/3
    mixed=np.concatenate([x,pooled],axis=2)
    hid=np.tanh(mixed@c+h)
    return (hid@j).squeeze(2),(msg,mixed,hid)
def gradients(w,x,e,g,y):
    scores,(msg,mixed,hid)=predict(w,x,e,g)
    ds=soft(scores)
    ds[np.arange(len(y)),y]-=1
    ds/=len(y)
    dv=hid.reshape(-1,hid.shape[-1]).T@ds.reshape(-1,1)
    dz=ds[:,:,None]*w[4].T*(1-hid**2)
    dc=mixed.reshape(-1,mixed.shape[-1]).T@dz.reshape(-1,dz.shape[-1])
    dpool=(dz@w[2].T)[:,:,x.shape[2]:]
    dm=dpool[:,:,None,:]*(1-msg**2)*g[:,:,:,None]/3
    da=e.reshape(-1,e.shape[-1]).T@dm.reshape(-1,dm.shape[-1])
    return [da,dm.sum((0,1,2)),dc,dz.sum((0,1)),dv]
def train(x,e,g,y,trainids,valid):
    rng=np.random.default_rng(42)
    w=[rng.normal(0,.35,(e.shape[-1],6)),np.zeros(6),rng.normal(0,.23,(x.shape[-1]+6,24)),np.zeros(24),rng.normal(0,.25,(24,1))]
    m=[np.zeros_like(p) for p in w];v=[p.copy() for p in m]
    step=0;best=np.inf
    for epoch in range(1,46):
        ids=rng.permutation(trainids)
        for t in range(0,len(ids),80):
            sub=ids[t:t+80]
            grad=gradients(w,x[sub],e[sub],g[sub],y[sub])
            step+=1
            for k,deriv in enumerate(grad):
                deriv+=.0006*w[k]
                m[k]=.9*m[k]+.1*deriv;v[k]=.999*v[k]+.001*deriv*deriv
                w[k]-=.009*(m[k]/(1-.9**step))/(np.sqrt(v[k]/(1-.999**step))+1e-8)
        score=predict(w,x[valid],e[valid],g[valid])[0]
        loss=nll(soft(score),y[valid])
        if loss<best:
            best=loss;weights=[a.copy() for a in w];bestepoch=epoch
    return weights,bestepoch

def fit_linear(x,y,ids):
    # Conditional logit over the same standardized candidate features, without neural messages.
    design=x[ids];target=y[ids]
    beta=np.zeros(x.shape[-1]);reg=np.eye(x.shape[-1])*10.
    for _ in range(14):
        probs=soft(design@beta)
        mean=(probs[:,:,None]*design).sum(axis=1)
        grad=(mean-design[np.arange(len(ids)),target]).sum(axis=0)+reg@beta
        r=(design-mean[:,None,:])*np.sqrt(probs[:,:,None])
        flat=r.reshape(-1,r.shape[-1])
        beta-=np.linalg.solve(flat.T@flat+reg,grad)
    return beta

def main():
    games,rows=get_data()
    team=np.array([r['match'] for r in rows])
    tr=(team!=TEST)&(team!=VAL);test=team==TEST;dev=team==VAL
    y=np.array([r['outcome'] for r in rows])-1
    trainids=np.flatnonzero(tr&(y>=0));valid=np.flatnonzero(dev&(y>=0));hold=np.flatnonzero(test&(y>=0))
    raw=np.array([r['input'] for r in rows])/10
    x,e,g,c=features(raw)
    mu=x[trainids].mean((0,1));sd=x[trainids].std((0,1)).clip(.045)
    distance=x[:,:,0]*30
    x=((x-mu)/sd).clip(-4,4)
    weights,epoch=train(x,e,g,y,trainids,valid)
    logits=predict(weights,x,e,g)[0]
    temp=min(np.arange(.6,1.81,.025),key=lambda t:nll(soft(logits[valid]/t),y[valid]))
    p=soft(logits/temp)
    fall=min(np.arange(2,32,.25),key=lambda t:nll(soft(-distance[valid]/t),y[valid]))
    ref=soft(-distance/fall)
    linear=x@fit_linear(x,y,trainids)
    lt=min(np.arange(.6,1.81,.025),key=lambda t:nll(soft(linear[valid]/t),y[valid]))
    linear_scores=metric(soft(linear[hold]/lt),y[hold])
    # Separate ridge logistic regression on the entire state for completion, including unsuccessful passes.
    u=c[tr].mean(0);s=c[tr].std(0).clip(.01)
    x0=np.c_[np.ones(len(rows)),((c-u)/s).clip(-4,4)]
    binary=(y>=0).astype(float);b=np.zeros(x0.shape[1]);penalty=np.eye(len(b))*12;penalty[0,0]=0
    sig=lambda z:1/(1+np.exp(-z))
    for _ in range(16):
        design=x0[tr];prob=sig(design@b)
        b-=np.linalg.solve((design.T*(prob*(1-prob)))@design+penalty,design.T@(prob-binary[tr])+penalty@b)
    q=sig(x0@b);baseline=binary[tr].mean()
    brier=lambda v:float(np.mean((v-binary[test])**2))
    report=dict(matches=[dict(id=m['match'],clubs=m['teams'],split='Test' if m['match']==TEST else 'Validation' if m['match']==VAL else 'Train',**m['stats']) for m in games],
       train=len(trainids),valid=len(valid),receiver=metric(p[hold],y[hold]),nearest=metric(ref[hold],y[hold]),linear=linear_scores,
       completion=dict(n=int(test.sum()),base_brier=brier(baseline),brier=brier(q[test]),train_rate=float(baseline),test_rate=float(binary[test].mean())),
       epoch=epoch,temperature=float(temp),baseline_scale=float(fall))
    model=dict(mu=mu.tolist(),sd=sd.tolist(),weights=[a.tolist() for a in weights],u=u.tolist(),s=s.tolist(),b=b.tolist(),report=report)
    (ROOT/'dist/model.js').write_text('globalThis.TouchModel='+json.dumps(model,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
    (ROOT/'results/metrics.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
    with open(ROOT/'results/predictions.csv','w',newline='') as f:
        writer=csv.writer(f);writer.writerow(['event','actual_shirt','completion','top_shirt','top_probability','nearest_shirt','rank'])
        for i in np.flatnonzero(test):
            num=rows[i]['numbers']
            rank=np.argsort(-p[i]).tolist()
            writer.writerow([rows[i]['id'],num[1+y[i]] if y[i]>=0 else '',round(q[i],7),num[1+rank[0]],round(p[i,rank[0]],7),num[1+int(ref[i].argmax())],rank.index(y[i])+1 if y[i]>=0 else ''])
    print(json.dumps({k:v for k,v in report.items() if k!='matches'},indent=2))
if __name__=='__main__':main()
