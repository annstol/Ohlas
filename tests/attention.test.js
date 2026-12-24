import test from 'node:test';
import assert from 'node:assert/strict';
import {calibrate,stableSample,classify,Fatigue,forecast} from '../web/attention.js';
const face=(yaw=0,pitch=0,blink=.12,jaw=.08)=>({yaw,pitch,blink,jaw});
const screen={'Looking at the screen':.99},away={'Not looking at the screen':.98};
test('Teachable Machine owns neutral observations and remains available without the worker',()=>{
 assert.equal(classify(screen,face()),'present');
 assert.equal(classify(away,face()),'offscreen');
 assert.equal(classify(screen,undefined),'present');
 assert.equal(classify(screen,null),'unknown');
 assert.equal(classify({},face()),'unknown');
});
test('both head turns veto a confident but incorrect on-screen classification',()=>{
 for(const yaw of [-33,33])assert.equal(classify(screen,face(yaw)),'offscreen');
});
test('calibration models a displaced camera and rejects unstable or incomplete poses',()=>{
 const poses=[face(12),face(3),face(22),face(12,-17)];
 assert.equal(calibrate([...poses,face(15)]),null);
 assert.equal(stableSample([face(),face(),face(23)]),null);
 const p=calibrate([...poses,face(-22)]);
 assert.equal(classify(screen,face(24),p),'present');
 assert.equal(classify(screen,face(-20),p),'offscreen');
});
test('brief blinks and a single wide mouth opening do not trigger a reset',()=>{
 const m=new Fatigue();
 for(let i=0;i<80;i++)assert.equal(m.observe(face(0,0,i%5===0?.95:0,i<13?.9:0),1000+i*200),false);
});
test('three distinct extended closures, or a closure plus sustained jaw opening, trigger help',()=>{
 for(const mix of [true,false]){
  const m=new Fatigue();let t=1000,hit=false;
  for(let i=0;i<(mix?2:3);i++){
   m.observe(face(),t+=200);
   for(let j=0;j<10;j++)hit=m.observe(mix&&i===1?face(0,0,0,.9):face(0,0,.9),t+=200);
  }
  assert.equal(hit,true);
 }
});
test('prediction excludes trials, other subjects, expired history and camera gaps',()=>{
 const r={date:Date.now(),subject:'Math',segments:[{state:'present',ms:600000},{state:'offscreen',ms:300000}]};
 assert.equal(forecast([r,r,{...r,test:true},{...r,subject:'IT'},{...r,date:0},{...r,segments:[r.segments[0],{state:'unknown',ms:300000}]}],'Math'),null);
 assert.deepEqual(forecast([r,r,r],'Math'),{minute:10,count:3,affected:3});
});
import {AttentionFilter} from '../web/attention.js';
test('transitions do not insert unknown segments and long signal gaps still expire',()=>{
 const f=new AttentionFilter();
 assert.deepEqual(['present','offscreen','unknown','offscreen','offscreen','present','present'].map((raw,i)=>f.read(raw,i*200)),
 ['present','present','present','present','offscreen','offscreen','present']);
 assert.equal(f.read('unknown',3000),'unknown');
});
test('closed eyes override a high screen score, long closure asks for help',()=>{
 const m=new Fatigue(),filter=new AttentionFilter();
 let hit=false;
 for(let t=1000;t<=4600;t+=200){
  const f={...face(),ear:.08};
  hit=m.observe(f,t);
  const state=filter.read(classify(screen,f),t,m.closed>=550);
  if(t>2000)assert.equal(state,'offscreen');
 }
 assert.ok(hit);
});
test('eye closure is not required for two yawns, head roll alone does not trigger a break',()=>{
 const m=new Fatigue();let t=1000,hit=false;
 for(let i=0;i<2;i++){
  m.observe(face(),t+=200);
  for(let j=0;j<10;j++)hit=m.observe({...face(),mouth:.57},t+=200);
  assert.equal(hit,i===1);
 }
 const n=new Fatigue();
 for(let i=0;i<40;i++)assert.equal(n.observe({...face(),roll:26},t+=150),false);
 assert.equal(n.label,'Head tilted');
});
