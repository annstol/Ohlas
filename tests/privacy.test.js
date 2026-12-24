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
function request(path,p,origin=base,cookie=''){
 return worker.fetch(new Request(base+'/api/'+path,{
  method:p?'POST':'GET',headers:{Origin:origin,Cookie:cookie},body:p?JSON.stringify(p):null
 }),{DB})
}
test('P1 | veřejný stav bez přihlášení neobsahuje knihovnu ani identitu',async()=>{
 const r=await request('data')
 assert.equal(r.headers.get('Cache-Control'),'no-store')
 const state=await r.json()
 assert.equal(state.user,null)
 assert.deepEqual(state.library,[])
})
test('P2 | změna vyžaduje stejný původ a u recenze také účet',async()=>{
 assert.equal((await request('review',{},'https://other.invalid')).status,403)
 assert.equal((await request('review',{})).status,401)
})
test('P3 | registrace oddělí heslo, sůl a otisk relace',async()=>{
 const password=crypto.randomUUID()
 const r=await request('register',{identifier:'ctenar',password})
 assert.equal(r.status,201)
 const header=r.headers.get('Set-Cookie')
 for(const flag of ['Path=/','Max-Age=1209600','HttpOnly','Secure','SameSite=Lax'])assert.ok(header.split('; ').includes(flag))
 assert.match(header,/^__Host-filmmate=[a-f0-9]{64};/)
 const row=sql.prepare('SELECT salt,password_hash FROM account').get()
 assert.equal(row.salt.length,32)
 assert.equal(row.password_hash.length,64)
 assert.notEqual(row.password_hash,password)
 const session=sql.prepare('SELECT token_hash FROM account_session').get()
 assert.equal(session.token_hash.length,64)
 assert.ok(!header.includes(session.token_hash))
 assert.deepEqual(await r.json(),{ok:true})
})
test('P4 | reakce bez kamery nezvyšují počet měřených záznamů',async()=>{
 const film='7'
 for(let i=0;i<5;i++){
  const registration=await request('register',{identifier:'test'+i,password:crypto.randomUUID()})
  const cookie=registration.headers.get('Set-Cookie').split(';')[0]
  const m=new Exposure(movies.find(f=>f.id===film),'exact')
  if(i<4)m.sample(0,16000,'present')
  m.mark(1,'up')
  const r=await request('measure',{film,rows:[...m.rows.values()]},base,cookie)
  assert.equal(r.status,200)
 }
 const [row]=(await (await request('data')).json()).stats
 assert.deepEqual([row.n,row.measured,row.up,row.score],[5,4,5,null])
 assert.ok(!('nonce' in row))
})
test('P5 | kontext souhrnu vynechá jména a text označený jako spoiler',async()=>{
 const {audienceContext}=await import('../web/insights.js')
 const ctx=audienceContext({duration:100},[],[
  {nickname:'osoba',rating:5,body:'Skvělé tempo',scenes:[]},
  {nickname:'osoba',rating:3,body:'Zvrat',spoiler:true,scenes:[]}
 ])
 assert.deepEqual(ctx.ratings,{count:2,average:4})
 assert.deepEqual(ctx.reviews,[{rating:5,text:'Skvělé tempo',comments:[]}])
})
test('P6 | HTML vymezuje skripty a rámce',async()=>{
 const r=await worker.fetch(new Request(base+'/'),{DB})
 const csp=r.headers.get('content-security-policy')
 assert.match(csp,/frame-ancestors 'none'/)
 assert.match(csp,/script-src 'self'/)
})
test('P7 | společný graf vyžaduje relaci a jeden účet má jeden příspěvek v úseku',async()=>{
 const f=movies[0]
 const reg=await request('register',{identifier:'jeden',password:crypto.randomUUID()})
 const cookie=reg.headers.get('Set-Cookie').split(';')[0]
 for(let i=0;i<5;i++){
  const m=new Exposure(f,'exact')
  m.mark(61,'up')
  const data={film:f.id,rows:[...m.rows.values()]}
  assert.equal((await request('measure',data)).status,401)
  assert.equal((await request('measure',data,base,cookie)).status,200)
 }
 assert.equal(sql.prepare('SELECT count(*) n FROM film_stats WHERE slot=2').get().n,1)
})
