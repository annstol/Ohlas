export const $=(s,root=document)=>root.querySelector(s)
export const esc=s=>String(s??'').replace(/[<>&"']/g,t=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'})[t])
export const icon=(name,size=19)=>`<i aria-hidden="true" style="--s:${size}px;--i:url(/assets/icons/${name}.svg)"></i>`
export const btn=(act,img,title,more='')=>`<button type="button" class="round ${more}" data-act="${act}" aria-label="${title}" title="${title}">${icon(img)}</button>`
export const time=t=>{t=Math.floor(Math.max(0,t||0));return [Math.floor(t/3600)||null,Math.floor(t/60)%60,t%60].filter(x=>x!=null).map(x=>('0'+x).slice(-2)).join(':')}
// Reactions: two verdicts and four emotions. Drawn as line icons; the label is only for screen readers and tooltips.
export const types={up:['thumbs-up','Líbí se mi'],down:['thumbs-down','Nelíbí se mi'],smile:['face-laugh','Směju se'],brow:['face-wow','Wow'],fear:['face-fear','Bojím se'],cry:['face-cry','Smutek nebo dojetí'],note:['pencil','Poznámka']}
export const feelings=['up','down','smile','brow','fear','cry']
export const emo=(k,size=19)=>icon((types[k]||types.note)[0],size)
export const dialog=$('dialog')
dialog.addEventListener('close',()=>{if($('.toast',dialog))document.body.append($('.toast',dialog))})
let timer
export function toast(s){const t=$('.toast');(dialog.open?dialog:document.body).append(t);t.hidden=false;t.textContent=s;clearTimeout(timer);timer=setTimeout(()=>t.hidden=true,3400)}
export function pop(title,html,wide=false){
 const notice=$('.toast');if(notice)document.body.append(notice);dialog.className=wide?'big':'';dialog.innerHTML=`<div class="dhead"><h2>${esc(title)}</h2>${btn('close','x','Zavřít')}</div>`+html
 if(!dialog.open)dialog.showModal();dialog.scrollTop=0
}
export async function api(path,body,options={}){
 const res=await fetch('/api/'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),...options}:{cache:'no-store'})
 const value=await res.json()
 if(!res.ok){
 throw Error(path==='ai'?(res.status===429?'Měsíční kapacita asistenta byla vyčerpána.':'Asistent není dostupný. Zkus to později.'):value.error||'Akci se nepodařilo dokončit.')
 }
 return value
}
