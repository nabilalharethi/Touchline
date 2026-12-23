(function(root){
'use strict'
const club=['#cefa62','#bba4ff'],ink='#111920',white='#fbfffa'
const cache=new Map(),W=115,H=74,ox=5,oy=3
function circle(g,x,y,r,fill,stroke,w=1){
 g.beginPath();g.arc(x,y,r,0,Math.PI*2)
 if(fill){g.fillStyle=fill;g.fill()}
 if(stroke){g.lineWidth=w;g.strokeStyle=stroke;g.stroke()}
}
function rect(g,x,y,w,h,r,fill,outline){
 g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=fill;g.fill()
 if(outline){g.strokeStyle=outline;g.lineWidth=1;g.stroke()}
}
function turf(w,h){
 const key=w+'-'+h
 if(cache.has(key))return cache.get(key)
 const c=document.createElement('canvas');c.width=w;c.height=h
 const g=c.getContext('2d')
 const field=g.createLinearGradient(0,0,w*.45,h)
 field.addColorStop(0,'#1c694c');field.addColorStop(.52,'#1c654a');field.addColorStop(1,'#125841')
 g.fillStyle=field;g.fillRect(0,0,w,h)
 g.fillStyle='rgba(6,37,29,.155)'
 for(let i=-1;i<15;i+=2)g.fillRect((ox+i*7.5)*w/W,0,7.5*w/W,h)
 let seed=5
 const pix=g.getImageData(0,0,w,h)
 for(let i=0;i<pix.data.length;i+=4){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  const n=(seed/4294967296-.5)*12
  for(let k=0;k<3;k++)pix.data[i+k]+=n
 }
 g.putImageData(pix,0,0)
 const shade=g.createRadialGradient(w/2,h/2,.2*h,w/2,h/2,.65*w)
 shade.addColorStop(0,'#001d1100');shade.addColorStop(1,'#011e1d44');g.fillStyle=shade;g.fillRect(0,0,w,h)
 if(cache.size>6)cache.clear()
 cache.set(key,c);return c
}
function drawPitch(g,u,mini){
 const stroke=mini?'#caf5dc67':'#e2ffed93',lw=mini?.84:Math.max(1.05,u*.145)
 g.save();g.translate(ox*u,oy*u);g.strokeStyle=stroke;g.lineWidth=lw
 g.strokeRect(0,0,105*u,68*u);g.beginPath();g.moveTo(52.5*u,0);g.lineTo(52.5*u,68*u);g.stroke()
 circle(g,52.5*u,34*u,9.15*u,null,stroke,lw);circle(g,52.5*u,34*u,.26*u,stroke)
 for(let e=0;e<2;e++){
  g.save()
  if(e){g.translate(105*u,0);g.scale(-1,1)}
  g.strokeRect(0,13.84*u,16.5*u,40.32*u);g.strokeRect(0,24.84*u,5.5*u,18.32*u)
  circle(g,11*u,34*u,.25*u,stroke)
  const angle=Math.acos(5.5/9.15)
  g.beginPath();g.arc(11*u,34*u,9.15*u,-angle,angle);g.stroke()
  g.beginPath();g.arc(0,0,u,0,Math.PI/2);g.stroke()
  g.beginPath();g.arc(0,68*u,u,-Math.PI/2,0);g.stroke()
  g.strokeStyle='#e3ffefa5';g.strokeRect(-2*u,30.34*u,2*u,7.32*u)
  if(!mini){
    g.lineWidth=.6;g.strokeStyle='#d5fff675';g.beginPath()
    for(let i=1;i<5;i++){g.moveTo(-2*u*i/5,30.34*u);g.lineTo(-2*u*i/5,37.66*u)}
    for(let i=1;i<14;i++){g.moveTo(-2*u,(30.34+7.32*i/14)*u);g.lineTo(0,(30.34+7.32*i/14)*u)}
    g.stroke()
  }
  g.restore()
 }
 g.restore()
}
function draw(canvas,s,mini=false,exportWidth=0){
 const w=exportWidth||canvas.getBoundingClientRect().width
 if(!w)return
 const dpr=exportWidth?1:Math.min(3,Math.max(1.5,devicePixelRatio||1)),u=w/W,h=H*u
 const pw=Math.round(w*dpr),ph=Math.round(h*dpr)
 if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph}
 const g=canvas.getContext('2d')
 g.setTransform(1,0,0,1,0,0);g.drawImage(turf(pw,ph),0,0)
 g.setTransform(dpr,0,0,dpr,0,0)
 const screen=p=>[(p[0]+ox)*u,(p[1]+oy)*u]
 const pos=s.pos.map(screen),team=club[s.clip.team],other=club[1-s.clip.team]
 const r=mini?Math.max(2.5,u*1.28):Math.max(w<480?6.6:9.2,u*1.9)
 const rows=s.result?.rows||[],shown=rows.find(o=>o.i===s.choice)
 if(s.layer==='map'&&s.analysis){
   g.save();g.beginPath();g.rect(ox*u,oy*u,105*u,68*u);g.clip()
   g.fillStyle='#06152182';g.fillRect(0,0,w,h)
   g.globalCompositeOperation='screen'
   for(let row of rows){
    let [x,y]=pos[row.i]
    let radius=u*(8+10*Math.sqrt(row.prob)),amount=Math.pow(row.prob,.54)
    let l=g.createRadialGradient(x,y,0,x,y,radius)
    l.addColorStop(0,'rgba(255,230,51,'+Math.min(1,2.1*amount)+')')
    l.addColorStop(.42,'rgba(194,240,30,'+amount+')')
    l.addColorStop(1,'rgba(31,215,174,0)')
    g.fillStyle=l;g.fillRect(x-radius,y-radius,radius*2,radius*2)
   }
   g.restore()
 }
 drawPitch(g,u,mini)
 const path=(p,q,color,sz,dash=[])=>{
   g.save();g.strokeStyle=color;g.lineCap='round';g.lineWidth=sz;g.setLineDash(dash);g.beginPath();g.moveTo(...p);g.lineTo(...q);g.stroke();g.restore()
 }
 const run=(a,b,color,width)=>{
   let dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)
   if(l<r*2.35)return
   dx/=l;dy/=l
   const pt=(z,side=0)=>[b[0]-dx*z-dy*side,b[1]-dy*z+dx*side]
   path(a,pt(r*1.7),color,width)
   g.fillStyle=color;g.beginPath();g.moveTo(...pt(r*1.14));g.lineTo(...pt(r*1.96,r*.35));g.lineTo(...pt(r*1.96,-r*.35));g.closePath();g.fill()
 }
 if(!mini&&s.layer==='runs'){
   for(let j=0;j<22;j++){
     let p=pos[j],q=[p[0]+s.velocity[j][0]*u*.85,p[1]+s.velocity[j][1]*u*.85]
     run(p,q,(j<11?team:other)+'e6',2)
   }
 }
 if(!mini&&s.layer==='lanes'&&s.analysis){
   const links=rows.filter(o=>o.i!==s.choice).slice(0,2)
   for(let o of links)path(pos[0],pos[o.i],'#ffffffc0',Math.max(1.4,u*.23),[u*.64,u*.62])
   if(shown){
     path(pos[0],pos[s.choice],team+'30',r*.92)
     run(pos[0],pos[s.choice],team,Math.max(2,u*.38))
   }
 }
 if(!mini&&s.revealed){
   const frames=s.frames
   let end=40
   if(s.clip.outcome){
    let min=1e6
    for(let f=22;f<=40;f++){
      let d=Tactics.distance(frames[f][22],frames[f][s.clip.outcome])
      if(d<min){min=d;end=f}
      if(d<1.4)break
    }
   }else end=31
   let stop=s.analysis?end:Math.min(end,Math.floor(s.time))
   for(let i=20;i<stop;i++)path(screen(frames[i][22]),screen(frames[i+1][22]),white,Math.max(2,u*.35))
   if(s.clip.outcome&&stop===end)circle(g,...screen(frames[end][22]),r*1.25,null,white,1.8)
 }
 if(!mini&&s.edited){
   const src=s.frames[18]
   for(let i=0;i<22;i++)if(Tactics.distance(src[i],s.pos[i])>.08){
      circle(g,...screen(src[i]),r,'#0c191a55','#ffffff91',1)
      path(screen(src[i]),pos[i],'#ffffff94',1,[4,4])
   }
 }
 const ids=Array.from({length:22},(_,i)=>i)
 if(!mini){
   const now=s.focus>=0?s.focus:s.choice
   ids.sort((a,b)=>Number(a===now)-Number(b===now))
 }
 for(const i of ids){
   const [x,y]=pos[i],color=i<11?team:other
   if(!mini && s.analysis){
     if(i===s.choice)circle(g,x,y,r*1.53,color+'38',color,Math.max(1.4,u*.22))
     if(i===0)circle(g,x,y,r*1.34,'#ffffff2e','#ffffffeb',Math.max(1.3,u*.19))
     if(i===s.focus)circle(g,x,y,r*1.7,null,'#fff',1.5)
   }
   g.save()
   if(!mini){g.shadowColor='#081b21ad';g.shadowBlur=r*.45;g.shadowOffsetY=r*.26}
   circle(g,x,y,r,color,'#142d27',mini?.5:Math.max(1.2,u*.2))
   g.restore()
   if(!mini){
     g.textAlign='center';g.textBaseline='middle'
     g.fillStyle=ink;g.font='700 '+Math.max(9,r*.96)+'px DM, sans-serif'
     g.fillText(s.clip.numbers[i],x,y+r*.045)
   }
 }
 const bp=pos[22].slice()
 if(!mini&&s.analysis&&Tactics.distance(bp,pos[0])<r*1.1){bp[0]=pos[0][0]+r*.98;bp[1]=pos[0][1]+r*.89}
 circle(g,...bp,mini?2:r*.41,'white','#12271e',mini?.6:1.55)
 if(!mini&&s.analysis&&shown&&s.layer!=='runs'){
   const [x,y]=pos[s.choice],label=shown.prob<.005?'<1%':Math.round(shown.prob*100)+'%'
   const font=Math.max(11,u*1.66)
   g.font='bold '+font+'px DM,sans-serif'
   const tw=g.measureText(label).width+font*1.5,th=font*1.76
   const spots=[[0,-2.62],[0,2.62],[3.3,0],[-3.3,0],[2.65,-2.3],[-2.65,2.3]]
   for(const [dx,dy] of spots){
     const cx=x+dx*r,cy=y+dy*r
     if(cx<tw/2||cx>w-tw/2||cy<th/2||cy>h-th/2)continue
     if(pos.some(([px,py])=>Math.abs(px-cx)<tw/2+r&&Math.abs(py-cy)<th/2+r))continue
     rect(g,cx-tw/2,cy-th/2,tw,th,th/3,'#10181bf5',team+'c0')
     g.fillStyle=team;g.textAlign='center';g.textBaseline='middle';g.fillText(label,cx,cy+font*.04);break
   }
 }
}
root.Pitch={draw,club}
})(globalThis)
