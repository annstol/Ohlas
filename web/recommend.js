// Recommendations from what you felt while watching.
// Inputs stay plain data so this can be tested without a browser.
//  films:   [{id,title,genre,duration}]
//  history: [{film, marks:[{kind,time}], graph:[0..100|null], done, rating}]
//  crowd:   id -> series of slot rows ({n?, up, down, smile, brow, fear, cry, score}) or null
export const emotions=['smile','brow','fear','cry']
const rate=(r,k)=>!r||r[k]==null?0:r.n?100*r[k]/r.n:r[k]
const mean=a=>a.length?a.reduce((s,n)=>s+n,0)/a.length:null
const norm=v=>{const l=Math.hypot(...Object.values(v));return l?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,x/l])):v}
const dot=(a,b)=>emotions.reduce((s,k)=>s+(a[k]||0)*(b[k]||0),0)

// What a film makes a room feel: the average rate of each emotion over its slots.
export function feel(series){
 if(!series?.length)return null
 const v=Object.fromEntries(emotions.map(k=>[k,mean(series.map(r=>rate(r,k)))||0]))
 return Object.values(v).some(x=>x>0)?v:null
}
const attention=series=>mean((series||[]).map(r=>r.score).filter(x=>x!=null))

export function recommend(films,history,crowd,limit=4){
 const byId=new Map(films.map(f=>[f.id,f]))
 const seen=history.filter(h=>byId.has(h.film)&&(h.marks?.length||h.graph?.some(x=>x!=null)||h.rating))
 if(!seen.length)return []
 let taste=Object.fromEntries(emotions.map(k=>[k,0]))
 const genre={},focus={},source={}
 for(const h of seen){
  const f=byId.get(h.film),marks=h.marks||[]
  const count=k=>marks.filter(m=>m.kind===k).length
  const att=mean((h.graph||[]).filter(x=>x!=null))
  // How much you enjoyed it: thumbs, stars and how closely you watched
  let joy=.5+.25*Math.tanh((count('up')-count('down'))/2)
  if(h.rating)joy+=(h.rating-3)/4
  if(att!=null)joy+=(att-75)/60
  joy=Math.max(-.5,Math.min(1.6,joy))
  // Your own emotions per minute, plus what the room felt there
  const mine=Object.fromEntries(emotions.map(k=>[k,count(k)/Math.max(1,f.duration/60)]))
  const room=feel(crowd[f.id])
  for(const k of emotions){
   taste[k]+=joy*((mine[k]||0)*3+(room?room[k]/40:0))
   if(mine[k]>0&&(!source[k]||mine[k]>source[k].v))source[k]={v:mine[k],title:f.title}
  }
  genre[f.genre]=(genre[f.genre]||0)+joy-.55
  if(att!=null)(focus[f.genre]??=[]).push(att)
 }
 taste=norm(taste)
 // A room "felt it a lot" only when it felt it clearly more than in a typical film
 const rooms=films.map(f=>feel(crowd[f.id])).filter(Boolean)
 const usual=Object.fromEntries(emotions.map(k=>[k,mean(rooms.map(r=>r[k]))||0]))
 const watched=new Set(history.filter(h=>h.done||h.marks?.length||h.graph?.some(x=>x!=null)).map(h=>h.film))
 const picks=films.filter(f=>!watched.has(f.id)).map(f=>{
  const room=feel(crowd[f.id]),a=attention(crowd[f.id])
  const match=room?Math.max(0,dot(taste,norm(room))):0
  const g=Math.tanh(genre[f.genre]||0),att=a!=null?(a-75)/40:0
  const score=.6*match+.3*g+.1*att
  // The reason names the strongest signal, never a scene or a timecode
  const top=room?emotions.reduce((x,y)=>taste[x]*room[x]>=taste[y]*room[y]?x:y):null
  let why
  const strong=top&&room[top]>=usual[top]*1.15
  if(strong&&match>.5&&source[top])why={kind:top,film:source[top].title}
  else if(focus[f.genre]&&mean(focus[f.genre])>=80)why={focus:Math.round(mean(focus[f.genre])),genre:f.genre}
  else if((genre[f.genre]||0)>0)why={genre:f.genre}
  else if(strong&&match>.3)why={room:top}
  return {film:f,score,why}
 }).filter(p=>p.why&&p.score>.15).sort((a,b)=>b.score-a.score)
 return picks.slice(0,limit)
}
