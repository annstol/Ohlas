const labels={up:'palce nahoru',down:'palce dolů',smile:'smích',brow:'úžas',fear:'strach',cry:'smutek nebo dojetí'}
export function personalRows(duration,size,graph=[],marks=[]){
 const rows=Array.from({length:Math.ceil(duration/size)},(_,slot)=>({slot,score:graph[slot]??null}))
 for(const {kind,time} of marks){
 const row=rows[Math.min(rows.length-1,Math.floor(time/size))]
 if(row&&Object.hasOwn(labels,kind))row[kind]=(row[kind]||0)+1
 }
 return rows
}
export function thirds(series){
 return ['Začátek','Střed','Závěr'].map((part,i)=>{
 const rows=series.filter((r,j)=>Math.floor(j*3/series.length)===i&&(r.n||r.score!=null))
 const scores=rows.map(r=>r.score).filter(x=>x!=null)
 const n=rows.reduce((s,r)=>s+(r.n||0),0)
 const reactions=Object.entries(labels).map(([k,label])=>[label,n?Math.round(1000*rows.reduce((s,r)=>s+(r[k]||0),0)/n)/10:0]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1])
 return {part,attention:scores.length?Math.round(scores.reduce((s,x)=>s+x)/scores.length):null,reactions}
 }).filter(r=>r.attention!=null||r.reactions.length)
}

// Keep the last tenth separate so a weak ending cannot hide in a strong final act.
export function viewingTrend(series){
 const count=Math.min(10,series.length)
 return Array.from({length:count},(_,i)=>{
 const start=Math.floor(i*series.length/count),end=Math.floor((i+1)*series.length/count)
 const rows=series.slice(start,end).filter(r=>r.n>0)
 if(!rows.length)return null
 const total=rows.reduce((s,r)=>s+r.n,0)
 const measured=rows.filter(r=>r.score!=null)
 const weight=r=>r.measured||r.n
 const attention=measured.length?Math.round(measured.reduce((s,r)=>s+r.score*weight(r),0)/measured.reduce((s,r)=>s+weight(r),0)):null
 return {range:[Math.round(start*100/series.length),Math.round(end*100/series.length)],coverage:Math.round(100*rows.length/(end-start)),attention,...Object.fromEntries(Object.keys(labels).map(k=>[k,Math.round(1000*rows.reduce((s,r)=>s+(r[k]||0),0)/total)/10]))}
 }).filter(Boolean)
}

export function audienceContext(f,series,reviews){
 const trend=viewingTrend(series)
 const ratings=reviews.length?{count:reviews.length,average:Math.round(10*reviews.reduce((s,r)=>s+r.rating,0)/reviews.length)/10}:null
 const excerpts=reviews.filter(r=>!r.spoiler).slice(0,6).map(r=>{
 const notes=typeof r.scenes==='string'?JSON.parse(r.scenes):r.scenes
 const body=r.body.trim()
 return {rating:r.rating,text:body.length>390?body.slice(0,245)+' … '+body.slice(-140):body,comments:notes.filter(m=>m.note?.trim()).slice(-2).map(m=>({atPercent:Math.round(100*m.time/f.duration),text:m.note.slice(0,100)}))}
 })
 return {ratings,trend,reviews:excerpts,trendIsDemoOnly:!trend.length}
}
export function quickSummary({ratings,trend}){
 const parts=[]
 if(ratings)parts.push('Průměrné hodnocení je '+ratings.average.toLocaleString('cs-CZ')+' z 5.')
 const best=trend.filter(r=>r.up>r.down).sort((a,b)=>(b.up-b.down)-(a.up-a.down))[0]
 if(best)parts.push('Nejpříznivější odezvu měla část '+(best.range[1]===100?'na konci filmu':best.range[0]<30?'v úvodu filmu':best.range[0]<60?'kolem poloviny filmu':'ve druhé polovině filmu')+'.')
 else if(!ratings)parts.push('V žádném měřeném úseku zatím kladné reakce nepřevažují nad zápornými.')
 return parts.join(' ')
}
