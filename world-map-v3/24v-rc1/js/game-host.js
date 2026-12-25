import {createGameSession} from './game-session.js?v=hybrid-front-v1-runtime1';
// Same-origin, inside the real MapV2 mount; native game owns all authority and navigation.
export function mountGameWorld({host=window,container,readFoundation,readPets,readShatteredFront,openNode,openSurface,openWarTable,openFieldBrief,onFallback,readAccount,restore,closeMap}){
 const url=new URL('../index.html',import.meta.url);if(url.origin!==host.location.origin)throw Error('Same-origin renderer required');
 url.searchParams.set('embedded','1');
 if(new URLSearchParams(host.location.search).get('citadel')==='baseline')url.searchParams.set('citadel','baseline');
 url.searchParams.set('release','render-continuity-v2-hybrid-sector-sheet-v1-native-targeted-v3-active1-architecture2-utc1-light2-presence1-closure1-strategy1');
 // Only the documented visual QA switch crosses the same-origin host boundary.
 // Never forward arbitrary query keys or enable embedded front preview.
 const nativeHit=new URLSearchParams(host.location.search).get('nativeHit')?.trim().toLowerCase();
 if(nativeHit&&/^(?:0|1|off|false|none|all|true|on|(?:blackglass_reach|shattered_front|locked_horizons|iron_march|citadel)(?:,(?:blackglass_reach|shattered_front|locked_horizons|iron_march|citadel))*)$/.test(nativeHit))
  url.searchParams.set('nativeHit',nativeHit);
 if(new URLSearchParams(host.location.search).get('frontier')==='baseline')url.searchParams.set('frontier','baseline');
 if(new URLSearchParams(host.location.search).get('continuity')==='baseline')url.searchParams.set('continuity','baseline');
 if(restore?.region)url.searchParams.set('region',restore.region);
 const session=createGameSession({host,readFoundation,readPets,readShatteredFront,openNode,openSurface,openFieldBrief,onFallback,readAccount});
 const frame=host.document.createElement('iframe');frame.title='Alpha Husky — Living World';frame.style.cssText='position:absolute;inset:0;z-index:1;display:block;width:100%;height:100%;border:0;background:#09121b';
 // Parent already reserves the game navigation and regular insets. Supply only
 // the extra Telegram chrome not represented by the actual frame position.
 function updateSafeArea(){
  if(frame.hidden||!frame.contentDocument?.documentElement)return;
  const styles=host.getComputedStyle(host.document.documentElement),r=frame.getBoundingClientRect();
  const read=side=>Math.max(0,parseFloat(styles.getPropertyValue('--ah-safe-'+side))||0);
  const doc=frame.contentDocument.documentElement.style;
  const top=Math.max(0,Math.max(read('top'),parseFloat(styles.getPropertyValue('--ah-chrome-top'))||0)-r.top);
  const left=Math.max(0,read('left')-r.left),right=Math.max(0,r.right-(host.innerWidth-read('right')));
  const bottom=Math.max(0,r.bottom-(host.innerHeight-read('bottom')));
  for(const [side,value] of Object.entries({top,left,right,bottom}))doc.setProperty('--map-safe-'+side,Math.ceil(value)+'px');
 }
 const observer=new host.ResizeObserver(updateSafeArea);
 observer.observe(container);
 host.addEventListener('ah:telegram-viewport-change',updateSafeArea);
 let renderer=null,closed=false,timer=null,reviewPending=false,suspended=false;
 frame.frontierHost=Object.freeze({subscribe:session.subscribe,refreshFrontier:session.refresh,enter:session.enter,reviewFieldOp:session.reviewFieldOp,async reviewWarTable(){
  if(closed||reviewPending||typeof openWarTable!=='function')return false;
  reviewPending=true;
  try{return await openWarTable()===true}catch{return false}finally{reviewPending=false}
 },fallback:session.fallback,back(){if(!closed&&renderer?.back?.()!==true)closeMap?.()},ready(api){if(closed)return;renderer=api;clearTimeout(timer);for(const child of container.children)if(child!==frame)child.hidden=true;frame.hidden=false;frame.style.display='block';container.dataset.mapV3Immersive='true';updateSafeArea();api.restore?.(restore)}});
 frame.hidden=true;frame.style.display='none';frame.addEventListener('error',session.fallback,{once:true});frame.src=url.href;container.append(frame);timer=setTimeout(session.fallback,12000);
 return {refresh:session.refresh,setSuspended(value){
  if(closed || suspended===!!value)return;
  suspended=!!value;
  frame.hidden=suspended;frame.style.display=suspended?'none':'block';
  renderer?.setSuspended?.(suspended);
  session.setSuspended(suspended);
  if(!suspended){updateSafeArea();frame.focus();}
 },back(){return renderer?.back?.()===true},snapshot(){return renderer?.snapshot?.()||null},dispose(){if(closed)return;closed=true;clearTimeout(timer);observer.disconnect();host.removeEventListener('ah:telegram-viewport-change',updateSafeArea);session.dispose();delete container.dataset.mapV3Immersive;delete frame.frontierHost;frame.remove();for(const child of container.children)child.hidden=false;renderer=null}};
}
