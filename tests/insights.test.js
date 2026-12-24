import test from 'node:test'
import assert from 'node:assert/strict'
import {thirds,personalRows} from '../web/insights.js'
import {examples,graph} from '../web/demo.js'
import {movies} from '../web/catalog.js'
test('recap preserves gaps and multiple reactions including at film end',()=>{
 const rows=personalRows(30,10,[0,null,90],[{time:30,kind:'cry'},{time:25,kind:'cry'},{time:1,kind:'note'}])
 assert.deepEqual(rows,[{slot:0,score:0},{slot:1,score:null},{slot:2,score:90,cry:2}])
})
test('missing thirds stay missing and rates use play counts',()=>{
 const parts=thirds([{n:5,up:2,score:null},{n:15,up:3,score:80},{},{},{},{}])
 assert.deepEqual(parts,[{part:'Začátek',attention:80,reactions:[['palce nahoru',25]]}])
})
test('catalog samples have separate scene comments and three phases',()=>{
 for(const film of movies){
 const reviews=examples(film)
 assert.ok(reviews.length)
 for(const r of reviews)assert.ok(r.sample&&r.body.length>115&&r.scenes.every(s=>s.time<film.duration&&s.note&&!r.body.includes(s.note)))
 assert.equal(thirds(graph(film)).length,3)
 }
})
import {viewingTrend} from '../web/insights.js'
test('final reversal remains visible without inventing attention or filling missing segments',()=>{
 const rows=Array.from({length:20},(_,i)=>({n:20,up:i<18?10:1,down:i<18?1:12}))
 rows[0]={}
 const trend=viewingTrend(rows)
 assert.equal(trend[0].coverage,50)
 assert.equal(trend.at(-2).up,50)
 assert.equal(trend.at(-1).down,60)
 assert.equal(trend.at(-1).attention,null)
 assert.deepEqual(trend.at(-1).range,[90,100])
})
