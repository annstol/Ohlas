import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import worker from '../dist/server/index.js'
import {Exposure,Hold} from '../web/measure.js'
import {movies} from '../web/catalog.js'
const sql=new DatabaseSync(':memory:')
for(const m of JSON.parse(readFileSync('drizzle/meta/_journal.json')).entries)sql.exec(readFileSync('drizzle/'+m.tag+'.sql','utf-8'))
const DB={prepare(q){
 const p=sql.prepare(q)
 let v=[]
 return {bind(...x){v=x;return this},first(){return p.get(...v)},all(){return {results:p.all(...v)}},run(){return p.run(...v)}}
},batch:a=>a.map(b=>b.run())}
const base='https://test.local'
let cookie=''
async function call(path,p=null,anonymous=false){
 let r=await worker.fetch(new Request(base+'/api/'+path,{method:p?'POST':'GET',headers:{Origin:base,Cookie:anonymous?'':cookie},body:p?JSON.stringify(p):null}),{DB})
 if(r.headers.has('Set-Cookie'))cookie=r.headers.get('Set-Cookie').split(';')[0]
 return {status:r.status,...await r.json()}
}
test('all demo films have an immediate summary without a model call',async()=>{
 const {sampleInsights}=await import('../web/demo.js')
 for(const f of movies){
 assert.ok(sampleInsights[f.id]?.length>100)
 assert.doesNotMatch(sampleInsights[f.id],/recenz|autork|jednomu|jeden divák|jedna divačka|podle diváka/iu)
 assert.equal((await call('timeline',{film:f.id},true)).text,sampleInsights[f.id])
 }
})
test('accounts, private drafts, publish, shelf, cross-account isolation and deletion',async()=>{
 const data={displayName:'  Eliška  ',email:'test@example.com',password:'film-mate-test-pass'}
 assert.equal((await call('register',{...data,displayName:'   '})).status,400)
 assert.equal((await call('register',data)).status,201)
 assert.equal((await call('data')).user.displayName,'Eliška')
 const review={film:'7',nickname:'Tereza',rating:5,body:'Zvuk',scenes:[{time:43,kind:'up',note:'hudba'}]}
 assert.ok((await call('review',review)).ok)
 assert.equal((await call('data',null,true)).reviews.length,0)
 assert.ok((await call('review',{...review,published:true})).ok)
 assert.ok((await call('save',{film:'7',saved:true})).ok)
 assert.ok((await call('progress',{film:'7',marks:review.scenes,time:44,graph:[99,87]})).ok)
 let res=await call('data')
 assert.equal(res.reviews.length,1);assert.equal(res.library[0].saved,1)
 assert.equal(JSON.parse(res.library[0].progress).time,44)
 const progress=JSON.parse(res.library[0].progress)
 assert.ok((await call('progress',{film:'7',...progress,done:true})).ok)
 const done=JSON.parse((await call('data')).library[0].progress)
 assert.equal(done.done,true)
 assert.deepEqual(done.graph,progress.graph)
 assert.deepEqual(done.marks,progress.marks)
 assert.equal(done.time,44)
 const id=res.reviews[0].id
 assert.equal((await call('register',{...data,email:'two@example.com'})).status,201)
 assert.equal((await call('data')).library.length,0)
 await call('delete',{film:'7',id})
 assert.equal((await call('data')).reviews.length,1)
 await call('login',data)
 await call('delete',{film:'7',id})
 assert.equal((await call('data')).reviews.length,0)
})
test('measurements from distinct accounts, idempotent partial results, separated versions',async()=>{
 const f=movies[0]
 const orig=cookie
 for(let j=0;j<5;j++){
 assert.equal((await call('register',{identifier:'viewer'+j,password:'synthetic-passphrase'},true)).status,201)
 const m=new Exposure(f,'exact')
 for(let i=0;i<30;i++)m.sample(i,1000,i<18?'present':'absent')
 m.mark(2,'smile')
 const rows=[...m.rows.values()]
 for(let i=0;i<2;i++)assert.equal((await call('measure',{film:f.id,rows})).status,200)
 if(j===3)assert.equal((await call('data')).stats.length,0)
 if(j===4){m.mark(2,'up');m.mark(3,'up');await call('measure',{film:f.id,rows})}
 }
 cookie=orig
 const stats=(await call('data')).stats
 assert.equal(stats[0].score,60);assert.equal(stats[0].smile,5);assert.equal(stats[0].up,1)
 assert.equal(stats[0].nonce,undefined)
})
test('gaps ignored, brief look away and prolonged absence distinguished',()=>{
 const m=new Exposure(movies[0],'exact')
 m.sample(0,1000,'offscreen');m.sample(1,1000,'present');m.sample(2,1000,'unknown')
 for(let i=3;i<9;i++)m.sample(i,1000,'absent')
 assert.equal(m.graph()[0],25)
})
test('one continuous thumbs up is counted once',()=>{
 const h=new Hold(600)
 assert.deepEqual([0,300,600,900,1200,1550].map(t=>h.sample('up',t)).filter(Boolean),['up'])
})

test('real summary survives another visitor, invalidates on deleting a review',async()=>{
 const orig=globalThis.fetch
 let calls=0
 try{
 globalThis.fetch=async()=>{calls++;return Response.json({output:[{type:'message',content:[{type:'output_text',text:'{"text":"Výsledek"}'}]}]})}
 const film='19'
 await call('review',{film,nickname:'Test',scenes:[],body:'Film se povedl.',rating:4,published:true})
 const r=await worker.fetch(new Request(base+'/api/timeline',{method:'POST',headers:{Origin:base,Cookie:cookie},body:JSON.stringify({film})}),{DB,OPENAI_API_KEY:'mock'})
 assert.equal(r.status,200)
 assert.equal((await call('data',null,true)).insights[film],'Výsledek')
 assert.equal((await call('timeline',{film},true)).text,'Výsledek')
 assert.equal(calls,1)
 const review=(await call('data')).reviews.find(r=>r.film===film&&r.mine)
 await call('delete',{film,id:review.id})
 assert.equal((await call('data',null,true)).insights[film],undefined)
 }finally{globalThis.fetch=orig}
})

test('distraction requires five consecutive seconds, including a change from turned away to absent',()=>{
 const m=new Exposure(movies[0],'exact')
 m.sample(0,1000,'present')
 for(let i=1;i<5;i++)m.sample(i,1000,'offscreen')
 m.sample(5,999,'absent')
 assert.equal(m.graph()[0],100)
 m.sample(5.999,1,'absent')
 assert.equal(m.rows.get(0).away,5000)
 m.sample(6,1000,'offscreen')
 assert.equal(m.rows.get(0).away,6000)
 m.break()
 for(let i=7;i<11;i++)m.sample(i,1000,'offscreen')
 m.sample(11,1000,'unknown')
 assert.equal([...m.rows.values()].reduce((sum,r)=>sum+r.away,0),6000)
})

test('three-character username registration and login work without an email address',async()=>{
 const previousCookie=cookie;
 try{
  assert.equal((await call('register',{identifier:'a1',password:'only-for-testing'},true)).status,400)
  assert.equal((await call('register',{identifier:'a12',password:'12345678901234'},true)).status,400)
  assert.equal((await call('register',{identifier:'A12',password:'only-for-testing'},true)).status,201)
  const {user}=await call('data')
  assert.equal(user.username,'a12')
  assert.equal(user.displayName,'a12')
  assert.equal(user.email,null)
  assert.equal((await call('register',{identifier:'a12',password:'only-for-testing'},true)).status,409)
  assert.equal((await call('login',{identifier:'A12',password:'bad'},true)).status,401)
  assert.equal((await call('login',{identifier:'A12',password:'only-for-testing'},true)).status,200)
  assert.equal((await call('data')).user.id,user.id)
  assert.equal((await call('login',{identifier:'test@example.com',password:'film-mate-test-pass'},true)).status,200)
 }finally{
  cookie=previousCookie
 }
})
