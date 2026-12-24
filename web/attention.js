export const standard={yaw:0,pitch:0,horizontal:23,vertical:21,blink:0,jaw:0};
const median=values=>values.slice().sort((a,b)=>a-b)[Math.floor(values.length/2)];
export function stableSample(rows){
 const sample=Object.fromEntries(['yaw','pitch','blink','jaw','ear','roll'].map(k=>[k,median(rows.map(r=>r[k]))]));
 return rows.every(r=>Math.abs(r.yaw-sample.yaw)<6&&Math.abs(r.pitch-sample.pitch)<6)?sample:null;
}
export function calibrate([center,left,right,down,away]){
 const edge=Math.max(Math.abs(left.yaw-center.yaw),Math.abs(right.yaw-center.yaw));
 const turn=Math.abs(away.yaw-center.yaw);
 if(edge>24||turn<Math.max(20,edge+8))return null;
 return {...center,horizontal:Math.max(14,Math.min(26,edge+8,turn-5)),vertical:Math.max(15,Math.min(26,Math.abs(down.pitch-center.pitch)+5))};
}
// undefined = detector unavailable; null = detector ran but found no face.
function angleRatio(f,p){
 return Math.max(Math.abs(f.yaw-p.yaw)/p.horizontal,Math.abs(f.pitch-p.pitch)/p.vertical);
}
export function classify(prob,f,p=standard){
 const screen=prob['Looking at the screen']||0,away=prob['Not looking at the screen']||0;
 const tm=screen>=.7?'present':away>=.7?'offscreen':'unknown';
 if(f===undefined)return tm;
 if(!f)return 'unknown';
 const angle=angleRatio(f,p);
 if(angle>=1||angle>.8&&away>.42)return 'offscreen';
 if(tm!=='unknown')return tm;
 // Resolve uncertain classifications with pose, including sideways head tilt.
 if(!screen&&!away)return 'unknown';
 if(angle<.8&&away>screen+.22)return 'offscreen';
 if(angle<.8||screen>=away)return 'present';
 return 'offscreen';
}
export class AttentionFilter {
 state='unknown';lastEvidence=-Infinity;
 read(raw,t,closed=false){
  if(closed)raw='offscreen';
  if(raw==='unknown'){
   this.next=null;
   if(t-this.lastEvidence>1500)this.state='unknown';
   return this.state;
  }
  this.lastEvidence=t;
  if(this.next!==raw){this.next=raw;this.since=t}
  if(closed||this.state==='unknown'||t-this.since>=160)this.state=raw;
  return this.state;
 }
}
export class Fatigue {
 constructor(){this.events=[];this.prev=0;this.holds={};this.label='';this.closed=0;this.until=0}
 observe(f,t,p=standard){
  const gap=t-this.prev;this.prev=t;
  if(!f||gap>1600||Math.abs(f.yaw-p.yaw)>35){
   this.holds={};this.closed=0;this.label='';return false;
  }
  const eyeLimit=Math.max(.105,Math.min(.18,(p.ear||.275)*.54));
  const eyes=f.blink>Math.min(.78,Math.max(.5,p.blink+.32))||f.ear<eyeLimit;
  const mouth=f.jaw>Math.min(.7,Math.max(.41,p.jaw+.3))||f.mouth>.44;
  const tilt=Math.abs((f.roll||0)-(p.roll||0))>18||Math.abs(f.pitch-p.pitch)>16;
  const hold=(kind,active,limit)=>{
   if(!active){delete this.holds[kind];return 0}
   const item=this.holds[kind]??={since:t,fired:false};
   const ms=t-item.since;
   if(ms>=limit&&!item.fired){this.events.push({kind,t});item.fired=true}
   return ms;
  };
  this.closed=hold('eyes',eyes,850);
  const jaw=hold('mouth',mouth,1300),lean=hold('tilt',tilt,1000);
  if(this.closed>=550||jaw>=1300||lean>=1000){
   this.label=this.closed>=550?'Eyes closed':jaw>=1300?'Possible yawn':'Head tilted';
   this.until=t+1800;
  }else if(t>this.until||this.label==='Eyes closed')this.label='';
  this.events=this.events.filter(e=>t-e.t<=90000);
  const count=k=>this.events.filter(e=>e.kind===k).length;
  return !!(this.closed>=3000||count('eyes')>=3||count('mouth')>=2||
   (count('eyes')&&count('mouth'))||count('tilt')>=2&&(count('eyes')+count('mouth')>0));
 }
}
// Compare each session with its own first ten minutes. Never infer from camera gaps.
export function forecast(records,subject){
 const bins=[],step=300000;
 for(const r of records.filter(r=>!r.test&&r.subject===subject&&r.date>=Date.now()-30*86400000).slice(0,30)){
  let cursor=0;const rows=[];
  for(const s of r.segments||[]){
   const end=Math.min(cursor+s.ms,5400000);
   while(cursor<end){
    const i=Math.floor(cursor/step),stop=Math.min(end,(i+1)*step);
    const b=rows[i]??={on:0,tracked:0};
    if(s.state==='present')b.on+=stop-cursor;
    if(['present','offscreen'].includes(s.state))b.tracked+=stop-cursor;
    cursor=stop;
   }
  }
  const scores=rows.map(b=>b.tracked>=step*.7?100*b.on/b.tracked:null);
  if(scores[0]==null||scores[1]==null)continue;
  const start=(scores[0]+scores[1])/2;
  for(let i=2;i<scores.length;i++)if(scores[i]!=null)(bins[i]??=[]).push(start-scores[i]);
 }
 for(const [i,drops] of bins.entries()){
  if(drops?.length>=3&&drops.filter(x=>x>=15).length>=Math.ceil(drops.length*2/3))
   return {minute:i*5,count:drops.length,affected:drops.filter(x=>x>=15).length};
 }
 return null;
}
