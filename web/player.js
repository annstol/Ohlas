import {chart,wire} from './timeline.js'
import {personalRows} from './insights.js'
import {$,esc,icon,emo,feelings,btn,time,types,toast,api} from './common.js'
import {Exposure} from './measure.js'
import {camera} from './camera.js'
let cancel,ytApi
export const reviewSources=new Map()
export function stopPlayer(){cancel?.()}
function youtube(){
 if(window.YT?.Player)return Promise.resolve()
 return ytApi??=new Promise((resolve,reject)=>{
 window.onYouTubeIframeAPIReady=resolve
 const script=document.createElement('script');script.src='https://www.youtube.com/iframe_api'
 script.onerror=()=>{ytApi=null;reject()};document.head.append(script)
 })
}
function send(rows,viewer){
 if(!viewer)return Promise.resolve()
 return api('measure',{film:rows[0].film,rows:rows.map(x=>x.row),viewer},{keepalive:true}).catch(()=>{
 try{localStorage.setItem('pending:'+viewer+':'+crypto.randomUUID(),JSON.stringify({film:rows[0].film,rows:rows.map(x=>x.row),viewer}))}catch{}
 })
}
export async function retry(viewer){
 if(!viewer)return
 for(const k of Object.keys(localStorage).filter(k=>k.startsWith('pending:'+viewer+':'))){
 try{await api('measure',JSON.parse(localStorage[k]));localStorage.removeItem(k)}catch{return}
 }
}

const store={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}}}
const kinds=feelings,keyOf={up:'1',down:'2',smile:'3',brow:'4',fear:'5',cry:'6'}
const rate=(r,k)=>!r||r[k]==null?0:r.n?100*r[k]/r.n:r[k]
const plural=n=>n===1?'reakce':n>1&&n<5?'reakce':'reakcí'
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches

/* The screening room. Opens straight away: the film waits for Play if it has a source,
   otherwise the screen asks where to play it from. Camera and other viewers’ reactions
   are switched on in the room itself. */
export function setup(f,start,prev,hooks){
 retry(hooks.viewer)
 const main=$('main'),crowd=hooks.crowd,size=hooks.size
 const choices={...(f.yt?{youtube:'YouTube'}:{}),file:'Soubor ze zařízení',url:'Přímý odkaz MP4',ytlink:'Odkaz YouTube',netflix:'Netflix',amazon:'Prime Video',other:'Jiný přehrávač'}
 const manual=['netflix','amazon','other']
 let marks=start>0&&prev&&!prev.done?[...(prev.marks||[])]:[],prior=start>0&&!prev?.done?prev?.graph||[]:[]
 let position=start,finished=false,closed=false,cam=null,media=null,crowdOn=!!crowd&&store.get('crowd')!=='0'

 hooks.start()
 document.body.classList.add('watching')
 main.innerHTML=`<section class="room wrap">
 <div class="roomhead"><button id="leave" class="soft small">${icon('chevron-left',16)}Ukončit</button>
 <div class="roomtitle"><h1>${esc(f.title)}</h1><span id="srcinfo"></span></div>
 </div>
 <div class="screen"><div id="stage"></div>
 <section id="camera-intro" class="cameraIntro" hidden>
 <div><h2>Zapni kameru pro plný zážitek</h2><p>Kamera odhaduje reakce z výrazu tváře a gest. Obraz zůstává v zařízení.</p></div>
 <div class="actions">
 <button type="button" class="primary" id="camera-start">${icon('scan-face',19)}Zapnout kameru</button>
 <button type="button" class="soft" id="camera-skip">Teď ne</button>
 </div></section></div>
 <p id="playererror" hidden>Tento zdroj nejde přehrát. <button class="link" data-room="source">Vybrat jiný zdroj</button></p>
 <div class="crowdstrip" id="strip" hidden><span>Ostatní diváci</span><div class="track" title="Reakce ostatních diváků v úsecích, které už máš za sebou"><div class="cells"></div><b class="head"></b></div></div>
 <p class="voteHint"><strong>Palce mají větší význam.</strong> Vyjadřují, jestli se ti scéna líbí. Ostatní reakce ukazují, co v tobě vyvolala.</p>
 <div class="console">
 <div class="votes" role="group" aria-label="Reakce">${kinds.map(k=>`<button type="button" class="vote ${k==='up'||k==='down'?'verdict':'feel'}" data-react="${k}" style="--ink:var(--k-${k})" aria-label="${types[k][1]}" title="${types[k][1]} (klávesa ${keyOf[k]}${k==='up'?' nebo +':k==='down'?' nebo −':''})">${emo(k,28)}<kbd>${keyOf[k]}</kbd></button>`).join('')}</div>
 <span id="counter"></span>
 <div class="switches">
 <button type="button" class="switch" id="camswitch" aria-pressed="false">${icon('scan-face',17)}<span>Kamera</span></button>
 <button type="button" class="switch" id="crowdswitch" aria-pressed="${crowdOn}" ${crowd?'':'disabled title="Pro tento film zatím nejsou reakce ostatních"'}>${icon('message-square',17)}<span class="long">Reakce ostatních</span><span class="short">Ostatní</span></button>
 ${btn('expand','maximize','Celá obrazovka')}</div></div>
 <div class="panels">
 <section class="panel" id="campanel" hidden><div class="viewfinder">${icon('scan-face',34)}<video id="preview" muted playsinline></video></div>
 <div><strong id="camstatus">Kamera vypnutá</strong><p>Kamera pozná, kdy se díváš jinam, a zachytí 👍 nebo 👎, když gesto podržíš půl sekundy. Obraz se zpracovává jen v tomto zařízení a nikam se neukládá. Odesíláme jen anonymní souhrny.</p>
 <div class="actions"><button type="button" class="primary small" id="camtoggle">Zapnout kameru</button><button type="button" class="link" id="cal" hidden>Kalibrovat</button></div></div></section>
 </div>
 <div id="moments" aria-label="Tvoje reakce"></div></section>`
 const screen=$('.screen'),stage=$('#stage')

 // Your reactions
 function draw(){
 $('#counter').innerHTML=`<b>${marks.length}</b> ${plural(marks.length)}`
 $('#moments').innerHTML=marks.map((m,i)=>`<button data-index="${i}" class="chip" style="--ink:var(--k-${m.kind})" title="Přetočit na ${time(m.time)}">${emo(m.kind,15)}${time(m.time)}</button>`).join('')
 }
 draw()
 $('#moments').onclick=e=>{const b=e.target.closest('button');if(b&&media)media.seek(Math.max(0,marks[b.dataset.index].time-4),true)}
 function mark(k,adj=0,manualPress=false){
 if(!media){
  if(manualPress)toast('Nejdřív vyber zdroj filmu.')
  return
 }
 if(!manualPress&&!media.playing())return
 const reactionPosition=manualPress?media.time():position
 const t=Math.min(f.duration-1,Math.max(0,Math.floor(reactionPosition-adj)))
 if(marks.some(m=>m.time===t&&m.kind===k))return
 media.exposure.mark(t,k)
 marks.push({kind:k,time:t,note:''})
 if(marks.length>150){const i=marks.findIndex(x=>['smile','brow'].includes(x.kind));marks.splice(Math.max(i,0),1)}
 draw()
 }
 function keys(e){if(e.repeat||['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)||e.ctrlKey||e.metaKey)return
 if(['+','=','-'].includes(e.key))mark(e.key==='-'?'down':'up',0,true)
 const byKey=kinds.find(k=>keyOf[k]===e.key);if(byKey)mark(byKey,0,true)}
 document.addEventListener('keydown',keys)
 for(const b of document.querySelectorAll('[data-react]'))b.onclick=()=>mark(b.dataset.react,0,true)
 $('[data-act=expand]').onclick=()=>document.fullscreenElement?document.exitFullscreen():screen.requestFullscreen?.()

 // Camera
 const preview=$('#preview'),status=$('#camstatus'),campanel=$('#campanel'),camswitch=$('#camswitch')
 const cameraIntro=$('#camera-intro')
 let cameraPromptDismissed=false
 let hintTimer
 const statusText=s=>{if(!hintTimer&&status.textContent!==s)status.textContent=s}
 function camOn(){
 status.textContent='Čekám na kameru…'
 cam=camera(preview,statusText,(k,d)=>{status.textContent='Zachyceno: '+types[k][1];clearTimeout(hintTimer);hintTimer=setTimeout(()=>hintTimer=null,1300);mark(k,d)})
 cameraPromptDismissed=true;cameraIntro.hidden=true
 store.set('camOK','1');sync()
 }
 function camOff(){cam?.stop();cam=null;status.textContent='Kamera vypnutá';sync()}
 function sync(){
 camswitch.setAttribute('aria-pressed',!!cam);$('.viewfinder').classList.toggle('enabled',!!cam);$('#cal').hidden=!cam
 $('#camtoggle').textContent=cam?'Vypnout kameru':'Zapnout kameru'
 }
 camswitch.onclick=()=>{
 if(cam){camOff();campanel.hidden=true;return}
 campanel.hidden=false
 if(store.get('camOK')==='1')camOn()
 campanel.scrollIntoView({block:'nearest',behavior:reduced()?'auto':'smooth'})
 }
 $('#camera-skip').onclick=()=>{cameraPromptDismissed=true;cameraIntro.hidden=true;camswitch.focus()}
 $('#camera-start').onclick=()=>{campanel.hidden=false;if(!cam)camOn()}
 $('#camtoggle').onclick=()=>cam?camOff():camOn()
 $('#cal').onclick=()=>cam?.calibration()

 // Other viewers' reactions, revealed only for the part you have already watched
 const strip=$('#strip')
 if(crowd){
 const max=Math.max(4,...crowd.map(r=>Math.max(...kinds.map(k=>rate(r,k)))))
 $('.cells',strip).innerHTML=crowd.map((r,i)=>{const k=kinds.reduce((a,b)=>rate(r,a)>=rate(r,b)?a:b),v=rate(r,k)
 return `<i data-slot="${i}" style="--ink:var(--k-${k});--v:${Math.max(.08,v/max)}" title="${time(i*size)}: nejčastěji ${types[k][1].toLowerCase()}"></i>`}).join('')
 }
 function showCrowd(){strip.hidden=!crowdOn;$('#crowdswitch').setAttribute('aria-pressed',crowdOn)}
 showCrowd()
 $('#crowdswitch').onclick=()=>{if(!crowd)return;crowdOn=!crowdOn;store.set('crowd',crowdOn?'1':'0');showCrowd();if(crowdOn)toast('Reakce ostatních uvidíš vždy až v místě, kam dojdeš.')}
 function crowdTick(){
 if(!crowd)return
 const slot=Math.min(crowd.length-1,Math.floor(position/size))
 strip.style.setProperty('--at',100*position/f.duration+'%')
 for(const c of strip.querySelectorAll('.cells i'))c.classList.toggle('seen',+c.dataset.slot<=slot)

 }

 // Playback source
 function picker(current){
 cameraIntro.hidden=true
 media?.stop();media=null
 stage.innerHTML=`<form class="picker"><h2>Odkud film pustíš?</h2>
 <div class="sources" role="radiogroup" aria-label="Zdroj">${Object.entries(choices).map(([v,t],i)=>`<label class="source"><input type="radio" name="src" value="${v}" ${(current?current===v:i===0)?'checked':''}><span>${t}</span></label>`).join('')}</div>
 <div id="field"></div>
 <details><summary>${icon('settings-2',15)}Čas a verze filmu ${icon('chevron-down',15)}</summary>
 <label>Začít od sekundy filmu<input id="start" type="number" min="0" max="${f.duration}" value="${Math.floor(position)}"></label>
 <label>Úvod navíc ve zdroji (sekundy)<input id="delay" type="number" min="-3600" max="3600" value="0"></label>
 <label class="inline"><input type="checkbox" id="cut"> Mám jiný střih filmu</label></details>
 <button class="primary">${icon('play',17)}Spustit</button></form>`
 const form=$('.picker',stage)
 const change=()=>{
 const src=form.src.value
 $('#field').innerHTML=src==='file'?`<label class="drop">${icon('monitor-play',26)}<strong>Vybrat video ze zařízení</strong><small>Soubor zůstane v tvém zařízení.</small><input type="file" accept="video/*" required></label>`:['url','ytlink'].includes(src)?`<input type="url" required placeholder="https://…" aria-label="Odkaz na video">`:manual.includes(src)?`<p class="hint">Pusť film ve druhém okně a tady spusť odpočet ve stejnou chvíli. Po pauze nebo přetočení čas srovnej. Reakce se počítají jako odhad.</p>`:''
 const input=$('#field input[type=file]');if(input)input.onchange=()=>$('.drop strong').textContent=input.files[0]?.name||'Vybrat video ze zařízení'
 }
 form.onchange=e=>{if(e.target.name==='src')change()};change()
 form.onsubmit=e=>{
 e.preventDefault()
 const src=form.src.value,raw=$('#field input')?.value
 const cfg={src,yt:f.yt,delay:+$('#delay').value||0,cut:$('#cut').checked}
 if(src==='file'){cfg.file=$('#field input').files[0];cfg.url=URL.createObjectURL(cfg.file)}
 if(src==='url'||src==='ytlink'){
 let link;try{link=new URL(raw)}catch{return toast('Zadej celý odkaz.')}
 if(link.protocol!=='https:')return toast('Použij adresu HTTPS.')
 if(src==='url')cfg.url=raw
 else{cfg.yt=link.hostname==='youtu.be'?link.pathname.slice(1):link.searchParams.get('v');if(!/^[a-zA-Z0-9_-]{11}$/.test(cfg.yt||''))return toast('Zadej odkaz na video YouTube.')}
 }
 position=Math.max(0,Math.min(f.duration,+$('#start').value||0))
 begin(cfg)
 }
 $('#srcinfo').innerHTML=''
 }
 main.querySelector('.room').addEventListener('click',e=>{if(e.target.closest('[data-room=source]'))picker(media?.cfg.src)})

 function begin(cfg){
 cameraIntro.hidden=!!cam||cameraPromptDismissed
 media?.stop()
 $('#playererror').hidden=true
 const external=manual.includes(cfg.src),viaYT=['youtube','ytlink'].includes(cfg.src)
 const variant=cfg.cut?'other':external?'estimate':'exact'
 const exposure=new Exposure(f,variant)
 let player,playing=false,last=performance.now(),saveAt=last,stopped=false
 stage.innerHTML=external?`<div class="external"><strong>${choices[cfg.src]}</strong><p id="exttime"></p><button id="toggle" class="primary">${icon('play',17)}Spustit</button><label>Čas v přehrávači<input value="${time(position+cfg.delay)}" id="extpos" aria-describedby="exthint"></label><small id="exthint">mm:ss nebo hh:mm:ss</small><button class="soft small" id="sync">Srovnat čas</button></div>`:viaYT?'<div id="youtube"></div>':'<video controls playsinline id="movie"></video>'
 $('#srcinfo').innerHTML=`${choices[cfg.src]}${external?', ruční čas':''} <button class="link" data-room="source">Změnit zdroj</button>`
 const vid=$('#movie')
 const setPos=t=>{
 position=Math.max(0,Math.min(f.duration,t));exposure.break()
 if(vid)vid.currentTime=Math.max(0,t+cfg.delay)
 if(player?.seekTo)player.seekTo(Math.max(0,t+cfg.delay),true)
 }
 function save(){
 const packed=[...exposure.dirty].map(r=>({film:f.id,row:{...r}}));exposure.dirty.clear()
 const tasks=[]
 while(packed.length)tasks.push(send(packed.splice(0,50),hooks.viewer))
 const graph=exposure.graph().map((v,i)=>v??prior[i]??null)
 return Promise.all([...tasks,hooks.save({time:Math.floor(position),marks,graph,done:finished,date:Date.now()})])
 }
 function tick(){
 const now=performance.now(),dt=now-last;last=now
 let pos=position
 if(vid){playing=!vid.paused&&!vid.seeking&&vid.readyState>=2;pos=vid.currentTime-cfg.delay}
 else if(viaYT){playing=player?.getPlayerState?.()===1;if(playing)pos=player.getCurrentTime()-cfg.delay}
 else{if(playing)pos+=dt/1000;$('#exttime').textContent=time(pos+cfg.delay)}
 if(playing&&dt<1300&&pos>position&&pos-position<2.8&&pos<=f.duration&&pos>0){
 if(cam)exposure.sample(position,(pos-position)*1000,cam.read())
 }else if(!playing||dt>=1300||Math.abs(pos-position)>=2.8)exposure.break()
 if(pos>=0&&(playing||vid?.readyState>0))position=Math.min(pos,f.duration)
 if(now-saveAt>10000){saveAt=now;save()}
 crowdTick()
 if(external&&position>=f.duration)end(true)
 }
 const timer=setInterval(tick,200)
 const error=()=>{if(!stopped)$('#playererror').hidden=false}
 if(vid){
 vid.onerror=error;vid.src=cfg.url
 vid.onloadedmetadata=()=>{setPos(position)}
 vid.onended=()=>end(true)
 }else if(external){
 $('#toggle').onclick=e=>{playing=!playing;e.currentTarget.innerHTML=playing?icon('pause',17)+'Pauza':icon('play',17)+'Pokračovat'}
 $('#sync').onclick=()=>{const v=$('#extpos').value.split(':').reduce((n,t)=>n*60+Number(t),0);if(Number.isFinite(v)&&v>=0){setPos(v-cfg.delay);toast('Čas srovnán')}else toast('Zadej čas jako mm:ss.')}
 }else youtube().then(()=>{if(!stopped)player=new YT.Player('youtube',{videoId:cfg.yt,playerVars:{autoplay:0,start:Math.max(0,Math.floor(position+cfg.delay)),playsinline:1},events:{onError:error,onStateChange:e=>{if(e.data===0)end(true)}}})}).catch(error)
 const currentPosition=()=>{
  const seconds=vid?.readyState>0?vid.currentTime:(player?.getPlayerState?.()===-1?undefined:player?.getCurrentTime?.())
  return Number.isFinite(seconds)?seconds-cfg.delay:position
 }
 media={cfg,exposure,playing:()=>playing,time:currentPosition,seek:setPos,save,
 stop(){if(stopped)return Promise.resolve();stopped=true;clearInterval(timer);exposure.break();vid?.pause();player?.destroy?.();if(cfg.src==='file'&&!cfg.keep)URL.revokeObjectURL(cfg.url);return save()}}
 }
 if(f.yt)begin({src:'youtube',yt:f.yt,delay:0})
 else picker()

 // Leaving: save, then compare your moments with everyone else's
 function teardown(){
 if(closed)return Promise.resolve()
 closed=true;cancel=null
 document.removeEventListener('keydown',keys)
 cam?.stop();if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
 document.body.classList.remove('watching')
 if(media?.cfg.src==='file')media.cfg.keep=true
 return media?media.stop():Promise.resolve()
 }
 cancel=teardown
 $('#leave').onclick=()=>end(false)
 async function end(done){
 if(closed)return
 finished=done||position>=f.duration-1
 const cfg=media?.cfg,scores=media?.exposure.graph()||[],saving=teardown()
 if(cfg)reviewSources.set(f.id,cfg)
 const series=personalRows(f.duration,size,Array.from({length:Math.ceil(f.duration/size)},(_,i)=>scores[i]??prior[i]),marks)
 const graph=series.map(r=>r.score).filter(x=>x!=null)
 const avg=graph.length?Math.round(graph.reduce((a,b)=>a+b)/graph.length)+' %':'—'
 const mine=marks.filter(m=>kinds.includes(m.kind)).sort((a,b)=>a.time-b.time)
 const rows=mine.slice(0,24).map(m=>{
 const r=crowd?.[Math.min(crowd.length-1,Math.floor(m.time/size))]
 const same=r?rate(r,m.kind):null,dominant=r?kinds.reduce((a,b)=>rate(r,a)>=rate(r,b)?a:b):null
 return {m,r,same,agree:!!r&&rate(r,dominant)>0&&dominant===m.kind}
 })
 const compared=rows.filter(x=>x.r),agree=compared.filter(x=>x.agree).length
 main.innerHTML=`<div class="wrap recap"><p class="status">${icon(finished?'check':'history',16)}${finished?'Dokoukáno':'Zastaveno v '+time(position)+', příště navážeš'}</p><h1>${esc(f.title)}</h1>
 <div class="figures"><div><strong>${mine.length}</strong><span>${plural(mine.length)}</span></div>${compared.length?`<div><strong>${agree} z ${compared.length}</strong><span>chvil jsi cítil se sálem</span></div>`:''}<div><strong>${avg}</strong><span>${graph.length?'tvoje pozornost':'pozornost se bez kamery neměří'}</span></div></div>
 <section class="screening" id="audience-timeline"><h2>Pozornost a reakce všech diváků</h2>
 ${hooks.sampleCrowd?'<p class="quiet lede">Ukázková data</p>':''}
 ${crowd?chart(crowd,false,f.duration,size):'<p class="quiet">Zatím není dost přehrání pro zobrazení reakcí diváků.</p>'}
 </section>
 <section class="screening" id="personal-timeline"><h2>Moje pozornost a reakce</h2>
 ${!graph.length?'<p class="quiet">Bez měření kamery se zobrazují jen zaznamenané reakce.</p>':''}
 ${chart(series,true,f.duration,size)}</section>
 <div class="actions">
 ${finished?'':`<button id="markDone" class="soft">${icon('check',17)}Označit jako zhlédnuté</button>`}
 <button id="writeNow" class="primary">${icon('pencil',17)}Napsat recenzi</button>
 <button id="back" class="soft">${icon('chevron-left',17)}Zpět do katalogu</button>
 </div>
 ${hooks.picks?.()||''}
 <h2>${rows.length?'Ty a ostatní ve stejných chvílích':'Tentokrát bez reakcí'}</h2>
 ${rows.length?'':'<p class="quiet">Příště stiskni 1 až 6 nebo klikni na reakci ve chvíli, kdy tě něco chytí. Pak tu uvidíš, jestli to ostatní cítili stejně.</p>'}
 <div class="compare">${rows.map((x,i)=>`<button class="moment" data-jump="${i}" style="--ink:var(--k-${x.m.kind})">
 <span class="when">${time(x.m.time)}</span><span class="you" title="${types[x.m.kind][1]}">${emo(x.m.kind,20)}</span>
 <span class="others">${x.r?`<span class="meter" aria-hidden="true"><i style="width:${Math.min(100,x.same*3)}%"></i></span><span>${x.agree?'Sál to cítil stejně':x.same>=1?'Pár lidí taky, většina jinak':'Tady jsi byl se svým názorem sám'}</span>`:'<span>Tady sál zatím nereagoval</span>'}</span>${icon('play',15)}</button>`).join('')}</div></div>`
 wire(series,size,f.duration,f,true,[],$('#personal-timeline'))
 if(crowd)wire(crowd,size,f.duration,f,false,[],$('#audience-timeline'))
 window.scrollTo(0,0)
 let replay,replayReady=false,replayStart=0,recapClosed=false
 function closeRecap(){
 if(recapClosed)return
 recapClosed=true;cancel=null
 replay?.destroy?.();$('#recap-player video')?.pause()
 if(cfg?.src==='file')URL.revokeObjectURL(cfg.url)
 }
 cancel=closeRecap
 const markDone=$('#markDone')
 if(markDone)markDone.onclick=async()=>{
 markDone.disabled=true
 try{
 await saving
 if(recapClosed)return
 await hooks.complete({time:Math.floor(position),marks,graph:series.map(r=>r.score),date:Date.now()})
 finished=true
 if(!recapClosed){
 $('.recap .status').innerHTML=icon('check',16)+'Zhlédnuto'
 markDone.remove()
 }
 }catch(e){markDone.disabled=false;toast(e.message)}
 }
 const leave=openReview=>{closeRecap();hooks.exit(mine,openReview)}
 $('#writeNow').onclick=()=>leave(true)
 $('#back').onclick=()=>leave(false)
 for(const button of document.querySelectorAll('[data-jump]'))button.onclick=()=>{
 const moment=rows[button.dataset.jump].m
 if(!cfg||manual.includes(cfg.src))return toast('V přehrávači přejdi na '+time(moment.time+(cfg?.delay||0)))
 replayStart=Math.max(0,Math.floor(moment.time+cfg.delay-4))
 let container=$('#recap-player')
 if(!container){container=document.createElement('div');container.id='recap-player';$('.compare').before(container)}
 if(['youtube','ytlink'].includes(cfg.src)){
 if(!replay&&container.childElementCount===0){
 container.innerHTML='<div id="recap-youtube"></div>'
 const showError=()=>{if(recapClosed)return;replay?.destroy?.();replay=null;replayReady=false;container.textContent='Video se nepodařilo přehrát. Zkus to znovu.'}
 youtube().then(()=>{
 if(recapClosed||!container.isConnected)return
 replay=new YT.Player('recap-youtube',{videoId:cfg.yt,playerVars:{autoplay:1,start:replayStart,playsinline:1},events:{onReady:({target})=>{if(recapClosed)return;replayReady=true;target.seekTo(replayStart,true);target.playVideo()},onError:showError}})
 }).catch(showError)
 }else if(replayReady){replay.seekTo(replayStart,true);replay.playVideo()}
 }else{
 let clip=$('video',container)
 if(!clip){clip=document.createElement('video');clip.controls=true;clip.playsInline=true;container.append(clip);clip.src=cfg.url}
 clip.currentTime=replayStart;clip.play().catch(()=>{})
 }
 container.scrollIntoView({block:'center'})
 }
 }
}
