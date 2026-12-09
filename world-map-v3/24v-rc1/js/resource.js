/** Conservative resource policy. All requests are same-origin, presentation only. */
export async function timedFetch(url,ms=10000){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),ms);
 try{
  const response=await fetch(url,{signal:controller.signal});
  if(!response.ok)throw Error('Citadel asset unavailable: '+response.status);
  // Keep timeout active through stream download (not just response headers).
  const buffer=await response.arrayBuffer();
  return new Response(buffer,{status:response.status,headers:response.headers});
 }finally{clearTimeout(timer)}
}
export function loadImage(src,ms=10000){
 return new Promise((resolve,reject)=>{
  const image=new Image();let done=false;
  const finish=(err)=>{if(done)return;done=true;clearTimeout(timer);image.onload=image.onerror=null;if(err){image.removeAttribute('src');reject(err)}else resolve(image)};
  const timer=setTimeout(()=>finish(Error('Citadel image timed out')),ms);
  image.onload=()=>finish();image.onerror=()=>finish(Error('Citadel image unavailable'));image.src=src;
 });
}
/** Mobile/touch defaults to the same authored geometry baked into light-weight view pairs.
 * Explicit WebGL opt-in is for measured devices only; still keeps normal fallback. */
export function preferAtlas(mode='auto',env=globalThis){
 if(mode==='atlas')return true;
 if(mode==='webgl')return false;
 const n=env.navigator||{};
 return Boolean(n.connection?.saveData||(n.deviceMemory&&n.deviceMemory<4)||env.matchMedia?.('(pointer: coarse)')?.matches||n.maxTouchPoints>0);
}
