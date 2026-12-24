import test from 'node:test'
import assert from 'node:assert/strict'
import {movies,slotLength} from '../web/catalog.js'
import {graph} from '../web/demo.js'
globalThis.document={querySelector:()=>({addEventListener(){}})}
const {smooth,chart,moments,wire,reactionLandmarks}=await import('../web/timeline.js')
test('reaction rate compares different sized audiences',()=>{
 assert.deepEqual(smooth([{up:30,n:100},{up:15,n:50},{}],'up'),[30,30,null])
})
test('unmeasured intervals do not acquire an attention score',()=>{
 assert.deepEqual(smooth([{score:94},{score:null},{score:0}],'score'),[94,null,0])
})
test('all films render a single reaction timeline without nonfinite coordinates',()=>{
 for(const f of movies){
 const html=chart(graph(f),false,f.duration,slotLength(f.duration))
 assert.equal(html.match(/<svg /g).length,1)
 assert.ok(!/NaN|Infinity|undefined/.test(html))
 assert.doesNotMatch(html,/<output|cuebar/)
 }
})
test('timeline surfaces the dominant reaction, excluding empty and overlapping markers',()=>{
 const rows=Array.from({length:20},()=>({up:0,down:0,n:100}))
 rows[5].smile=12;rows[6].up=8;rows[14].down=14
 assert.deepEqual(moments(rows).map(m=>m.track[0]),['down','smile'])
})
test('personal and audience charts on the same page use independent controls and gradients',()=>{
 const makeRoot=()=>{
  const attributes={}
  const hit={
   style:{setProperty(){}},setAttribute(name,value){attributes[name]=value},
   clientWidth:100,getBoundingClientRect:()=>({left:0})
  }
  return {hit,attributes,querySelector:()=>hit,querySelectorAll:()=>[]}
 }
 const mine=makeRoot(),audience=makeRoot()
 const film={id:'7'}
 const personalRows=[{score:70},{score:90}]
 const audienceRows=[{score:85},{score:65}]
 wire(personalRows,10,20,film,true,[],mine)
 wire(audienceRows,10,20,film,false,[],audience)
 mine.hit.onpointermove({clientX:80})
 assert.match(mine.attributes['aria-valuetext'],/00:10.*90 %/)
 assert.match(audience.attributes['aria-valuetext'],/00:00.*85 %/)
 assert.match(chart(personalRows,true,20,10),/id="wash-personal"/)
 assert.match(chart(audienceRows,false,20,10),/id="wash-audience"/)
})
test('reaction landmarks compare audience rates and use explicit approval for the ending',()=>{
 const rows=Array.from({length:20},()=>({n:100}))
 rows[5]={n:10,brow:6}
 rows[9]={n:100,brow:25}
 rows[18]={n:100,down:9,up:2,cry:12}
 const result=reactionLandmarks(rows,200,10)
 assert.deepEqual(result,{peak:5,finale:18,endingTone:'negative'})
 const html=chart(rows,false,200,10)
 assert.match(html,/Předpokládaný konec · 03:00/)
 assert.match(html,/<b>25 %<\/b>/)
 assert.match(html,/<b>60 %<\/b>/)
 assert.match(html,/<b>12 %<\/b>/)
 assert.doesNotMatch(html,/<small>Spíše záporné hodnocení<\/small>/)
 assert.match(html,/procentech přehrání/)
 assert.doesNotMatch(html,/class="legend"/)
})
test('personal charts show reaction counts without predicting either landmark',()=>{
 const rows=Array.from({length:20},()=>({score:85}))
 rows[8].up=2
 for(const html of [chart(rows,true,200,10),chart(rows.map((row,i)=>i===19?{...row,smile:3}:row),true,200,10)]){
  assert.doesNotMatch(html,/Předpokládaný konec|Předpokládané vyvrcholení|landmarkLine|landmarkPin/)
  assert.match(html,/Líbí se mi: 2/)
 }
})
test('coincident audience landmarks show one ending marker and emotions alone do not imply approval',()=>{
 const rows=Array.from({length:20},()=>({n:100}))
 rows[19].smile=3
 assert.deepEqual(reactionLandmarks(rows,200,10),{peak:19,finale:19,endingTone:undefined})
 const html=chart(rows,false,200,10)
 assert.match(html,/Předpokládaný konec/)
 assert.doesNotMatch(html,/Předpokládané vyvrcholení/)
 assert.match(html,/class="reactionPin landmarkPin finaleEstimate"/)
 assert.equal(html.match(/class="landmarkLine /g).length,1)
})

test('chart keeps reaction markers across the timeline',()=>{
 const rows=Array.from({length:12},(_,i)=>({up:i+1}))
 assert.equal(chart(rows,true,120,10).match(/class="reactionPin /g).length,6)
})
