/* Plain JS inference. All spatial distances in metres, origin at the top left. */
(function(root){
'use strict'
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v)),norm=([x,y])=>Math.hypot(x,y)
const diff=(a,b)=>[a[0]-b[0],a[1]-b[1]]
const distance=(a,b)=>norm(diff(a,b)),sum=v=>v.reduce((a,b)=>a+b,0)
const dot=(a,b)=>a.reduce((s,n,i)=>s+n*b[i],0)
const softmax=arr=>{let ex=arr.map(v=>Math.exp(v-Math.max(...arr))),s=sum(ex);return ex.map(v=>v/s)}
function decode(row){
 const str=atob(row.track),prev=Array(46).fill(0)
 let i=0
 const frames=Array.from({length:41},()=>{
  const vals=prev.map((v,k)=>{
   let num=0,shift=0,b
   do{
    if(i>=str.length||shift>21)throw Error('Invalid tracking stream')
    b=str.charCodeAt(i++);num+=(b&127)<<shift;shift+=7
   }while(b&128)
   prev[k]+=num%2?-(num+1)/2:num/2
   return prev[k]/10
  })
  return Array.from({length:23},(_,j)=>vals.slice(j*2,j*2+2))
 })
 if(i!==str.length)throw Error('Extra tracking bytes')
 return frames
}
function frameAt(frames,t){
 const i=clamp(Math.floor(t),0,40),s=clamp(t-i,0,1)
 return frames[i].map((p,j)=>p.map((x,k)=>x+s*(frames[Math.min(i+1,40)][j][k]-x)))
}
function velocity(frames){return frames[18].slice(0,22).map((p,i)=>diff(p,frames[15][i]).map(v=>v/.48))}
function layer(x,w,b){
 const res=b.slice()
 for(let i=0;i<x.length;i++)for(let j=0;j<b.length;j++)res[j]+=x[i]*w[i][j]
 return res.map(v=>Math.tanh(v))
}
function standard(values,m,s){return values.map((v,i)=>clamp((v-m[i])/s[i],-4,4))}
function evaluate(pos,v,model=root.TouchModel){
 const [a,b,c,h,j]=model.weights
 const p=pos[0],d=pos.slice(11,22),vp=v[0]
 const pmark=d.map(o=>distance(p,o)),press=Math.min(...pmark)
 const last=d.map(o=>o[0]).sort((a,b)=>b-a)[1]
 let rows=[]
 for(let i=1;i<=10;i++){
  const r=pos[i],vel=v[i],dir=diff(r,p),dist=Math.max(.1,norm(dir)),unit=dir.map(x=>x/dist)
  let free=1e3,crowd=1e3
  const pool=Array(6).fill(0)
  d.forEach((opp,k)=>{
   let t=dot(diff(opp,p),dir)/(dist*dist),mark=distance(opp,r)
   let lane=distance(opp,dir.map((x,l)=>p[l]+x*clamp(t,0,1)))
   free=Math.min(free,mark);crowd=Math.min(crowd,lane)
   const edge=[Math.exp(-mark/5),Math.exp(-lane/2),clamp(t,-.5,1.5),Math.exp(-pmark[k]/6),
       clamp(opp[0]-r[0],-10,10)/10,clamp(v[k+11][0]-vel[0],-10,10)/10]
   const msg=layer(edge,a,b),gate=Math.exp(-lane/5)/3
   msg.forEach((m,l)=>pool[l]+=m*gate)
  })
  const fv=[dist/30,Math.log1p(dist)/3,dir[0]/30,unit[0],Math.abs(unit[1]),r[0]/105,
   Math.abs(r[1]-34)/34,(Math.abs(r[1]-34)-Math.abs(p[1]-34))/20,Math.exp(-free/5),Math.exp(-crowd/2),
   Math.min(free,15)/10,Math.min(crowd,8)/5,vel[0]/6,norm(vel)/6,dot(vel,unit)/6,dot(vp,unit)/6,
   Math.min(press,12)/8,p[0]/105,clamp(r[0]-last,0,10)/4,norm(vp)/6]
  const hidden=layer([...standard(fv,model.mu,model.sd),...pool],c,h)
  const logit=hidden.reduce((s,value,k)=>s+value*j[k][0],0)/model.report.temperature
  rows.push({i,dist,free,crowd,advance:dir[0],logit})
 }
 const probs=softmax(rows.map(o=>o.logit))
 rows.forEach((row,i)=>row.prob=probs[i])
 const vals=rows.map(o=>o.dist)
 const stats=[p[0]/105,Math.abs(p[1]-34)/34,Math.min(press,12)/8,sum(pmark.map(t=>Math.exp(-t/5))),Math.min(...vals)/20,
  sum(vals)/300,sum(rows.map(o=>Math.exp(-o.free/5)))/10,sum(rows.map(o=>Math.exp(-o.crowd/2)))/10,
  norm(vp)/6,vp[0]/6,vals.filter(t=>t<15).length/4,sum(rows.map(o=>Math.exp(-o.dist/15)*(1-Math.exp(-o.crowd/2))))/10]
 const completion=1/(1+Math.exp(-dot([1,...standard(stats,model.u,model.s)],model.b)))
 return {rows:rows.sort((a,b)=>b.prob-a.prob),completion,press}
}
// Counterfactual control. Move the closest defender up to 6 m toward the middle 60% of the lane.
function probe(pos,i){
 const a=pos[0],h=diff(pos[i],a),len=norm(h)
 if(len<5)return null
 let best=null
 for(let k=11;k<=21;k++){
   const projection=clamp(dot(diff(pos[k],a),h)/(len*len),.2,.8)
   const target=h.map((x,j)=>a[j]+x*projection)
   const gap=distance(target,pos[k])
   if(!best||gap<best.gap)best={k,gap,target}
 }
 if(best.gap<.5||best.gap>16)return null
 const step=Math.min(1,6/best.gap)
 best.target=best.target.map((x,j)=>pos[best.k][j]*(1-step)+step*x)
 return best
}
const engine={clamp,distance,decode,frameAt,velocity,evaluate,probe}
if(typeof module!=='undefined')module.exports=engine
else root.Tactics=engine
})(globalThis)
