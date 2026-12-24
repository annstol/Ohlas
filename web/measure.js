import {slotLength} from './catalog.js'
const DISTRACTION_THRESHOLD_MS=5000
const distracted=state=>state==='offscreen'||state==='absent'
export class Hold{
 constructor(delay){this.delay=delay;this.reset()}
 reset(){this.type=null;this.sent=false}
 sample(kind,t){
 if(!kind){if(t-this.last>260)this.reset();return}
 if(this.type!==kind||t-this.last>850){this.type=kind;this.start=t;this.sent=false}
 this.last=t
 if(!this.sent&&t-this.start>=this.delay){this.sent=true;return kind}
 }
}
export class Exposure{
 constructor(f,variant){
 this.f=f;this.variant=variant;this.size=slotLength(f.duration);this.rows=new Map();this.dirty=new Set();this.pending=[]
 }
 bucket(t){
 const slot=Math.floor(Math.min(this.f.duration-.01,Math.max(0,t))/this.size)
 if(!this.rows.has(slot))this.rows.set(slot,{slot,variant:this.variant,nonce:crypto.randomUUID(),rev:0,seen:0,away:0,up:0,down:0,smile:0,brow:0,fear:0,cry:0})
 return this.rows.get(slot)
 }
 mark(t,k){const r=this.bucket(t);if(r[k]<200)r[k]++;r.rev++;this.dirty.add(r)}
 add(t,d,key){
 const r=this.bucket(t),max=Math.min(this.size,this.f.duration-r.slot*this.size)*1000
 r[key]+=Math.min(Math.round(d),Math.max(0,max-r.seen-r.away))
 r.rev++;this.dirty.add(r)
 }
 settle(confirmed=false){
 for(const [t,d,state] of this.pending){
  if(confirmed||state==='offscreen')this.add(t,d,confirmed?'away':'seen')
 }
 this.pending=[]
 }
 sample(t,ms,state){
 if(state!==this.state&&!(distracted(state)&&distracted(this.state))){
  this.settle()
  this.held=0
 }
 this.state=state
 if(state==='present')return this.add(t,ms,'seen')
 if(!distracted(state))return
 this.held+=ms
 this.pending.push([t,ms,state])
 if(this.held>=DISTRACTION_THRESHOLD_MS)this.settle(true)
 }
 break(){this.settle();this.state=null;this.held=0}
 graph(){
 const a=Array(Math.ceil(this.f.duration/this.size)).fill(null)
 for(const r of this.rows.values())if(r.seen+r.away)a[r.slot]=Math.round(100*r.seen/(r.seen+r.away))
 return a
 }
}
