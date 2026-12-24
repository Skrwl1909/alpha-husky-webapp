/* Fixed architectural lights. This layer does not consume gameplay state. */
const materials = [
 ['#f2c282','#ffe5b4'], // gates, guardhouses, logistics.
 ['#74d9f0','#c4f2ff'], // relay and approach hardware.
 ['#a699f2','#d6ccff'], // archive and observation glass.
 ['#bb7763','#f3a68a'], // subdued mineral face, not a Blood Moon indicator.
 ['#7ad6e7','#d6f8fd'], // a local equipment beacon, not faction activity.
];
const unit=1/100000;
// Authored segments remain anchored to geometry. Native architecture mode
// omits closed path projections, so neither a roof light nor a terrain
// decoration can resemble an interaction ring. Baked atlas art is untouched.
// Compute once per loaded angle, not on every render.
export function openArchitecturalLightPaths(rows){
 return rows.map(pose=>pose.map(layer=>{
  const result=[];let start=0;
  for(let i=0;i<layer.length;i+=4){
   const next=i+4;
   if(next<layer.length&&layer[i+2]===layer[next]&&layer[i+3]===layer[next+1])continue;
   const closes=layer[start]===layer[i+2]&&layer[start+1]===layer[i+3];
   if(!closes)result.push(...layer.slice(start,next));
   start=next;
  }
  return result;
 }));
}

export function paintLandmarkLights(ctx, layers, view, {light, zoom, time, motion, interactive, architectureOnly=false}){
 if(!layers||zoom<.77)return 0;
 const strength=Math.min(1,(zoom-.77)/.19)*(architectureOnly ? .86+.14*light : .34+.66*light);
 const {x,y,width,height,viewportWidth,viewportHeight}=view;
 let strokes=0;
 ctx.save();
 ctx.lineCap='round';
 for(let style=0;style<materials.length;style++){
  const layer=layers[style];
  if(!layer?.length)continue;
  ctx.beginPath();
  let count=0;
  for(let i=0;i<layer.length;i+=4){
   const ax=x+layer[i]*unit*width,ay=y+layer[i+1]*unit*height;
   const bx=x+layer[i+2]*unit*width,by=y+layer[i+3]*unit*height;
   if(Math.max(ax,bx)<-5||Math.min(ax,bx)>viewportWidth+5||Math.max(ay,by)<-5||Math.min(ay,by)>viewportHeight+5)continue;
   ctx.moveTo(ax,ay);ctx.lineTo(bx,by);
   count++;
  }
  if(!count)continue;
  const pulse=style===4&&motion&&!interactive?.88+.12*Math.sin(time*1.25):.9;
  if(!architectureOnly&&light>.15&&!interactive&&motion){
   ctx.strokeStyle=materials[style][0];ctx.lineWidth=Math.min(5,2.5*zoom);
   ctx.globalAlpha=strength*pulse*.28;ctx.stroke();strokes++;
  }
  ctx.strokeStyle=materials[style][light>.5?1:0];
  ctx.lineWidth=Math.min(architectureOnly?1.6:1.8,(architectureOnly ? 1.28-.33*light : .95)*zoom);ctx.globalAlpha=strength*pulse*(style===3?.64:.91);
  ctx.stroke();strokes++;
 }
 ctx.restore();
 return strokes;
}
