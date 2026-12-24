import {classify,standard,stableSample} from './attention.js'
import {Hold} from './measure.js'
const loadScript=src=>new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=rej;document.head.append(s)})
const SMILE_HOLD_MS=200
const BROW_HOLD_MS=240
export class SadExpression {
 reset(){this.since=this.last=this.sent=undefined;this.frames=0}
 constructor(){this.reset()}
 sample(f,p,t){
  if(!f||f.smile>.26||f.jaw>.35||f.blink>.6){
   this.reset()
   return false
  }
  const corners=f.frown-p.frown
  const raised=f.brow-p.brow
  const knit=f.knit-p.knit
  const matches=corners>=.11&&f.frown>=.15&&(raised>=.12||knit>=.13)
  if(!matches||t-this.last>450)this.reset()
  if(!matches)return false
  this.last=t
  this.since??=t
  if(++this.frames<4||t-this.since<800||this.sent||t-this.previous<6000)return false
  this.previous=t
  this.sent=true
  return true
 }
}
let tm
async function prep(){
 if(!window.tf)await loadScript('/tf.min.js')
 if(!window.tmImage)await loadScript('/tm.min.js')
 return tmImage.load('/study-model/model.json','/study-model/metadata.json')
}
export function camera(video,status,mark){
 let worker,stream,ended,ready=false,busy=false,model,face,last=0,stamp=0,seen=false,profile={...standard},cal=[],neutral=false,timer,frameOK=false
 let state='unknown',notice='',hadExit=false
 const sadness=new SadExpression(),hand=new Hold(600),smile=new Hold(SMILE_HOLD_MS),brow=new Hold(BROW_HOLD_MS)
 const frame=document.createElement('canvas');frame.width=frame.height=224
 const ctx=frame.getContext('2d',{willReadFrequently:true})
 function calibration(){cal=[];neutral=true;sadness.reset();smile.reset();brow.reset()}
 function stop(){
 ended=true;clearTimeout(timer);stream?.getTracks().forEach(t=>t.stop());worker?.terminate();state='unknown';video.srcObject=null
 }
 function process(f){
 const t=performance.now()
 if(f==='ready'||f==='faceOnly'){ready=true;notice=f==='faceOnly'?' · bez gest':'';busy=false;calibration();return}
 if(f==='error'){ready=false;notice=' · pouze základní měření';return}
 busy=false;last=t;face=f.noFace?null:f
 if(!frameOK||!face){
 sadness.reset()
 smile.sample(null,t)
 brow.sample(null,t)
 }
 if(!frameOK)return
 const g=hand.sample(f.gesture,t)
 if(g)mark(g,.6)
 if(!face)return
 seen=true;hadExit=false
 if(neutral&&Math.abs(f.yaw)<18&&Math.abs(f.pitch)<28&&f.blink<.6){
 cal.push(f);if(cal.length>=9){
 const ref=stableSample(cal)
 if(ref){profile={...standard,...ref};for(const key of ['smile','brow','down','frown','knit'])profile[key]=cal.reduce((s,v)=>s+v[key],0)/cal.length;neutral=false}
 cal=[]
 }}
 if(neutral)return
 // A smile can narrow the eyes. Use head pose for this reaction so a squint
 // does not prevent detection or change the attention score.
 const facingScreen=Math.abs(f.yaw-profile.yaw)<=23&&Math.abs(f.pitch-profile.pitch)<=21
 const smileThreshold=Math.max(.32,(profile.smile??0)+.16)
 if(smile.sample(facingScreen&&f.smile>=smileThreshold?'smile':null,t)){
  mark('smile',SMILE_HOLD_MS/1000)
 }
 const looking=facingScreen&&state==='present'
 if(sadness.sample(looking?f:null,profile,t))mark('cry',.8)
 const browThreshold=Math.max(.55,(profile.brow??0)+.34)
 if(brow.sample(looking&&f.frown-profile.frown<.09&&f.brow>browThreshold?'brow':null,t)){
  mark('brow',BROW_HOLD_MS/1000)
 }
 }
 async function tick(){
 if(ended)return
 try{
 if(video.readyState<2||!stream.getVideoTracks()[0]?.enabled||stream.getVideoTracks()[0].muted||stream.getVideoTracks()[0].readyState!=='live'){state='unknown';status('Čekám na obraz…');return}
 const side=Math.min(video.videoWidth,video.videoHeight)
 ctx.setTransform(-1,0,0,1,224,0)
 ctx.drawImage(video,(video.videoWidth-side)/2,(video.videoHeight-side)/2,side,side,0,0,224,224)
 const px=ctx.getImageData(0,0,224,224).data
 let sum=0,sq=0
 for(let i=0;i<px.length;i+=64){let v=px[i+1];sum+=v;sq+=v*v}
 const n=px.length/64
 frameOK=sum/n>15&&sq/n-(sum/n)**2>35
 if(ready&&!busy){
 busy=true
 const bm=await createImageBitmap(video,{resizeWidth:480,resizeHeight:Math.round(video.videoHeight*480/video.videoWidth)})
 if(ended){bm.close();return}
 worker.postMessage(bm,[bm])
 }
 const preds=model?await model.predict(frame,false):[]
 const prob=Object.fromEntries(preds.map(x=>[x.className,x.probability]))
 if(ended)return
 const t=performance.now();stamp=t
 const f=ready?t-last<1400?face:null:undefined
 const empty=prob['Person not in the frame']||0
 if(!frameOK){state='unknown';hadExit=false}
 else if(!f&&ready){
 if(seen&&t-last<1400&&empty>.62)hadExit=true
 state=hadExit&&t-last<1400?'absent':'unknown'
 }else{
 state=classify(prob,f,profile)
 if(f&&(f.blink>.62||f.ear<(profile.ear||.25)*.52||f.down>Math.max(.64,(profile.down||0)+.36)))state='offscreen'
 if(f&&!model)state=Math.abs(f.yaw-profile.yaw)>23||Math.abs(f.pitch-profile.pitch)>21||f.blink>.62?'offscreen':'present'
 }
 const label=!frameOK?'Slabý nebo zakrytý obraz':!ready&&!notice?'Načítám modely…':neutral&&face?'Dívej se na obrazovku s neutrálním výrazem…':({unknown:'Tvář není vidět',present:'Sleduješ obrazovku',offscreen:'Pohled stranou',absent:'Mimo záběr'})[state]
 status(label+notice)
 }catch{state='unknown';status('Měření pozastaveno')}finally{if(!ended)timer=setTimeout(tick,85)}
 }
 async function start(){
 try{
 stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480}},audio:false})
 if(ended)return stop()
 video.srcObject=stream;await video.play()
 if(ended)return stop()
 worker=new Worker('/face-worker.js')
 worker.onmessage=e=>process(e.data);worker.onerror=()=>process('error')
 ;(tm??=prep()).then(m=>model=m).catch(()=>{tm=null;notice=' · bez Teachable Machine'})
 tick()
 }catch{stop();status('Kamera není dostupná. Zkontroluj oprávnění.')}
 }
 start()
 return {stop,calibration,read:()=>ended||performance.now()-stamp>1400?'unknown':state}
}
