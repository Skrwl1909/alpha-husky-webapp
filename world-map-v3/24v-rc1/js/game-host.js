import {createGameSession} from './game-session.js';
// Same-origin, inside the real MapV2 mount; native game owns all authority and navigation.
export function mountGameWorld({host=window,container,readFoundation,readPets,openNode,openSurface,onFallback,readAccount,restore,closeMap}){
 const url=new URL('../index.html',import.meta.url);if(url.origin!==host.location.origin)throw Error('Same-origin renderer required');
 url.searchParams.set('embedded','1');
 if(restore?.region)url.searchParams.set('region',restore.region);
 const session=createGameSession({host,readFoundation,readPets,openNode,openSurface,onFallback,readAccount});
 const frame=host.document.createElement('iframe');frame.title='Alpha Husky — Living World';frame.style.cssText='position:absolute;inset:0;z-index:1;display:block;width:100%;height:100%;border:0;background:#09121b';
 let renderer=null,closed=false,timer=null;
 frame.frontierHost=Object.freeze({subscribe:session.subscribe,enter:session.enter,fallback:session.fallback,back(){if(!closed&&renderer?.back?.()!==true)closeMap?.()},ready(api){if(closed)return;renderer=api;clearTimeout(timer);for(const child of container.children)if(child!==frame)child.hidden=true;frame.hidden=false;frame.style.display='block';api.restore?.(restore)}});
 frame.hidden=true;frame.style.display='none';frame.addEventListener('error',session.fallback,{once:true});frame.src=url.href;container.append(frame);timer=setTimeout(session.fallback,12000);
 return {refresh:session.refresh,back(){return renderer?.back?.()===true},snapshot(){return renderer?.snapshot?.()||null},dispose(){if(closed)return;closed=true;clearTimeout(timer);session.dispose();delete frame.frontierHost;frame.remove();for(const child of container.children)child.hidden=false;renderer=null}};
}
