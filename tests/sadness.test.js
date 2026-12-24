import test from 'node:test'
import assert from 'node:assert/strict'
import {SadExpression} from '../web/camera.js'
const neutral={frown:.04,brow:.1,knit:.04,smile:0,jaw:.05,blink:0}
const sad={...neutral,frown:.32,brow:.36}
test('sustained expression emits once and needs a release',()=>{
 const d=new SadExpression()
 const hits=[]
 for(let t=0;t<=9000;t+=100)if(d.sample(sad,neutral,t))hits.push(t)
 assert.deepEqual(hits,[800])
 d.sample(neutral,neutral,9100)
 for(let t=9200;t<=10000;t+=100)if(d.sample(sad,neutral,t))hits.push(t)
 assert.deepEqual(hits,[800,10000])
})
test('neutral baseline, isolated cues, smiles, yawns and missing frames do not trigger',()=>{
 for(const f of [null,neutral,{...neutral,brow:.7},{...neutral,frown:.5},{...sad,smile:.5},{...sad,jaw:.7},{...sad,blink:.8},sad]){
  const d=new SadExpression()
  for(let t=0;t<2000;t+=100)assert.equal(d.sample(f,f===sad?sad:neutral,t),false)
 }
})
test('brief expression and loss of tracking reset the hold',()=>{
 const d=new SadExpression()
 for(let t=0;t<=1300;t+=100)assert.equal(d.sample(t===600?null:sad,neutral,t),false)
})
