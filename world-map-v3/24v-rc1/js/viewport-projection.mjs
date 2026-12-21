// Anchored overscan: request more physical world in the art, not more camera zoom.
// Identical rect for the terrain, landmarks, beacons, interaction hulls and borders.
export function atlasViewport({width,height,zoom,panRight=0,panUp=0,ortho,frame,center=frame.center}) {
  const scale=width*zoom;
  const ratio=frame.size[1]/frame.size[0];
  if (!frame.center || !(frame.relativeWidth>0)) {
    return {width:scale,height:scale*ratio,x:(width-scale)/2-panRight*scale/ortho,
      y:(height-scale*ratio)/2+panUp*scale/ortho};
  }
  const filmWidth=scale*frame.relativeWidth,filmHeight=filmWidth*ratio;
  const x=width/2-filmWidth*center[0]-panRight*scale/frame.projectionWidth;
  const y=height/2-filmHeight*center[1]+panUp*scale/frame.projectionWidth;
  // At the authored outer bounds the viewport stops translating, not zooming.
  const safe=frame.safeBounds||[0,0,1,1];
  const keep=(v,span,clip,from,to)=>{
    const lo=clip-to*span,hi=-from*span;
    return lo<=hi?Math.max(lo,Math.min(hi,v)):(lo+hi)/2;
  };
  return {width:filmWidth,height:filmHeight,
    x:keep(x,filmWidth,width,safe[0],safe[2]),y:keep(y,filmHeight,height,safe[1],safe[3])};
}
