const assert=require('node:assert/strict')
const fs=require('node:fs')
require('../dist/model.js')
require('../dist/clips.js')
const {decode,evaluate,velocity,frameAt}=require('../dist/engine.js')
const {clips,roster}=TouchData
const pred=new Map(fs.readFileSync(__dirname+'/../results/predictions.csv','utf8').trim().split(/\r?\n/).slice(1).map(l=>{let [id,...v]=l.split(',');return [id,v.map(Number)]}))
assert.equal(pred.size,clips.length)
let top=0,three=0,test=0
for(const clip of clips){
 const fr=decode(clip),pos=fr[18],v=velocity(fr)
 assert.equal(fr.length,41);assert.equal(pos.length,23)
 assert.deepEqual(frameAt(fr,18),pos)
 assert.ok(fr.flat(2).every(Number.isFinite))
 const {rows,completion}=evaluate(pos,v)
 const [actual,succ,pick,prob,near,rank]=pred.get(clip.id)
 assert.ok(Math.abs(completion-succ)<1e-6)
 assert.equal(clip.outcome?clip.numbers[clip.outcome]:0,actual)
 assert.equal(clip.numbers[rows[0].i],pick)
 assert.ok(Math.abs(prob-rows[0].prob)<1e-6)
 assert.ok(Math.abs(rows.reduce((s,t)=>s+t.prob,0)-1)<1e-8)
 assert.equal(rows.findIndex(o=>o.i===clip.outcome)+1,rank)
 assert.ok(clip.numbers.every((num,i)=>roster[i<11?clip.team:1-clip.team][num]))
 if(clip.outcome){test++;top+=rank===1;three+=rank<=3}
}
const target=TouchModel.report.receiver
assert.deepEqual([test,top,three],[target.n,target.first,target.three])
const fr=decode(clips[10]),pos=fr[18],vel=velocity(fr)
const flip=t=>[...t.slice(0,11),...t.slice(11,22).reverse()]
const before=evaluate(pos,vel),after=evaluate(flip(pos),flip(vel))
assert.ok(Math.abs(before.rows[0].prob-after.rows[0].prob)<1e-9)
const moved=structuredClone(pos);moved[12]=moved[before.rows[0].i].slice()
assert.notEqual(evaluate(moved,vel).rows[0].prob,before.rows[0].prob)
console.log('Verified all',clips.length,'clips against Python scores. Decision frames, target ranks, team permutations, movement and aggregate checks passed.')
const example=clips[221],sequence=decode(example),exampleV=velocity(sequence),board=sequence[18]
const model=evaluate(board,exampleV),receiver=model.rows[0].i
const move=require('../dist/engine.js').probe(board,receiver)
assert.equal(example.numbers[move.k],7)
board[move.k]=move.target
const newScore=evaluate(board,exampleV).rows.find(o=>o.i===receiver)
assert.ok(newScore.prob<model.rows[0].prob)
assert.ok(newScore.crowd<.01)
console.log('Pass 222 lane experiment verified.')
