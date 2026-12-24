import {generate} from './ai.js';
import { argon2id } from '@noble/hashes/argon2.js';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js';
import dashboard from '../web/index.html';

const encoder = new TextEncoder();
const sessionLifetime = 14 * 24 * 60 * 60;
const cookieName = '__Host-filmmate';
const json = (body, status = 200, headers = {}) => Response.json(body, {
  status, headers: { 'Cache-Control': 'no-store', ...headers },
});
const error = (message, status) => json({ error: message }, status);
const html = body => new Response(body, {
  headers: { 'Content-Type': 'text/html; charset=utf-8',
  'Content-Security-Policy': "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' https://www.youtube.com/iframe_api https://www.youtube.com/s/player/; style-src 'self' 'unsafe-inline'; frame-src https://www.youtube.com; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'; img-src 'self' data: blob:; media-src 'self' blob: https:; worker-src 'self' blob:; connect-src 'self' blob: data: https://www.youtube.com",
  'Permissions-Policy':'camera=(self), microphone=()', 'X-Content-Type-Options':'nosniff', 'Cache-Control': 'no-store' },
});
const redirect = path => new Response(null, { status: 303, headers: { Location: path, 'Cache-Control': 'no-store' } });
const cookie = (token, maxAge) => `${cookieName}=${token}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
const randomHex = length => bytesToHex(crypto.getRandomValues(new Uint8Array(length)));
const sha256 = async value => bytesToHex(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value))));

function passwordHash(password, salt) {
  return bytesToHex(argon2id(password, hexToBytes(salt), { t: 2, m: 19456, p: 1, dkLen: 32 }));
}
function hashesMatch(a, b) {
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function parseJson(request, maxBytes) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  let length = 0, text = '';
  const decoder = new TextDecoder();
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > maxBytes) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
  try {
    return JSON.parse(text + decoder.decode());
  } catch {
    return null;
  }
}

async function currentSession(request, db) {
  const token = request.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-filmmate=([a-f0-9]{64})(?:;|$)/)?.[1];
  if (!token) return null;
  const hash = await sha256(token);
  return db.prepare(`SELECT account.id, account.email, account.username, account.display_name, s.token_hash FROM account_session s
    JOIN account ON account.id = s.account_id WHERE s.token_hash = ? AND s.expires_at > ?`)
    .bind(hash, Date.now()).first();
}

async function allowAttempt(db, bucket, now, limit, ttl=15*60*1000) {
  const attempt = await db.prepare(`INSERT INTO auth_attempt (bucket, attempts, expires_at) VALUES (?, 1, ?)
    ON CONFLICT(bucket) DO UPDATE SET
      attempts = CASE WHEN expires_at <= ? THEN 1 ELSE attempts + 1 END,
      expires_at = CASE WHEN expires_at <= ? THEN excluded.expires_at ELSE expires_at END
    WHERE expires_at <= ? OR attempts < ? RETURNING attempts`)
    .bind(bucket, now + ttl, now, now, now, limit).first();
  return Boolean(attempt);
}

async function authenticate(request, db, create) {
  const data = await parseJson(request, 4096);
  const rawLogin = data?.identifier ?? data?.email ?? data?.username;
  const login = typeof rawLogin === 'string' ? rawLogin.trim().toLowerCase() : '';
  const emailLogin = login.includes('@') && (!create || data?.identifier == null && data?.username == null);
  const validLogin = emailLogin
    ? login.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(login)
    : /^[a-z0-9]{3,35}$/.test(login);
  if (!validLogin) return error(create?'Přihlašovací jméno musí mít 3 až 35 písmen A–Z nebo číslic.':'Zadej platné přihlašovací jméno nebo e-mail.',400);
  const name = typeof data?.displayName === 'string' ? data.displayName.trim() : '';
  if (create && (name.length > 35 || /[\x00-\x1f]/.test(name) || emailLogin && !name)) {
    return error('Zadej zobrazované jméno dlouhé 1 až 35 znaků.',400);
  }
  const password = typeof data?.password === 'string' ? data.password : '';
  if ((create ? [...password].length < 15 : password.length < 3) || password.length > 128) {
    return error(create?'Heslo musí mít 15 až 128 znaků.':'Heslo musí mít 3 až 128 znaků.',400);
  }
  const now = Date.now();
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  const ipBucket = await sha256('ip:' + ip);
  const loginBucket = await sha256((emailLogin?'email:':'username:') + login + ':' + ipBucket);
  await db.batch([
    db.prepare('DELETE FROM auth_attempt WHERE expires_at <= ?').bind(now),
    db.prepare('DELETE FROM account_session WHERE expires_at <= ?').bind(now),
  ]);
  if (!await allowAttempt(db, ipBucket, now, 45) || !await allowAttempt(db, loginBucket, now, 10)) {
    return error('Příliš mnoho pokusů. Zkus to znovu za 15 minut.', 429);
  }

  const lookup = emailLogin
    ? 'SELECT id, salt, password_hash FROM account WHERE email = ?'
    : 'SELECT id, salt, password_hash FROM account WHERE username = ?';
  let account = await db.prepare(lookup).bind(login).first();
  if (create) {
    if (account) return error('Tento účet už existuje. Přihlas se.', 409);
    const id = crypto.randomUUID();
    const salt = randomHex(16);
    // Older databases require an email value. Username accounts use a unique
    // internal identifier that fails email validation and is never exposed.
    const email = emailLogin ? login : 'username:' + id;
    const username = emailLogin ? null : login;
    const inserted = await db.prepare(`INSERT INTO account (id, email, salt, password_hash, created_at, display_name, username)
      VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING RETURNING id`)
      .bind(id, email, salt, passwordHash(password, salt), now, name || login, username).first();
    if (!inserted) return error('Tento účet už existuje. Přihlas se.', 409);
    account = inserted;
  } else {
    const candidate = passwordHash(password, account?.salt || '00000000000000000000000000000000');
    if (!account || !hashesMatch(candidate, account.password_hash)) return error('Nesprávné přihlašovací jméno, e-mail nebo heslo.', 401);
  }
  const previous = await currentSession(request, db);
  const token = randomHex(32);
  const writes = [
    db.prepare('INSERT INTO account_session (token_hash, account_id, expires_at) VALUES (?, ?, ?)')
      .bind(await sha256(token), account.id, now + sessionLifetime * 1000),
    db.prepare('DELETE FROM auth_attempt WHERE bucket = ?').bind(loginBucket),
  ];
  if (previous) writes.push(db.prepare('DELETE FROM account_session WHERE token_hash = ?').bind(previous.token_hash));
  await db.batch(writes);
  return json({ ok: true }, create ? 201 : 200, { 'Set-Cookie': cookie(token, sessionLifetime) });
}

import {movies,slotLength} from '../web/catalog.js';
const take=(v,n)=>typeof v==='string'?v.slice(0,n).trim():'';
const nat=(x,m)=>Number.isInteger(x)&&x>=0&&x<=m;
const safeScenes=(a,d)=>Array.isArray(a)&&a.length<=150&&a.every(s=>s&&nat(s.time,d)&&kindsAll.includes(s.kind)&&typeof s.note==='string'&&s.note.length<=500);
const feel=['up','down','smile','brow','fear','cry'],kindsAll=[...feel,'note'];
const invalid=()=>error('Zkontroluj zadané údaje.',400);
const ok=()=>json({ok:true});
const all=async stmt=>(await stmt.all()).results;
const projection='id,film,nickname,rating,body,scenes,spoiler,published,updated';
import {quickSummary,audienceContext} from '../web/insights.js'
import {sampleInsights} from '../web/demo.js'
function audience(db,id){
 const query=db.prepare(`SELECT film,variant,slot,COUNT(*) n,
 sum(CASE WHEN positive>0 THEN 1 ELSE 0 END) up,
 sum(CASE WHEN negative>0 THEN 1 ELSE 0 END) down,
 sum(CASE WHEN smile>0 THEN 1 ELSE 0 END) smile,
 sum(CASE WHEN brows>0 THEN 1 ELSE 0 END) brow,
 sum(CASE WHEN fear>0 THEN 1 ELSE 0 END) fear,
 sum(CASE WHEN cry>0 THEN 1 ELSE 0 END) cry,
 sum(CASE WHEN seen+away>=CASE WHEN film IN (${movies.filter(m=>slotLength(m.duration)===10).map(m=>"'"+m.id+"'").join(',')}) OR film IN (SELECT id FROM extra_films WHERE duration<=300) THEN 5000 ELSE 15000 END THEN 1 ELSE 0 END) measured,
 avg(CASE WHEN seen+away>=CASE WHEN film IN (${movies.filter(m=>slotLength(m.duration)===10).map(m=>"'"+m.id+"'").join(',')}) OR film IN (SELECT id FROM extra_films WHERE duration<=300) THEN 5000 ELSE 15000 END THEN 100.0*seen/(seen+away) END) score
 FROM film_stats WHERE nonce LIKE 'v2:%' ${id?"AND film=? AND variant='exact'":''} GROUP BY film,variant,slot HAVING count(*)>=5`)
 return all(id?query.bind(id):query)
}
function snapshot(f,rows,reviews){
 if(!rows.length&&!reviews.length)return null
 const series=rows.length?Array.from({length:Math.ceil(f.duration/slotLength(f.duration))},()=>({})):[]
 for(const r of rows)if(r.slot<series.length)series[r.slot]={...r,score:r.measured>=5?r.score:null}
 const context=audienceContext(f,series,reviews)
 const version=JSON.stringify(['v6',reviews.map(r=>[r.id,r.updated]),!!rows.length])
 return {context,version}
}
async function revisionFor({version,context}){
 return await sha256(version)+':'+await sha256(JSON.stringify(context))
}
function reusable(entry,revision){
 if(!entry)return false
 if(entry.revision===revision)return true
 // Reuse across small changes to the live curve for up to an hour, never across review edits.
 return entry.revision.split(':')[0]===revision.split(':')[0]&&Date.now()-entry.updated<3600000
}
async function quota(db,user,key,limit,ttl){
 const now=Date.now()
 if(!await allowAttempt(db,key+':'+user.id,now,20,ttl))return false
 return allowAttempt(db,key,now,limit,ttl)
}
async function timelineSummary(req,env,user){
 const p=await parseJson(req,512)
 if(!p||typeof p.film!=='string'||!p.film||p.film.length>80)return invalid()
 const db=env.DB,f=movies.find(x=>x.id===p.film)||await db.prepare('SELECT * FROM extra_films WHERE id=?').bind(p.film).first()
 if(!f)return invalid()
 const [rows,reviews,stored]=await Promise.all([audience(db,f.id),all(db.prepare('SELECT '+projection+' FROM film_review WHERE film=? AND published=1 ORDER BY updated DESC,id').bind(f.id)),db.prepare('SELECT * FROM film_insight WHERE film=?').bind(f.id).first()])
 const item=snapshot(f,rows,reviews)
 if(!item)return Object.hasOwn(sampleInsights,f.id)?json({text:sampleInsights[f.id]}):invalid()
 const {context}=item
 const revision=await revisionFor(item)
 if(reusable(stored,revision))return json({text:stored.body})
 if(!user)return json({text:quickSummary(context)})
 if(!await allowAttempt(db,'refresh:'+f.id,Date.now(),1,30000))return error('Refreshing',429)
 if(!await allowAttempt(db,'summary:'+f.id,Date.now(),6,3600000))return error('Limit',429)
 const result=await generate(env,{kind:'timeline',context},(k,n,t)=>quota(db,user,k,n,t))
 if(!result.ok)return result
 const answer=await result.json()
 await db.prepare('INSERT INTO film_insight(film,revision,body,updated) VALUES(?,?,?,?) ON CONFLICT(film) DO UPDATE SET revision=excluded.revision,body=excluded.body,updated=excluded.updated').bind(f.id,revision,answer.text,Date.now()).run()
 return json({text:answer.text})
}
async function state(db,user){
 const owner=user?.id||'';
 const [extra,reviews,library,stats,cached]=await Promise.all([
 all(db.prepare('SELECT * FROM extra_films ORDER BY rowid DESC')),
 all(db.prepare('SELECT '+projection+', author=? AS mine FROM film_review WHERE published=1 OR author=? ORDER BY updated DESC,id').bind(owner,owner)),
 all(db.prepare('SELECT * FROM shelf WHERE owner=?').bind(owner)),
 audience(db),
 all(db.prepare('SELECT * FROM film_insight'))
 ])
 for(const row of stats)if(row.measured<5)row.score=null;
 const insights={}
 const byId=new Map([...movies,...extra].map(f=>[f.id,f]))
 await Promise.all(cached.map(async entry=>{
 const f=byId.get(entry.film)
 if(!f)return
 const item=snapshot(f,stats.filter(s=>s.film===f.id&&s.variant==='exact'),reviews.filter(r=>r.film===f.id&&r.published))
 if(!item)return
 if(reusable(entry,await revisionFor(item)))insights[f.id]=entry.body
 }))
 return json({extra,reviews,library,stats,insights,user:user?{id:owner,email:user.username?null:user.email,username:user.username,displayName:user.display_name}:null})
}
async function api(req,env,path){
 const db=env.DB;
 if(req.method==='POST'&&(path==='login'||path==='register'))return authenticate(req,db,path==='register');
 const user=await currentSession(req,db);
 if(path==='data'&&req.method==='GET')return state(db,user);
 if(req.method!=='POST')return error('Tato metoda není povolena.',405);
 if(path==='timeline')return timelineSummary(req,env,user)
 if(!user)return error('Nejdřív se přihlas.',401);
 if(path==='logout'){
  await db.prepare('DELETE FROM account_session WHERE token_hash=?').bind(user.token_hash).run();
  return json({ok:true},200,{'Set-Cookie':cookie('',0)});
 }
 const p=await parseJson(req,128000);if(!p)return invalid();
 if(path==='film'){
  const title=take(p.title,85),year=p.year,duration=p.duration;
  if(!title||!nat(year,2100)||year<1880||!nat(duration,36000)||duration<10)return invalid();
  const match=movies.find(f=>f.year===year&&f.title.toLowerCase()===title.toLowerCase());
  if(match)return json({id:match.id});
  const id=await sha256(title.normalize().toLowerCase()+':'+year);
  await db.prepare('INSERT OR IGNORE INTO extra_films VALUES(?,?,?,?)').bind(id,title,year,duration).run();
  return json({id})
 }
 if(typeof p.film!=='string')return invalid();
 const f=movies.find(f=>f.id===p.film)||await db.prepare('SELECT * FROM extra_films WHERE id=?').bind(p.film).first();
 if(!f)return invalid();
 const id=f.id;
 if(path==='measure'){
  if(p.viewer&&p.viewer!==user.id)return invalid()
  if(!await allowAttempt(db,'measure:'+user.id,Date.now(),30,60000))return error('Limit',429)
  if(!Array.isArray(p.rows)||!p.rows.length||p.rows.length>56)return invalid();
  const size=slotLength(f.duration),writes=[];
  for(const row of p.rows){
   const {slot,nonce,rev,seen,away,up,down,smile,brow,variant}=row,fear=row.fear??0,cry=row.cry??0;
   if(!['exact','estimate','other','unmapped'].includes(variant)||typeof nonce!=='string'||!/^[a-f0-9-]{36}$/.test(nonce)||!nat(slot,Math.floor(f.duration/size))||!nat(rev,1e7)||!nat(seen,size*1000)||!nat(away,size*1000-seen)||![up,down,smile,brow,fear,cry].every(v=>nat(v,200)))return invalid();
   const contribution='v2:'+await sha256(JSON.stringify([user.id,id,variant,slot]))
   writes.push(db.prepare(`INSERT INTO film_stats(film,variant,slot,nonce,revision,seen,away,positive,negative,smile,brows,fear,cry) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)
   ON CONFLICT(film,variant,slot,nonce) DO UPDATE SET revision=excluded.revision,seen=excluded.seen,away=excluded.away,positive=excluded.positive,negative=excluded.negative,smile=excluded.smile,brows=excluded.brows,fear=excluded.fear,cry=excluded.cry
   WHERE revision<excluded.revision`).bind(id,variant,slot,contribution,rev,seen,away,up,down,smile,brow,fear,cry))
  }
  await db.batch(writes);return ok()
 }
 if(path==='save'||path==='progress'){
  const col=path==='save'?'saved':'progress';
  if(col==='progress'&&(!nat(p.time,f.duration)||!safeScenes(p.marks,f.duration)||!Array.isArray(p.graph)||p.graph.length>3601||!p.graph.every(s=>s===null||nat(s,100))))return invalid();
  const value=col==='saved'?Number(!!p.saved):JSON.stringify({time:p.time,marks:p.marks,graph:p.graph,done:!!p.done,date:Date.now()});
  await db.prepare('INSERT INTO shelf(owner,film,'+col+') VALUES(?,?,?) ON CONFLICT(owner,film) DO UPDATE SET '+col+'=excluded.'+col).bind(user.id,id,value).run();
  return ok()
 }
 if(path==='review'){
  const body=take(p.body,5000),nickname=take(p.nickname,35),published=Number(!!p.published);
  if(!safeScenes(p.scenes,f.duration)||!nat(p.rating,5)||(published&&(!nickname||!p.rating||!body)))return invalid();
  const save=db.prepare(`INSERT INTO film_review VALUES(?,?,?,?,?,?,?,?,?,?)
  ON CONFLICT(author,film,published) DO UPDATE SET nickname=excluded.nickname,rating=excluded.rating,body=excluded.body,scenes=excluded.scenes,spoiler=excluded.spoiler,updated=excluded.updated`).bind(crypto.randomUUID(),user.id,id,nickname,p.rating,body,JSON.stringify(p.scenes),+!!p.spoiler,published,Date.now());
  await db.batch(published?[save,db.prepare('DELETE FROM film_review WHERE author=? AND film=? AND published=0').bind(user.id,id)]:[save]);return ok()
 }
 if(path==='delete'){
  await db.prepare('DELETE FROM film_review WHERE author=? AND film=? AND id=?').bind(user.id,id,take(p.id,50)).run();return ok()
 }
 if(path==='ai')return generate(env,p,(key,limit,ttl)=>quota(db,user,key,limit,ttl))
 return invalid()
}
export default {async fetch(request,env){
 const {pathname,origin}=new URL(request.url);
 try{
  if(pathname.startsWith('/api/')){
   if(request.method!=='GET'&&request.headers.get('Origin')!==origin)return error('Zakázaný požadavek.',403);
   return await api(request,env,pathname.slice(5))
  }
  if(pathname==='/'||pathname==='/index.html')return html(dashboard);
  return env.ASSETS.fetch(request);
 }catch(e){console.error('Ohlas',e.name);return error('Akci se nepodařilo dokončit. Zkus to znovu.',500)}
}}
