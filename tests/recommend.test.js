import test from 'node:test'
import assert from 'node:assert/strict'
import {movies} from '../web/catalog.js'
import {graph} from '../web/demo.js'
import {recommend,feel} from '../web/recommend.js'

const crowd=Object.fromEntries(movies.map(f=>[f.id,graph(f)]))
test('no history, no recommendations',()=>{
 assert.deepEqual(recommend(movies,[],crowd),[])
})
test('laughing through a comedy recommends comedies the room laughed at, not films already seen',()=>{
 const wing=movies.find(f=>f.title==='Wing It!')
 const marks=Array.from({length:8},(_,i)=>({kind:'smile',time:i*20})).concat([{kind:'up',time:30}])
 const picks=recommend(movies,[{film:wing.id,marks,graph:[90,92,88],done:true}],crowd)
 assert.ok(picks.length>0)
 assert.ok(!picks.some(p=>p.film.id===wing.id))
 assert.equal(picks[0].film.genre,'Komedie')
 assert.equal(picks[0].why.kind,'smile')
})
test('a film the room barely reacted to has no emotional profile',()=>{
 assert.equal(feel([{smile:0,brow:0,fear:0,cry:0}]),null)
})
