import {line,area,curveMonotoneX} from './d3.js'
import {$,icon,emo,types,time,pop,esc} from './common.js'

const tracks=[
 ['up','Líbí se mi','var(--k-up)'],['down','Nelíbí se mi','var(--k-down)'],
 ['smile','Smích','var(--k-smile)'],['brow','Wow','var(--k-brow)'],
 ['fear','Strach','var(--k-fear)'],['cry','Smutek a dojetí','var(--k-cry)']
]
const rate=(r,k)=>r[k]==null?0:r.n?100*r[k]/r.n:r[k]
const fmt=x=>x.toLocaleString('cs-CZ',{maximumFractionDigits:1})
export function smooth(series,k){
 const radius=Math.min(12,Math.floor(series.length/90))
 return series.map((r,i)=>{
  if(k==='score'?r.score==null:r.n==null&&r.score==null&&r[k]==null)return null
  let sum=0,count=0
  for(let j=i-radius;j<=i+radius;j++){
   const v=series[j];if(!v)continue
   const weight=radius+1-Math.abs(j-i)
   if(k==='score'){if(v.score!=null){sum+=v.score*weight;count+=weight}}
   else if(v.n||j===i){sum+=rate(v,k)*weight;count+=weight}
  }
  return sum/count
 })
}
function path(vals,max,key,color,gradientId){
 const main=key==='score',n=vals.length
 const pts=[]
 vals.forEach((v,i)=>{
  if(v==null){pts.push(null);return}
  const y=100-98*v/max
  if(vals[i-1]==null)pts.push([1000*i/n,y])
  pts.push([1000*(i+.5)/n,y])
  if(vals[i+1]==null)pts.push([1000*(i+1)/n,y])
 })
 const draw=g=>g.defined(p=>p!=null).curve(curveMonotoneX)(pts)||''
 return `<svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${gradientId}" x2="0" y2="1"><stop style="stop-color:${color}" stop-opacity="${main?.16:.5}"/><stop offset="1" style="stop-color:${color}" stop-opacity="${main?.02:.06}"/></linearGradient></defs><path d="${draw(area().x(d=>d[0]).y0(100).y1(d=>d[1]))}" fill="url(#${gradientId})"/><path d="${draw(line())}" fill="none" style="stroke:${color}" stroke-width="${main?2.4:1.35}" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`
}
// Pick a representative peak per region. Never move a marker to a different scene.
export function moments(series){
 const n=series.length
 const candidates=series.map((row,i)=>{
  const track=tracks.reduce((a,b)=>rate(row,a[0])>=rate(row,b[0])?a:b)
  return {i,track,v:rate(row,track[0])}
 }).filter(p=>p.v>0).sort((a,b)=>b.v-a.v)
 const out=[]
 for(const p of candidates){
  if(out.every(q=>Math.abs(p.i-q.i)/n>.105))out.push(p)
  if(out.length===8)break
 }
 return out.map((p,j)=>({...p,compact:out.slice(0,j).every(q=>Math.abs(p.i-q.i)/n>.19)}))
}
// Use only observable reactions. In particular, attention, fear and tears do not
// say whether someone liked the ending.
export function reactionLandmarks(series,duration,size){
 const finalStart=Math.floor(duration*.85/size)
 const candidates=series.map((row,index)=>{
  const count=tracks.reduce((sum,[kind])=>sum+(row[kind]||0),0)
  return {index,count,intensity:row.n?100*count/row.n:count}
 })
 function strongest(from,to){
  let best
  for(let i=from;i<to;i++){
   const point=candidates[i]
   if(!point.count)continue
   const left=i>from?candidates[i-1]:null
   const right=i+1<to?candidates[i+1]:null
   const support=point.count+(left?.count||0)+(right?.count||0)
   if(support<3)continue
   const strength=point.intensity+((left?.intensity||0)+(right?.intensity||0))*.5
   if(!best||strength>best.strength)best={index:i,strength}
  }
  return best
 }
 const peak=strongest(0,series.length)
 const finale=strongest(finalStart,series.length)
 let endingTone
 if(finale){
  const finalRows=series.slice(finalStart)
  const up=finalRows.reduce((sum,row)=>sum+(row.up||0),0)
  const down=finalRows.reduce((sum,row)=>sum+(row.down||0),0)
  const votes=up+down
  if(votes>=3){
   endingTone=up/votes>=.65?'positive':down/votes>=.65?'negative':'mixed'
  }
 }
 return {peak:peak?.index,finale:finale?.index,endingTone}
}

const endingLabels={
 positive:'Spíše kladné hodnocení',
 negative:'Spíše záporné hodnocení',
 mixed:'Smíšené hodnocení'
}

function landmarkLabels(estimates){
 const split=estimates.length===2
  ? Math.max(14,Math.min(86,(estimates[0].position+estimates[1].position)/2))
  : 100
 const narrowClass=estimates.length===2&&split>72?' lateLabels':''
 return `<div class="landmarkLabels${narrowClass}" aria-label="Odhady z reakcí">${estimates.map(({index,position,kind,title,description},i)=>{
  const left=i===0?0:split
  const right=i===0?split:100
  const anchor=(position-left)*100/(right-left)
  return `<div class="landmarkCell" style="--left:${left}%;--right:${100-right}%;--anchor:${anchor}%">
  <button type="button" class="landmarkLabel ${kind}" data-jump-slot="${index}" aria-label="${esc(description)}" title="${esc(description)}">${title}</button></div>`
 }).join('')}</div>`
}
export function chart(series,personal,duration,size){
 const n=series.length,attention=smooth(series,'score')
 const {peak,finale,endingTone}=personal?{}:reactionLandmarks(series,duration,size)
 const positionOf=i=>(i+.5)*100/n
 const estimates=[]
 const addEstimate=(index,kind,title,detail)=>{
  const row=series[index]
  const track=tracks.reduce((a,b)=>rate(row,a[0])>=rate(row,b[0])?a:b)
  const value=fmt(rate(row,track[0]))+(personal?'':' %')
  const description=[title,time(index*size),track[1]+': '+value,detail].filter(Boolean).join(' · ')
  estimates.push({index,kind,title,track,value,description,position:positionOf(index)})
 }
 if(peak!=null&&peak!==finale)addEstimate(peak,'peakEstimate','Předpokládané vyvrcholení')
 if(finale!=null)addEstimate(finale,'finaleEstimate','Předpokládaný konec',endingLabels[endingTone])
 const closeEstimates=estimates.length===2&&estimates[1].position-estimates[0].position<22
 const veryClose=closeEstimates&&estimates[1].position-estimates[0].position<9
 const marker=({position,kind})=>`<span aria-hidden="true" class="landmarkLine ${kind}" style="--at:${position}%"></span>`
 const pins=moments(series).flatMap(({i,track:[k,label,c],v,compact})=>{
  const nearest=estimates.reduce((d,point)=>Math.min(d,Math.abs(point.index-i)/n),Infinity)
  if(nearest<.09)return []
  const slot=time(i*size)
  const value=fmt(v)+(personal?'':' %')
  const classes=[compact?'':'secondaryPin',nearest<.18?'nearLandmark':''].join(' ')
  return `<button type="button" class="reactionPin ${classes}" data-jump-slot="${i}" style="--at:${positionOf(i)}%;--ink:${c};--level:${attention[i]??0}" aria-label="${slot}, ${label}: ${value}">${emo(k,18)}<b>${value}</b></button>`
 }).join('')
 const landmarkPins=estimates.map(({index,position,kind,track,value,description})=>
  `<button type="button" class="reactionPin landmarkPin ${kind}" data-jump-slot="${index}" style="--at:${position}%;--ink:${track[2]}" aria-label="${esc(description)}">${emo(track[0],23)}<b>${value}</b></button>`
 ).join('')
 const ticks=Array.from({length:5},(_,i)=>`<span>${time(duration*i/4)}</span>`).join('')
 return `<div class="filmLine${estimates.length?' hasLandmarks':''}${closeEstimates?' closeEstimates':''}${veryClose?' veryCloseEstimates':''}"><div class="scale"><span>100 %</span><span>50 %</span><span>0 %</span></div>
 <div class="plot">${path(attention,100,'score','var(--fg)',personal?'wash-personal':'wash-audience')}
 ${estimates.map(marker).join('')}
 <div class="hit" role="slider" tabindex="0" aria-label="Čas filmu" aria-valuemin="0" aria-valuemax="${n-1}"><div class="needle" aria-hidden="true"></div></div>
 ${pins}${landmarkPins}<div class="axis">${ticks}</div></div>
 ${estimates.length?landmarkLabels(estimates):''}</div>
 <p class="timelineFootnote"><span aria-hidden="true">*</span> ${personal?'Čísla u ikon udávají počet tvých reakcí v daném úseku.':'Čísla u ikon ukazují, při kolika procentech přehrání se v daném úseku objevila tato reakce.'}</p>`
}
export function wire(series,size,duration,film,personal,all,root=document){
 const hit=$('.hit',root),n=series.length
 let idx=0
 function read(i){
  idx=Math.min(n-1,Math.max(0,i))
  hit.style.setProperty('--pos',100*(idx+.5)/n+'%')
  hit.setAttribute('aria-valuenow',idx)
  const score=series[idx].score
  hit.setAttribute('aria-valuetext',time(idx*size)+(score==null?'':' · '+Math.round(score)+' % pozornosti'))
 }
 function inspect(i){
  read(i)
  const r=series[idx],start=idx*size,end=Math.min(duration,start+size)
  const notes=all.flatMap(a=>a.scenes.filter(s=>s.time>=start&&s.time<end).map(s=>`<p class="note"><b>${esc(a.nickname)}</b> <span>${time(s.time)}</span><br>${esc(s.note)||types[s.kind][1]}</p>`))
  const amount=Math.max(1,...tracks.map(([k])=>rate(r,k)))
  pop(time(start)+' – '+time(end),`<div class="sceneStats"><strong>${r.score==null?'Bez měření':Math.round(r.score)+' % pozornosti'}</strong>
  <p class="quiet">${personal?'Tvoje reakce v tomto úseku':r.n?'Podíl přehrání s danou reakcí (celkem '+r.n+' přehrání)':'Zatím není dost dat.'}</p>
  ${tracks.map(([k,label,c])=>`<div style="--ink:${c}">${emo(k)}${label}<b>${personal?fmt(rate(r,k)):r.n?fmt(rate(r,k))+' %':'—'}</b><span style="--value:${rate(r,k)/amount*100}%"></span></div>`).join('')}
  ${notes.length?'<details class="scenes"><summary>'+icon('message-square',15)+'Komentáře diváků ('+notes.length+'), mohou prozradit děj</summary>'+notes.join('')+'</details>':''}
  <button class="primary" data-act="play:${film.id}:${start}">${icon('play')}Přehrát od tohoto místa</button></div>`)
 }
 read(0)
 const point=e=>Math.floor((e.clientX-hit.getBoundingClientRect().left)*n/hit.clientWidth)
 hit.onpointermove=e=>read(point(e))
 hit.onclick=e=>inspect(point(e))
 hit.onkeydown=e=>{
  if(e.key==='Enter'||e.key===' '){e.preventDefault();inspect(idx)}
  if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();read(idx+(e.key==='ArrowLeft'?-1:1))}
 }
 for(const b of root.querySelectorAll('[data-jump-slot]'))b.onclick=()=>inspect(+b.dataset.jumpSlot)
}

// Compact attention trace for posters and the featured banner.
export function spark(series){
 if(!series)return ''
 const vals=smooth(series,'score'),known=vals.filter(v=>v!=null)
 if(known.length<2)return ''
 const lo=Math.max(0,Math.min(...known)-6),span=Math.max(10,100-lo),n=vals.length
 const y=v=>100-94*(v-lo)/span
 const pts=vals.map((v,i)=>v==null?null:[1000*(i+.5)/n,y(v)])
 if(vals[0]!=null)pts.unshift([0,y(vals[0])])
 if(vals[n-1]!=null)pts.push([1000,y(vals[n-1])])
 const draw=g=>g.defined(p=>p!=null).curve(curveMonotoneX)(pts)||''
 return `<svg class="spark" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"><path class="fill" d="${draw(area().x(d=>d[0]).y0(100).y1(d=>d[1]))}"/><path class="stroke" d="${draw(line().x(d=>d[0]).y(d=>d[1]))}" vector-effect="non-scaling-stroke"/></svg>`
}
