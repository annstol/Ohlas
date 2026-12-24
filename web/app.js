import {personalRows,audienceContext,quickSummary} from './insights.js'
import morph from './morph.js'
import {chart,wire} from './timeline.js'
import {movies,slotLength} from './catalog.js'
import {examples,graph,sampleInsights} from './demo.js'
import {$,esc,icon,emo,feelings,btn,time,types,dialog,toast,pop,api} from './common.js'
import {setup,stopPlayer,reviewSources} from './player.js'
import {recommend} from './recommend.js'
const main=$('main')

let data,films,search='',genre='',sort='rating',current,view='public',tab='',demo=localStorage.demo!=='0',activePlayer=false
const find=id=>films.find(f=>f.id===id)
const own=(f,draft=false)=>data.reviews.find(r=>r.film===f.id&&r.mine&&!!r.published!==draft)
const reviews=f=>data.reviews.filter(r=>r.film===f.id&&r.published)
const state=f=>data.library.find(r=>r.film===f.id)||{}
const progress=f=>state(f).progress
const started=f=>progress(f)?.time&&!progress(f).done
const mean=a=>a.length?a.reduce((s,n)=>s+n,0)/a.length:null
const score=f=>mean(data.stats.filter(r=>r.film===f.id&&r.variant==='exact'&&r.score!=null).map(r=>r.score))
const rating=f=>mean(reviews(f).map(r=>r.rating))
const showRating=n=>n?n.toFixed(1).replace('.',','):'—'
const kinds=feelings
function publicSeries(f){
 const stats=data.stats.filter(r=>r.film===f.id&&r.variant==='exact')
 const rows=stats.length?stats:demo&&(f.slug||f.id==='19')?graph(f):null
 if(!rows)return null
 const size=slotLength(f.duration),n=Math.ceil(f.duration/size)
 return Array.from({length:n},(_,i)=>rows.find(r=>r?.slot===i)||{slot:i,score:null})
}
const pendingInsights=new Map()
function summaryFor(f,series,simulate){
 const published=reviews(f)
 if(simulate&&!published.length)return {text:sampleInsights[f.id],demo:true}
 const text=data.insights?.[f.id]
 if(text)return {text}
 return {text:quickSummary(audienceContext(f,simulate?[]:series,published)),refresh:true}
}
async function refreshSummary(f){
 const snapshot=data
 try{
 if(!pendingInsights.has(f.id))pendingInsights.set(f.id,api('timeline',{film:f.id}).finally(()=>pendingInsights.delete(f.id)))
 const {text}=await pendingInsights.get(f.id)
 if(data!==snapshot)return
 data.insights[f.id]=text
 const box=$('#insight')
 if(box&&current===f&&view==='public'){
 $('span',box).textContent='Jak film přijali diváci · AI'
 $('p',box).textContent=text
 }
 }catch{}
}
function picks(limit=4){
 const history=films.map(f=>({film:f.id,...progress(f),rating:own(f)?.rating})).filter(h=>h.time||h.done||h.rating||h.marks?.length||h.graph?.some(x=>x!=null))
 const crowd=Object.fromEntries(films.map(f=>[f.id,publicSeries(f)]))
 const sample=!history.length&&demo
 const seed=sample?[{film:'3',done:true,graph:[94,91,87],marks:[{kind:'smile'},{kind:'smile'},{kind:'up'}],rating:5}]:history
 const unseen=films.filter(f=>!seed.some(h=>h.film===f.id))
 const list=recommend(films,seed,crowd,limit).filter(p=>unseen.includes(p.film))
 for(const h of [...history].sort((a,b)=>(b.date||0)-(a.date||0))){
 const source=find(h.film)
 if(h.rating&&h.rating<3||h.marks?.some(m=>m.kind==='down')&&!h.marks.some(m=>m.kind==='up'))continue
 for(const film of unseen.filter(x=>x.genre===source.genre)){
 if(list.length<limit&&!list.some(p=>p.film===film))list.push({film,why:{similar:source.title}})
 }
 }
 if(history.length&&list.length<limit){
 const source=find([...history].sort((a,b)=>(b.date||0)-(a.date||0))[0].film)
 for(const film of unseen.sort((a,b)=>Math.abs(a.duration-source.duration)-Math.abs(b.duration-source.duration))){
 if(list.length<limit&&!list.some(p=>p.film===film)&&Math.abs(film.duration-source.duration)<=source.duration*.4)list.push({film,why:{length:source.title}})
 }
 }
 if(!list.length&&history.length){
 const source=find(history[0].film)
 for(const film of unseen.filter(x=>x.genre!==source.genre&&crowd[x.id]).sort((a,b)=>mean(crowd[b.id].map(r=>r.score).filter(Number.isFinite))-mean(crowd[a.id].map(r=>r.score).filter(Number.isFinite))).slice(0,limit)){
 list.push({film,why:{change:source.title}})
 }
 }
 return list
}
const feelNoun={smile:'smích',brow:'úžas',fear:'strach',cry:'smutek nebo dojetí'},roomFelt={smile:'se sál taky hodně smál',brow:'sál taky hodně žasl',fear:'se sál taky pořádně bál',cry:'v sále také vyvolalo smutek nebo dojetí'}
function because(w){
 if(w.change)return 'Po filmu '+esc(w.change)+' zkus pro změnu jiný žánr s vysokou pozorností diváků.'
 if(w.length)return 'Podobná délka jako '+esc(w.length)+'.'
 if(w.similar)return 'Stejný žánr jako '+esc(w.similar)+'.'
 if(w.film)return `Při filmu ${esc(w.film)} u tebe převládal ${feelNoun[w.kind]}. Tady ${roomFelt[w.kind]}.`
 if(w.focus)return `U žánru ${esc(w.genre)} ti pozornost neutíká (${w.focus} %).`
 if(w.genre)return `Podle tvých reakcí a hodnocení by ti mohl sedět žánr ${esc(w.genre)}.`
 return `Diváci tu často zažívali ${feelNoun[w.room]}.`
}
const pickList=list=>`<div class="picks">${list.map(p=>`<article class="pick"><a href="#film/${p.film.id}" class="pickposter">${cover(p.film)}</a><div><h3><a href="#film/${p.film.id}">${esc(p.film.title)}</a></h3><p class="cardmeta"><span>${p.film.genre}</span><span>${minutes(p.film)}</span></p><p class="why">${because(p.why)}</p><button class="soft small" data-act="play:${p.film.id}">${icon('play',15)}Pustit</button></div></article>`).join('')}</div>`
function picksSection(title,limit){
 const list=picks(limit)
 if(!list.length)return ''
 return `<section class="shelf foryou"><h2>${title}</h2><p class="quiet lede">Doporučení vycházejí z toho, které žánry nejlépe udrží tvou pozornost a jak na filmy během sledování reaguješ.</p>${pickList(list)}</section>`
}
const minutes=f=>Math.ceil(f.duration/60)+' min'
const cover=f=>f.poster?`<img loading="lazy" src="${f.poster}" alt="">`:`<div class="fallback">${icon('film',30)}<span>${esc(f.title)}</span></div>`
const toggle=(f,big=false)=>btn('save:'+f.id,state(f).saved?'bookmark-check':'bookmark',state(f).saved?'Odebrat z uložených':'Uložit na později',state(f).saved?'saved':'')
const empty=(title,text,cta=true)=>`<div class="blank">${icon('popcorn',32)}<h3>${title}</h3><p>${text}</p>${cta?`<a class="primary" href="#home">${icon('film',17)}Vybrat film</a>`:''}</div>`
async function load(){
 data=await api('data')
 for(const r of data.reviews)r.scenes=JSON.parse(r.scenes)
 for(const s of data.library)s.progress=JSON.parse(s.progress)
 films=[...movies,...data.extra.map(f=>({...f,genre:'Ostatní',desc:''}))]
 if(!data.user)data.library=JSON.parse(localStorage.guestShelf||'[]')
}
function header(active){
 const count=films.filter(started).length
 $('header').innerHTML=`<div class="wrap bar"><a class="brand" href="#home"><img src="/mark.svg?v=3" alt="">Ohlas</a>
 <nav aria-label="Hlavní">${[['home','Filmy','film'],['me','Moje','bookmark']].map(([id,t,i])=>`<a href="#${id}" class="${id===active?'active':''}" ${id===active?'aria-current="page"':''}>${icon(i,18)}<span>${t}</span>${id==='me'&&count?`<em title="Rozkoukané filmy">${count}</em>`:''}</a>`).join('')}
 <button class="profile" data-act="profile" aria-label="Profil" title="Profil">${data.user?esc((data.user.displayName||data.user.username||data.user.email)[0].toUpperCase()):icon('user-round',19)}</button></nav>
 <label class="search">${icon('search',17)}<input type="search" placeholder="Hledat film" aria-label="Hledat film" value="${esc(search)}"></label></div>`
 $('.search input').oninput=e=>{search=e.target.value;if(active!=='home'){history.pushState(null,'','#home');active='home';header(active);$('.search input').focus()}home()}
 $('footer').innerHTML=`<div class="wrap foot"><span class="brand small"><img src="/mark.svg?v=3" alt="">Ohlas</span><p>Reaguj na film ve chvíli, kdy tě chytí, a porovnej se s ostatními.</p><button class="link" data-act="credits">Filmy a licence</button><button class="link" data-act="privacy">Soukromí a měření</button></div>`
}
function card(f,library=false,stats){
 const r=stats?stats.rating:rating(f)
 const attention=stats?.attention
 const p=progress(f)
 return `<article class="card"><a href="#film/${f.id}"><div class="poster">${cover(f)}${started(f)?`<b style="width:${100*p.time/f.duration}%"></b>`:''}</div>
 <h3>${esc(f.title)}</h3><p class="cardmeta"><span>${f.year}</span><span>${f.genre}</span><span>${minutes(f)}</span>${r?`<span class="stars">★ ${showRating(r)}</span>`:''}</p></a>
 ${stats&&(attention!=null||stats.sampleRating)?`<div class="catalogMetrics">
 ${attention==null?'':`<span>${icon('eye',15)}${Math.round(attention)} % pozornosti</span>`}
 ${stats.sampleRating?`<small>Ukázkové hodnocení</small>`:''}</div>`:''}
 ${started(f)?`<button class="peak resume" data-act="play:${f.id}" title="Pokračovat od ${time(p.time)}">${icon('play',13)}Pokračovat od ${time(p.time)}</button>`:''}
 ${library&&started(f)?`<button class="finishCard" data-act="complete:${f.id}">${icon('check',16)}Označit jako zhlédnuté</button>`:''}
 ${toggle(f)}</article>`
}
const grid=(arr,library=false,catalogStats)=>`<div class="grid">${arr.map(f=>card(f,library,catalogStats?.get(f.id))).join('')}</div>`
// Keep controls, cached images and user input mounted across local state changes.
function render(html){
 const next=document.createElement('main')
 next.innerHTML=html
 morph(main,next,{childrenOnly:true,onBeforeElUpdated(a,b){
  if((a.id==='ask'||a.id==='answer')&&a.dataset.film===b.dataset.film)return false
  if(a.tagName==='DETAILS'&&a.open&&!a.classList.contains('reactionNotes'))b.open=true
  return !a.isEqualNode(b)
 }})
}
const plain=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim()
// The idea of the app, shown rather than explained: reactions rise over a frame like a room reacting.
function intro(){
 const points=f=>rating(f)??(demo?mean(examples(f).map(r=>r.rating)):null)
 const f=films.reduce((best,item)=>(points(item)??0)>(best?points(best)??0:0)?item:best,find('9')||films[0])
 if(!f)return ''
 const score=points(f)
 const reason=score!=null?'Nejlépe hodnocený film · '+showRating(score)+' / 5':'Tip z katalogu'
 const rise=[['smile',null,'8%','0s'],['brow','Tereza','28%','1s'],['up',null,'60%','2s'],['cry','Marek','72%','3s'],['fear',null,'44%','4s'],['smile',null,'86%','5s']]
 return `<section class="lobby"><div><h1>Mrkni na hodnocení. <em>Najdi scény, které tě chytí.</em></h1>
 <div class="actions"><button class="primary lg" data-act="play:${f.id}">${icon('play',19)}Pustit ${esc(f.title)}</button></div></div>
 <figure class="demo"><img src="${f.wide}" alt="Záběr z filmu ${esc(f.title)}"><div class="rise" aria-hidden="true">${rise.map(([k,who,x,d])=>`<span class="${who?'who':''}" style="--ink:var(--k-${k});left:${x};--d:${d}">${emo(k,who?17:16)}${who?esc(who):''}</span>`).join('')}</div>
 <figcaption>
 <span class="featured-caption">Tip na film</span>
 <div><strong>${esc(f.title)}</strong>${f.year}, ${minutes(f)}</div>
 <p class="featured-reason">${esc(reason)}</p>
 </figcaption></figure></section>`
}
function home(){
 current=null
 const query=plain(search)
 let list=films.filter(f=>(!genre||f.genre===genre)&&plain(f.title).includes(query))
 if(sort==='score')list.sort((a,b)=>(score(b)??-1)-(score(a)??-1))
 const topRated=sort==='rating'&&!genre&&!query
 const catalogStats=new Map(list.map(f=>{
  const real=reviews(f)
  const sample=demo&&!real.length?examples(f):[]
  const liveAttention=score(f)
  const attention=liveAttention??(demo&&(f.slug||f.id==='19')?mean(graph(f).map(row=>row.score)):null)
  return [f.id,{rating:mean((real.length?real:sample).map(r=>r.rating)),count:real.length||sample.length,
   sampleRating:!!sample.length,attention,sampleAttention:liveAttention==null&&attention!=null}]
 }))
 if(sort==='rating'){
  if(topRated)list=list.filter(f=>catalogStats.get(f.id).count)
  list.sort((a,b)=>{
   const left=catalogStats.get(a.id),right=catalogStats.get(b.id)
   return (right.rating??0)-(left.rating??0)||Number(left.sampleRating)-Number(right.sampleRating)||right.count-left.count
  })
 }
 if(topRated)list=list.slice(0,6)
 if(sort==='new')list.sort((a,b)=>b.year-a.year)
 if(sort==='short')list.sort((a,b)=>a.duration-b.duration)
 const ongoing=films.filter(started)
 const genres=[...new Set(films.map(f=>f.genre))]
 render(`<div class="wrap">${query?'':intro()}
 ${!query&&ongoing.length?`<section class="shelf"><h2>Rozkoukané</h2>${grid(ongoing)}</section>`:''}
 ${query?'':picksSection('Pro tebe',4)}
 <section class="shelf" id="catalog"><div class="tools"><h2>${query?`Výsledky pro „${esc(search)}“`:topRated?'Nejlépe hodnocené':'Všechny filmy'}</h2>
 </div>
 <div class="catalogControls">
 <div class="genres" role="group" aria-label="Filtry katalogu">
 ${genres.map(g=>`<button data-act="genre:${g}" class="${genre===g?'on':''}" aria-pressed="${genre===g}">${g}</button>`).join('')}</div>
 <div class="selectors"><label class="select">${icon('sliders-horizontal',16)}<select aria-label="Řazení" id="sort">${Object.entries({'':'Výběr redakce',score:'Nejvíc pozornosti',rating:'Nejlépe hodnocené',new:'Nejnovější',short:'Nejkratší'}).map(([v,t])=>`<option value="${v}" ${sort===v?'selected':''}>${t}</option>`).join('')}</select>${icon('chevron-down',16)}</label>
 </div>
 </div>
 ${list.some(f=>catalogStats.get(f.id)?.sampleAttention)?'<p class="quiet catalogNote">Kde chybí měření, uvádíme ukázkovou pozornost.</p>':''}
 ${topRated&&list.length?`<p class="quiet lede">Podle průměrného hodnocení. Ukázkové hodnoty jsou označené.</p>`:''}
 ${list.length?grid(list,false,catalogStats):topRated?`<div class="blank">${icon('star',30)}<h3>${query?'Žádný hodnocený film neodpovídá hledání':'Zatím žádné hodnocené filmy'}</h3><button class="soft" data-act="catalogAll">Zobrazit všechny filmy</button></div>`:`<div class="blank">${icon('search',30)}<h3>Takový film tu není</h3><p>Zkus jiný název.</p></div>`}</section>
 </div>`)
 $('#sort').onchange=e=>{sort=e.target.value;home()}
}
function review(r,withFilm=false){
 const f=find(r.film)
 const body=`<p class="body">${esc(r.body)}</p>`
 return `<article class="review" id="r${r.id}"><header><span class="avatar" style="--h:${(r.nickname||'A').charCodeAt(0)*17%360}" aria-hidden="true">${esc((r.nickname||'J')[0].toUpperCase())}</span>
 <div class="who"><strong>${esc(r.nickname)||'Já'}</strong>${withFilm?`<a href="#film/${f.id}">${esc(f.title)}</a>`:''}</div>
 <span class="stars" aria-label="${r.rating} z 5">${'★'.repeat(r.rating)}<em>${'★'.repeat(5-r.rating)}</em></span>
 ${!r.published?'<span class="flag">Koncept</span>':''}${r.sample?'<span class="flag" title="Ukázková recenze">Ukázka</span>':''}${r.mine?'<span class="own">'+btn('edit:'+f.id,'pencil','Upravit recenzi','tiny')+btn('delete:'+r.id,'trash-2','Smazat recenzi','tiny')+'</span>':''}</header>
 ${r.spoiler?'<details class="spoiler"><summary>'+icon('eye',15)+'Text prozrazuje děj, zobrazit</summary>'+body+'</details>':body}
 ${r.scenes.length?`<div class="refs">${r.scenes.map(s=>`<button class="ref" data-act="play:${f.id}:${s.time}" style="--ink:var(--k-${s.kind})" title="${esc(s.note)||types[s.kind][1]}. Přehrát od ${time(s.time)}">${emo(s.kind,14)}${time(s.time)}</button>`).join('')}</div>
 ${!withFilm&&r.scenes.some(s=>s.note)?`<details class="reactionNotes" ${r.sample?'open':''}><summary>Reakce na scény${r.sample?'':' · možné spoilery'}</summary>${r.scenes.filter(s=>s.note).map(s=>`<p><button class="link" data-act="play:${f.id}:${s.time}">${emo(s.kind,16)} ${time(s.time)}</button>${esc(s.note)}</p>`).join('')}</details>`:''}`:''}</article>`
}
function personalMoments(f,n,size){
 const groups=new Map()
 for(const m of progress(f)?.marks||[]){
 if(!kinds.includes(m.kind))continue
 const start=Math.min(n-1,Math.floor(m.time/size))*size
 if(!groups.has(start))groups.set(start,[])
 groups.get(start).push(m.kind)
 }
 if(!groups.size)return ''
 return `<div class="keys"><h3>Kde jsi reagoval</h3><ol>${[...groups].sort(([a],[b])=>a-b).map(([start,reactions])=>
 `<li><button class="when" data-act="play:${f.id}:${start}" title="Přehrát od ${time(start)}">${icon('play',13)}${time(start)}</button><div class="what"><span class="lead">${reactions.map(k=>`<span style="--ink:var(--k-${k})">${emo(k,16)}</span>`).join('')}<b>Tvoje reakce</b></span></div></li>`).join('')}</ol></div>`
}
function detail(f){
 current=f
 const stats=data.stats.filter(r=>r.film===f.id&&r.variant==='exact')
 const personal=view==='mine',simulate=!personal&&!stats.length&&demo&&!!f.slug||!personal&&!stats.length&&demo&&f.id==='19'
 const rows=personal?[]:simulate?graph(f):stats
 const size=slotLength(f.duration),n=Math.ceil(f.duration/size)
 const series=personal?personalRows(f.duration,size,progress(f)?.graph,progress(f)?.marks):Array.from({length:n},(_,i)=>rows.find(r=>r?.slot===i)||{slot:i,score:null})
 const insight=!personal&&rows.length?summaryFor(f,series,simulate):null
 const values=series.map(x=>x.score).filter(x=>x!=null)
 const avg=mean(values), all=[...reviews(f),...(demo&&!reviews(f).length&&!data.stats.some(r=>r.film===f.id&&r.variant==='exact')?examples(f):[])]
 const p=progress(f),mine=own(f)||own(f,true),hasMine=!!(p?.marks?.length||p?.graph?.some(x=>x!=null))
 render(`<div class="wrap film">
 <section class="filmhead"><a class="back" href="#home">${icon('chevron-left',16)}Všechny filmy</a>
 <div class="filmposter">${cover(f)}</div>
 <div class="filminfo"><h1 class="${f.title.length>13?'long':''}">${esc(f.title)}</h1>
 <p class="meta"><span>${f.year}</span><span>${f.genre}</span><span>${minutes(f)}</span>${rating(f)?`<span class="stars">★ ${showRating(rating(f))}</span>`:''}</p>
 ${f.desc?`<p class="desc">${esc(f.desc)}</p>`:''}
 <div class="actions"><button class="primary lg" data-act="play:${f.id}">${icon('play',19)}${started(f)?'Pokračovat od '+time(p.time):p?.done?'Pustit znovu':'Pustit film'}</button>
 ${toggle(f)}</div>
 </div></section>
 <section class="screening" id="moments"><div class="screenhead"><div><h2>Reakce diváků</h2><p class="quiet">${personal?'Tvoje křivka pozornosti a reakce z posledního sledování.':'Kde film diváky chytil a kde je ztratil. Klikni do křivky pro detail úseku.'}</p></div>
 <div class="tabs" role="group" aria-label="Čí reakce"><button class="${personal?'':'on'}" aria-pressed="${!personal}" data-act="graph:public">Všichni diváci</button><button class="${personal?'on':''}" aria-pressed="${personal}" data-act="graph:mine">Já</button></div></div>
 ${rows.length||!personal||hasMine?`<div class="readout">${avg!=null?`<strong class="metric">${Math.round(avg)} %</strong><span>${personal?'moje průměrná pozornost':'průměrná pozornost'} ${btn('privacy','info','Jak měříme pozornost','tiny')}</span>`:''}
 ${simulate?`<button class="sample" data-act="demo" title="Skrýt ukázková data">Ukázková data ${icon('x',13)}</button>`:''}
 </div>` :''}
 ${insight?`<aside id="insight" class="insight"><strong>${icon('sparkles',17)}<span>Jak film přijali diváci${insight.refresh?'':' · AI'}</span></strong><p>${esc(insight.text)}</p></aside>`:''}
 ${rows.length||(personal&&hasMine)?`${chart(series,personal,f.duration,size)}${personal?personalMoments(f,n,size):''}`:`<div class="nodata">${icon(personal?'scan-face':'chart-spline',30)}<p>${personal?'Až film zhlédneš, uvidíš tu svoje reakce vedle reakcí ostatních.':'Veřejné výsledky ukážeme, až úsek přehraje aspoň pět lidí.'}</p>${personal?`<button class="primary" data-act="play:${f.id}">${icon('play',17)}Pustit film</button>`:!demo&&f.poster?'<button data-act="demo" class="link">Zobrazit ukázku</button>':''}</div>`}</section>
 <section class="talk" id="reviews"><aside class="talkside"><h2>Recenze <span class="count">${all.length}</span></h2>
 ${rating(f)?`<p class="bigrating"><span class="stars">★</span>${showRating(rating(f))}<small>průměr z ${reviews(f).length} hodnocení</small></p>`:''}
 <button class="${mine?'soft':'primary'} wide" data-act="edit:${f.id}">${icon('pencil',16)}${mine?'Upravit moji recenzi':'Napsat recenzi'}</button>
 ${all.length?`<form data-film="${f.id}" id="ask"><label for="askq">${icon("sparkles",17)}Zeptej se na recenze</label><div class="askrow"><input id="askq" required maxlength="250" placeholder="Co diváci říkají o tempu?"><button class="primary" aria-label="Zeptat se">${icon('send',16)}</button></div><small>OpenAI dostane otázku a texty recenzí bez označených spoilerů.</small></form><div data-film="${f.id}" id="answer"></div>`:''}
 ${f.slug?`<p class="credits">© <a target="_blank" rel="noopener" href="https://studio.blender.org/projects/${f.slug}/">Blender Foundation, ${esc(f.title)}</a>. <button class="link" data-act="credits">Licence</button></p>`:''}</aside>
 <div class="talklist">${all.map(r=>review(r)).join('')||`<div class="blank">${icon('message-square',30)}<h3>Zatím žádné recenze</h3><p>Po zhlédnutí napiš, co tě chytilo. Do recenze můžeš připojit konkrétní scény.</p></div>`}</div></section></div>`)
 if(insight?.refresh)refreshSummary(f)
 if($('.hit'))wire(series,size,f.duration,f,personal,all)
 if($('#ask'))$('#ask').onsubmit=async e=>{
 e.preventDefault();if(!auth())return
 const refs=all.filter(r=>!r.spoiler).slice(0,8)
 if(!refs.length)return toast('Chybí recenze bez spoilerů.')
 const answer=$('#answer');answer.textContent='Čtu recenze…'
 try{const a=await api('ai',{film:f.id,kind:'question',context:{title:f.title,question:$('#askq').value,reviews:refs.map((r,i)=>[i+1,r.body.slice(0,320)])}})
 answer.innerHTML=esc(a.text).replace(/\[(\d+)\]/g,(_,n)=>refs[n-1]?`<button class="link" data-act="cite:${refs[n-1].id}">[${n}]</button>`:'')
 }catch(e){answer.textContent=e.message}
 }
}
function mePage(){
 const lists={started:films.filter(started),saved:films.filter(f=>state(f).saved),done:films.filter(f=>progress(f)?.done),reviews:data.reviews.filter(r=>r.mine)}
 if(!tab)tab=lists.started.length?'started':'saved'
 const tabs=[['started','Rozkoukané','history'],['saved','Uložené','bookmark'],['done','Zhlédnuté','check'],['reviews','Recenze','message-square']]
 const body=tab==='reviews'?(lists.reviews.length?`<div class="talklist">${lists.reviews.map(r=>review(r,true)).join('')}</div>`:empty('Zatím žádné recenze','Po zhlédnutí filmu napiš, co tě chytilo. Koncepty se ukládají sem.'))
 :lists[tab].length?grid(lists[tab],true):empty({saved:'Nic uloženého',started:'Nic rozkoukaného',done:'Zatím nic zhlédnutého'}[tab],{saved:'Ikonou záložky si film odložíš sem na později.',started:'Když přehrávání přerušíš, najdeš film tady i s místem, kde jsi skončil.',done:'Dokoukané filmy tu najdeš i s tvými reakcemi.'}[tab])
 render(`<div class="wrap page"><div class="tools"><h1 class="pagetitle">Moje</h1>${data.user?'':`<p class="quiet guest">Bez účtu se ukládá jen v tomto prohlížeči. <button class="link" data-act="login">Přihlásit se</button></p>`}</div>
 <div class="tabs sect" role="group" aria-label="Sekce">${tabs.map(([key,title,i])=>`<button data-act="tab:${key}" class="${key===tab?'on':''}" aria-pressed="${key===tab}">${icon(i,15)}${title}${lists[key].length?`<em>${lists[key].length}</em>`:''}</button>`).join('')}</div>${body}</div>`)
}
function route(navigate=true){
 if(dialog.open)dialog.close()
 if(activePlayer){stopPlayer();activePlayer=false}
 let [page,id,extra]=location.hash.slice(1).split('/')
 if(page==='library'){page='me';tab='saved'}
 if(page==='reviews'){page='me';tab='reviews'}
 if(navigate){search='';current=null;view='public'}
 if(page==='watch'&&find(id)){header('home');return play(find(id),extra,false)}
 header(page==='me'?'me':'home')
 if(page==='film'&&find(id))detail(find(id))
 else if(page==='me'){if(id)tab=id;mePage()}
 else home()
 if(navigate)window.scrollTo(0,0)
}
function auth(){
 if(data.user)return true
 login();return false
}
function login(create=false){
 pop(create?'Vytvořit účet':'Přihlášení',`<form id="account">
 <label>${create?'Přihlašovací jméno':'Přihlašovací jméno nebo e-mail'}
 <input type="text" name="identifier" required minlength="3" maxlength="${create?35:254}" ${create?'pattern="[A-Za-z0-9]{3,35}" title="Použij 3 až 35 písmen A–Z nebo číslic."':''} autocapitalize="none" spellcheck="false" autocomplete="username"></label>
 <label>Heslo<input name="password" type="password" required minlength="${create?15:3}" maxlength="128" autocomplete="${create?'new':'current'}-password"></label>
 ${create?'<small>Jméno i heslo musí mít alespoň 3 znaky. Pro přihlašovací jméno použij písmena A–Z nebo číslice.</small><label>Zobrazované jméno (nepovinné)<input name="displayName" autocomplete="nickname" maxlength="35" placeholder="Jméno nebo přezdívka"></label>':''}
 <p role="alert"></p>
 <button class="primary">${create?'Vytvořit účet':'Přihlásit se'}</button>
 <button type="button" class="link" data-act="${create?'login':'register'}">${create?'Už mám účet':'Vytvořit účet'}</button>
 </form><small>Bez účtu jsou knihovna a historie uložené v tomto prohlížeči.</small>`)
 $('#account').onsubmit=async e=>{
 e.preventDefault();const form=e.target;const submit=$('.primary',form);submit.disabled=true
 try{
 await api(create?'register':'login',Object.fromEntries(new FormData(form)));await load();dialog.close();route()
 if(pending){const p=pending;pending=null;edit(p.f,p.marks)}
 }catch(e){$('[role=alert]',form).textContent=e.message}finally{submit.disabled=false}
 }
}
dialog.addEventListener('cancel',()=>pending=null)
let pending
function edit(f,marks){
 if(!data.user){pending={f,marks:marks??progress(f)?.marks};login();return}
 const r=own(f,true)||own(f)
 let rating=r?.rating||0
 let scenes=(r?.scenes||[]).map(s=>({...s,keep:true}))
 for(const s of marks||progress(f)?.marks||[])if(!scenes.some(x=>x.kind===s.kind&&x.time===s.time))scenes.push({...s,keep:false})
 scenes=scenes.slice(0,150)
 pop(f.title,`<form id="write">
 <label>Přezdívka<input id="nickname" required maxlength="35" value="${esc(r?.nickname||data.user.displayName||data.reviews.find(r=>r.mine)?.nickname||'')}"></label>
 <div id="rate"></div><label>Recenze<textarea id="body" rows="4" maxlength="5000" placeholder="Co ti po filmu utkvělo v paměti?">${esc(r?.body)}</textarea></label>
 <label class="inline"><input type="checkbox" id="spoiler" ${r?.spoiler?'checked':''}> Text prozrazuje děj</label>
 <div class="row scenehead"><strong>Scény v recenzi</strong><button type="button" class="soft small" data-act="newMark">${icon('plus',15)}Přidat scénu</button></div>
 <small>Vyber scény k publikování. Ostatní poznámky zůstanou soukromé.</small>
 <div id="sceneList"></div>
 <button type="button" class="soft" id="assist">${icon('sparkles')} Navrhnout text</button>
 <small>Do OpenAI odešleš text a vybrané komentáře ke scénám. Návrh nejprve zkontroluješ.</small>
 <div id="suggest"></div><div class="actions end"><button type="button" id="draft" class="soft">Uložit koncept</button><button class="primary">Zveřejnit</button></div></form>`,true)
 const stars=()=>$('#rate').innerHTML=Array.from({length:5},(_,i)=>`<button aria-label="${i+1} z 5" type="button" class="${rating>i?'lit':''}">★</button>`).join('')
 stars();$('#rate').onclick=e=>{if(e.target.tagName==='BUTTON'){rating=[...e.currentTarget.children].indexOf(e.target)+1;stars()}}
 const source=reviewSources.get(f.id)||{yt:f.yt,delay:0}
 let preview,objectURL,trigger
 function hideClip(){
  preview?.remove()
  trigger?.setAttribute('aria-expanded','false')
  if(objectURL)URL.revokeObjectURL(objectURL)
  preview=objectURL=trigger=null
 }
 dialog.addEventListener('close',hideClip,{once:true})
 function showClip(row,scene,button){
  const toggle=button===trigger
  hideClip()
  if(toggle)return
  trigger=button
  button.setAttribute('aria-expanded','true')
  const local=['file','url','youtube','ytlink'].includes(source.src)
  const at=Math.max(0,Math.floor(scene.time+(local?source.delay||0:0)))
  const start=Math.max(0,at-5)
  preview=document.createElement('section')
  preview.className='scenePreview'
  preview.innerHTML=`<div class="row"><strong>${time(scene.time)} · ${types[scene.kind][1]}</strong><button type="button" class="round tiny" aria-label="Zavřít náhled">${icon('x',16)}</button></div>`
  row.after(preview)
  $('button',preview).onclick=()=>{button.focus();hideClip()}
  function playClip(file,url){
   const clip=document.createElement('video')
   clip.controls=clip.playsInline=true
   clip.onloadedmetadata=()=>{clip.currentTime=start;clip.play().catch(()=>{})}
   clip.ontimeupdate=()=>{if(clip.currentTime>=at+5){clip.pause();clip.ontimeupdate=null}}
   clip.onerror=()=>clip.replaceWith('Video nelze přehrát.')
   preview.append(clip)
   clip.src=file?(objectURL=URL.createObjectURL(file)):url
  }
  if(source.file||source.src==='url')playClip(source.file,source.url)
  else if(source.yt){
   const frame=document.createElement('iframe')
   frame.title='Náhled scény '+time(scene.time)
   frame.allow='autoplay; fullscreen'
   frame.src=`https://www.youtube.com/embed/${encodeURIComponent(source.yt)}?start=${start}&end=${at+5}&autoplay=1&playsinline=1`
   preview.append(frame)
  }else{
   const label=document.createElement('label')
   label.innerHTML=`V přehrávači přejdi na ${time(scene.time+(source.delay||0))} nebo vyber soubor s filmem.<input type="file" accept="video/*">`
   preview.append(label)
   label.onchange=e=>{const file=e.target.files[0];if(file){label.remove();playClip(file)}}
  }
  preview.scrollIntoView({block:'nearest'})
 }
 const redraw=()=>{
 hideClip()
 $('#sceneList').innerHTML=scenes.map((s,i)=>`<div class="editorScene"><input type="checkbox" aria-label="Připojit scénu" ${s.keep?'checked':''}><span title="${types[s.kind][1]}">${emo(s.kind,16)}</span><input type="text" aria-label="Čas" value="${time(s.time)}"><button type="button" class="scenePlay" aria-expanded="false" aria-label="Přehrát scénu ${time(s.time)}" title="Přehrát scénu">${icon('play',16)}</button><input maxlength="500" placeholder="Komentář ke scéně" value="${esc(s.note)}">${btn('remove','trash-2','Odebrat z editoru','tiny')}</div>`).join('')
 ;[...$('#sceneList').children].forEach((el,i)=>{
 const [check,t,note]=el.querySelectorAll('input')
 check.onchange=()=>scenes[i].keep=check.checked
 const playButton=$('.scenePlay',el)
 playButton.onclick=()=>showClip(el,scenes[i],playButton)
 t.onchange=()=>{hideClip();const v=t.value.split(':').reduce((a,b)=>a*60+Number(b),0);if(Number.isInteger(v)&&v>=0&&v<=f.duration)scenes[i].time=v;else toast('Čas je mimo délku filmu.');t.value=time(scenes[i].time);playButton.setAttribute('aria-label','Přehrát scénu '+t.value)}
 note.oninput=()=>{scenes[i].note=note.value;scenes[i].keep=check.checked=true}
 $('[data-act=remove]',el).onclick=()=>{scenes.splice(i,1);redraw()}
 })
 }
 redraw();$('[data-act=newMark]').onclick=()=>{if(scenes.length<150){scenes.unshift({time:0,note:'',kind:'note',keep:true});redraw()}}
 const chosen=()=>scenes.filter(s=>s.keep).map(({time,note,kind})=>({time,note,kind}))
 const save=async published=>{
 if(published&&(!rating||!$('#body').value.trim()))return toast('Přidej hodnocení a text recenze.')
 try{await api('review',{film:f.id,rating,nickname:$('#nickname').value,body:$('#body').value,scenes:chosen(),published,spoiler:$('#spoiler').checked});await load();dialog.close();route(false);toast(published?'Recenze zveřejněna':'Koncept uložen')}catch(e){toast(e.message)}
 }
 $('#write').onsubmit=e=>{e.preventDefault();save(true)};$('#draft').onclick=()=>save(false)
 $('#assist').onclick=async e=>{
 const box=$('#suggest'),notes=chosen().filter(s=>s.note.trim()).map(s=>s.note.slice(0,200)).slice(0,6)
 if(!notes.length&&!$('#body').value.trim())return toast('Napiš pár vlastních dojmů, ať má návrh z čeho vycházet.')
 e.currentTarget.disabled=true;box.textContent='Připravuji návrh…'
 try{const a=await api('ai',{kind:'review',film:f.id,context:{title:f.title,notes,text:$('#body').value.slice(0,1600)}})
 box.innerHTML='<p>'+esc(a.text)+'</p><button type="button" class="soft small">Použít návrh</button>'
 $('button',box).onclick=()=>{$('#body').value=a.text;box.innerHTML=''}
 }catch(e){box.textContent=e.message}finally{if($('#assist'))$('#assist').disabled=false}
 }
}
async function setShelf(f,patch){
 let s=state(f);if(!s.film)data.library.push(s)
 Object.assign(s,{film:f.id},patch)
 if(!data.user){localStorage.guestShelf=JSON.stringify(data.library);return}
 if('saved' in patch)await api('save',{film:f.id,saved:patch.saved})
 else await api('progress',{film:f.id,...patch.progress},{keepalive:true})
}
async function complete(f,p){
 const previous=progress(f)
 try{
 await setShelf(f,{progress:{...p,done:true}})
 header(location.hash.startsWith('#me')?'me':'home')
 toast('Film najdeš v Moje → Zhlédnuté.')
 }catch(err){state(f).progress=previous;throw err}
}
function play(f,seek,push=true){
 const p=progress(f),crowd=publicSeries(f)
 if(push&&location.hash!=='#watch/'+f.id)history.pushState(null,'','#watch/'+f.id)
 window.scrollTo(0,0)
 setup(f,seek==null||seek===''?(!p?.done&&p?.time||0):Math.max(0,+seek-4),p,{
  viewer:data.user?.id, crowd,
  sampleCrowd:!!crowd&&!data.stats.some(r=>r.film===f.id&&r.variant==='exact'),
  size:slotLength(f.duration),picks:()=>picksSection('Co si pustit dál',3),
  start:()=>{activePlayer=true},
  complete:p=>complete(f,p),
  save:progress=>setShelf(f,{progress}).catch(e=>toast(e.message)),
  exit:(marks,open)=>{
 activePlayer=false;view='public';history.replaceState(null,'',open?'#film/'+f.id:'#home')
 if(open){route(false);edit(f,marks);return}
 route()
 }
 })
}
document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-act]');if(!el)return
 const [a,id,sec]=el.dataset.act.split(':');const f=find(id)
 try{
 if(a==='close'){pending=null;dialog.close()}
 if(a==='register'||a==='login')login(a==='register')
 if(a==='profile'){
 pending=null
 if(!auth())return
 pop('Můj profil',`<p class="quiet">Přihlášen jako</p><p><strong>${esc(data.user.displayName||data.user.username||data.user.email)}</strong>${data.user.displayName&&data.user.email?'<br>'+esc(data.user.email):''}</p><button class="soft" data-act="logout">${icon('log-out',17)}Odhlásit se</button>`)
 }
 if(a==='logout'){await api('logout',{});location.reload()}
 if(a==='save'){await setShelf(f,{saved:!state(f).saved});if(location.hash.startsWith('#me'))mePage();else for(const b of document.querySelectorAll('[data-act="save:'+id+'"]'))morph(b,toggle(f));toast(state(f).saved?'Uloženo. Najdeš ho v sekci Moje.':'Odebráno z uložených')}
 if(a==='complete'&&started(f)){
 el.disabled=true
 try{await complete(f,progress(f));if(location.hash.startsWith('#me')||location.hash==='#library')mePage()}finally{el.disabled=false}
 }
 if(a==='catalogAll'){sort='';genre='';home()}
 if(a==='genre'){
 genre=genre===id?'':id||''
 home()
 }
 if(a==='edit')edit(f)
 if(a==='play'){if(dialog.open)dialog.close();play(f,sec)}
 if(a==='tab'){tab=id;history.replaceState(null,'','#me/'+id);mePage()}

 if(a==='graph'){view=id;detail(current)}
 if(a==='demo'){demo=!demo;localStorage.demo=demo?'1':'0';detail(current)}
 if(a==='cite')$('#r'+id)?.scrollIntoView({behavior:'smooth',block:'center'})
 if(a==='delete'){
 const r=data.reviews.find(r=>r.id===id);pop('Smazat '+(r.published?'recenzi':'koncept')+'?',`<p>${esc(find(r.film).title)}. Tuto akci nejde vrátit.</p><div class="actions end"><button class="soft" data-act="close">Ponechat</button><button class="primary danger" id="confirm">Smazat</button></div>`)
 $('#confirm').onclick=async()=>{await api('delete',{film:r.film,id});await load();route(false)}
 }
 if(a==='credits')pop('Filmy a licence',`<p>Filmy a plakáty krátkých filmů © <a href="https://studio.blender.org/films/" target="_blank">Blender Foundation / Blender Studio</a>.</p><p><a href="https://cloud.blender.org/spring" target="_blank">Spring</a> a <a href="https://studio.blender.org/projects/coffee-run/" target="_blank">Coffee Run</a> © Blender Foundation, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank">CC BY 4.0</a>. Video převedeno do MP4 a zmenšeno.</p><p>Plakát Interstellar · TMDB. Ikony Lucide. Rozpoznávání pomocí Teachable Machine a MediaPipe.</p>`)
 if(a==='privacy')pop('Pozornost a soukromí',`<p>Pozornost odhaduje podíl měřitelného času, kdy diváci sledují obrazovku. Pohled stranou nebo zachycený odchod se započítá až po pěti souvislých sekundách. Pauzy a výpadky kamery vynecháváme. Z důvodu odvrácení nelze usuzovat na kvalitu filmu.</p><p>Kamera se zapne jen na tvou žádost. Snímky zůstanou na zařízení. Do společné osy posíláme součty reakcí a dobu sledování bez ID účtu. Úsek se zobrazí po pěti přehráních. Úsměv a zvednutí obočí nejsou známky filmu.</p><p>Soukromá historie a značky se ukládají do účtu nebo na toto zařízení. Recenzi zveřejníš zvlášť.</p>`)
 }catch(err){toast(err.message)}
})
window.addEventListener('hashchange',route)
load().then(route).catch(()=>{main.innerHTML='<div class="wrap"><div class="blank"><h3>Katalog se nenačetl</h3><p>Zkontroluj, že běží server Ohlas, a zkus to znovu.</p><button class="primary" onclick="location.reload()">Zkusit znovu</button></div></div>'})
