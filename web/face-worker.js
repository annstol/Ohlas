let sampler,previousCheck=0,quality;
function checkFrame(points,bitmap){
 const now=performance.now();
 if(quality&&now-previousCheck<400)return quality;
 previousCheck=now;
 const x=points.map(p=>p.x),y=points.map(p=>p.y);
 const left=Math.min(...x),top=Math.min(...y),right=Math.max(...x),bottom=Math.max(...y);
 const w=right-left,h=bottom-top;
 const crop=Math.max(0,(1-bitmap.height/bitmap.width)/2);
 const framing=left<crop||right>1-crop||top<0||bottom>1?'Center your face':h<.19?'Move closer':'In frame';
 let lighting='Unavailable';
 if(typeof OffscreenCanvas!=='undefined'&&w>0&&h>0){
  sampler??=new OffscreenCanvas(32,24).getContext('2d',{willReadFrequently:true});
  sampler.drawImage(bitmap,(left+.18*w)*bitmap.width,(top+.22*h)*bitmap.height,.64*w*bitmap.width,.55*h*bitmap.height,0,0,32,24);
  const pixels=sampler.getImageData(0,0,32,24).data;
  const halves=[0,0];
  for(let i=0;i<pixels.length;i+=4)halves[(i/4%32)<16?0:1]+=(pixels[i]*.213+pixels[i+1]*.715+pixels[i+2]*.072)/384;
  const avg=(halves[0]+halves[1])/2;
  lighting=avg<46?'Add light':avg>222?'Reduce glare':Math.abs(halves[0]-halves[1])>Math.max(33,.37*avg)?'Face the light':'Balanced';
 }
 return quality={framing,lighting};
}
// One outstanding bitmap at a time. Only derived measurements leave this worker.
let detector,gestures;
async function load(){
 const {FilesetResolver,FaceLandmarker,GestureRecognizer}=await import('./vision/vision_bundle.mjs');
 detector=await FaceLandmarker.createFromOptions(await FilesetResolver.forVisionTasks('/vision/wasm'),{
   baseOptions:{modelAssetPath:'/vision/face.task',delegate:'CPU'},runningMode:'VIDEO',
   outputFaceBlendshapes:true,outputFacialTransformationMatrixes:true,numFaces:1
 });
 try{gestures=await GestureRecognizer.createFromOptions(await FilesetResolver.forVisionTasks('/vision/wasm'),{
   baseOptions:{modelAssetPath:'/vision/hand.task'},runningMode:'VIDEO',numHands:1
 })}catch{}
 postMessage(gestures?'ready':'faceOnly');
}
onmessage=({data})=>{
 try{
  const category=gestures?.recognizeForVideo(data,performance.now()).gestures?.[0]?.[0];
  const gesture=category?.score>.67?({Thumb_Up:'up',Thumb_Down:'down'})[category.categoryName]:null;
  const result=detector.detectForVideo(data,performance.now());
  const m=result.facialTransformationMatrixes[0]?.data;
  if(!m)return postMessage({gesture,noFace:true});
  const scores=Object.fromEntries(result.faceBlendshapes[0].categories.map(c=>[c.categoryName,c.score]));
  const deg=180/Math.PI;
  const points=result.faceLandmarks[0];
  const distance=(i,j)=>Math.hypot((points[i].x-points[j].x)*data.width,(points[i].y-points[j].y)*data.height);
  // Ratios of vertical to horizontal distances remain stable when the head rolls.
  const ear=Math.max((distance(160,144)+distance(158,153))/(2*distance(33,133)),
   (distance(385,380)+distance(387,373))/(2*distance(362,263)));
  const mouth=distance(13,14)/distance(61,291);
  let check;
  try{check=checkFrame(points,data)}catch{check=null}
  postMessage({gesture,frown:Math.min(scores.mouthFrownLeft,scores.mouthFrownRight),
   knit:(scores.browDownLeft+scores.browDownRight)/2,smile:(scores.mouthSmileLeft+scores.mouthSmileRight)/2,brow:scores.browInnerUp,down:Math.min(scores.eyeLookDownLeft,scores.eyeLookDownRight),check,ear,mouth,roll:Math.atan2(m[1],m[0])*deg,yaw:Math.atan2(m[8],m[10])*deg,pitch:Math.atan2(m[9],Math.hypot(m[8],m[10]))*deg,
   blink:Math.min(scores.eyeBlinkLeft,scores.eyeBlinkRight),jaw:scores.jawOpen});
 }catch{postMessage('error')}finally{data.close()}
};
load().catch(()=>postMessage('error'));
