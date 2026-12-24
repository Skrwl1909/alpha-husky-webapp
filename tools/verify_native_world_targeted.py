"""Local exact FE511 integration runtime; no production calls or account mutations."""
from pathlib import Path
import json, threading, http.server, time, argparse
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
A=argparse.ArgumentParser();A.add_argument('--out',required=True);A.add_argument('--quick',action='store_true');A.add_argument('--alternate',action='store_true');A.add_argument('--pan-places',action='store_true');A.add_argument('--width',type=int);A.add_argument('--region',choices=['blackglass_reach','shattered_front','iron_march','citadel']);args=A.parse_args()
OUT=Path(args.out);OUT.mkdir(parents=True,exist_ok=True)
regions=['blackglass_reach','locked_horizons','iron_march','citadel']
names=['blackglass_reach','shattered_front','iron_march','citadel']
def fixture(elapsed=False):
    sectors=[]
    for i,key in enumerate(['signal_recovery','defense_line','recon_outpost','supply_approach']):
        sectors.append({'sector':key,'state':'contested' if i<3 else 'active','owner':'echo_wardens' if i==2 else None,'influence':([{'rogue_byte':1,'inner_howl':1},{'rogue_byte':1,'inner_howl':2,'pack_burners':1},{'rogue_byte':1,'inner_howl':2,'pack_burners':1,'echo_wardens':1},{'rogue_byte':1}][i]), 'fieldRotationAvailable':True,'missionId':['field-relay-recovery','field-relay-hold','field-relay-intercept','field-rearguard'][i],'personalObjectiveComplete':False})
    return {'schema':'shattered-front.v1','available':True,'nextResolutionAt':int(time.time()+(-60 if elapsed else 10000)),'sectors':sectors}
class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self,*a,**k):super().__init__(*a,directory=str(ROOT),**k)
    def log_message(self,*a):pass
    def do_GET(self):
        if self.path.startswith('/native-test-host?'):
            js="""<meta name=viewport content="width=device-width,initial-scale=1"><body style="margin:0"><div id="root" style="position:relative;width:100vw;height:100vh;"></div><script type=module>import {mountGameWorld} from '/world-map-v3/24v-rc1/js/game-host.js';window.calls=[];const region=new URLSearchParams(location.search).get('region');window.hostMap=mountGameWorld({container:document.querySelector('#root'),readFoundation:async()=>null,readPets:async()=>null,readShatteredFront:async()=>(""" + json.dumps(fixture('elapsed=1' in self.path)) + """),openNode:async id=>{calls.push(['node',id]);return true},openSurface:async id=>{calls.push(['surface',id]);return true},openFieldBrief:async id=>{calls.push(['brief',id]);return true},onFallback:()=>calls.push(['fallback']),readAccount:()=> 'fixture',restore:{region},closeMap:()=>calls.push(['close'])});</script>"""
            body=js.encode();self.send_response(200);self.send_header('Content-Type','text/html');self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body);return
        return super().do_GET()
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=s.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{s.server_port}'
oracle="""() => {
const n=__livingQA.nativeInteraction,t=n.getTargets();
function inside([x,y],p){if(!p||p.length<3)return false;let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){let [xi,yi]=p[i],[xj,yj]=p[j];if((yi>y)!=(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi+1e-12)+xi)c=!c;}return c;}
const distance=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
function expected(p){const candidates=t.filter(x=>!inside(p,x.occZone));const exact=candidates.filter(x=>x.kind!=='waypoint'&&inside(p,x.poly)).sort((x,y)=>x.depth-y.depth||distance(p,x.centroid)-distance(p,y.centroid));if(exact.length)return exact[0].id;const floor=candidates.filter(x=>x.kind==='waypoint'?distance(p,x.centroid)<=Math.max(22,x.radiusPx):distance(p,x.centroid)<=22||Math.hypot(Math.max(x.bbox[0]-p[0],p[0]-x.bbox[2],0),Math.max(x.bbox[1]-p[1],p[1]-x.bbox[3],0))<=14).sort((x,y)=>Number(x.occluded)-Number(y.occluded)||x.depth-y.depth||distance(p,x.centroid)-distance(p,y.centroid));return floor[0]?.id||null;}
return t.map(x=>({id:x.id,pt:x.centroid,kind:x.kind,expected:expected(x.centroid),got:n.hitTest(...x.centroid)?.id||null,overlap:expected(x.centroid)!==x.id}));
}"""
def ready(f,native=True):
    f.wait_for_function('()=>window.__livingQA?.ready && window.__livingQA.frames>=2',timeout=40000)
    if native:f.wait_for_function('()=>__livingQA.nativeInteraction?.enabled',timeout=15000)
def pose(f,a,z,l):
    f.evaluate('([a,z,l])=>{__livingQA.setLight(l);__livingQA.setAngle(a);__livingQA.setZoom(z)}',[a,z,l])
    f.wait_for_timeout(180)
def reset(f):f.evaluate('()=>__livingQA.resetView()');f.wait_for_timeout(80)
def label_box(f):return f.locator('#pins .pin:visible').first.bounding_box()
def touchdrag(cdp,x,y):
    cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y,'id':1}]})
    for i in range(1,9):cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x+8*i,'y':y+2,'id':1}]})
    cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
data=[];errors=[]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/tmp/chromium',headless=True,args=['--no-sandbox','--enable-precise-memory-info'])
    for width in ([args.width] if args.width else ([412] if args.quick else [412,320,390,430,1280])):
        ctx=b.new_context(viewport={'width':width,'height':915 if width<500 else 900},has_touch=width<500,is_mobile=width<500,device_scale_factor=2 if width<500 else 1)
        # Local-only runner. Prevent any remote network, including gameplay/API.
        ctx.route('**/*',lambda route:route.continue_() if route.request.url.startswith(url+'/') else route.abort())
        page=ctx.new_page();page.on('pageerror',lambda err:errors.append(str(err)))
        cdp=ctx.new_cdp_session(page)
        for region,key in zip(regions,names):
            if args.region and args.region!=key:continue
            embedded=width!=412
            base=f'{url}/native-test-host?region={region}' if embedded else f'{url}/world-map-v3/24v-rc1/index.html?region={region}'+('&front=1' if key=='shattered_front' else '')
            page.goto(base+'&nativeHit=0',wait_until='domcontentloaded')
            f=page.frame_locator('iframe') if embedded else page
            actual=page.frames[-1] if embedded and len(page.frames)>1 else page
            if embedded:
                page.locator('iframe').wait_for(state='attached');actual=page.frames[-1]
            ready(actual,False)
            assert actual.evaluate('()=>__livingQA.nativeInteraction.enabled') is False
            assert actual.locator('#pins .pin').count()>0,key
            page.goto(base+'&nativeHit='+key,wait_until='domcontentloaded')
            if embedded:page.locator('iframe').wait_for(state='attached');actual=page.frames[-1]
            else:actual=page
            ready(actual)
            if embedded:
                assert page.locator('iframe').get_attribute('src').find('nativeHit='+key)>=0
                assert actual.evaluate('()=>__livingQA.setPreviewFront({})') is False
            row={'width':width,'region':key,'embedded':embedded,'poseProbes':0,'exactSelf':0,'overlapOrOccluded':0,'identityErrors':[],'gesture':{},'physical':'OPEN'}
            for light in ('day','night'):
                for angle in ((25,100,175,250,325) if width!=412 or args.quick else [(25+i*15)%360 for i in range(24)]):
                    for z in ([1,0.68,3.1] if angle==25 else [1]):
                        pose(actual,angle,z,light)
                        for q in actual.evaluate(oracle):
                            row['poseProbes']+=1;row['exactSelf']+=int(q['got']==q['id']);row['overlapOrOccluded']+=int(q['overlap'])
                            if q['got']!=q['expected']:row['identityErrors'].append({'angle':angle,'zoom':z,'light':light,**q})
            reset(actual);pose(actual,25,1,'day')
            box=actual.locator('#canvas-host canvas').bounding_box()
            # SF labels are intentionally part of the stage gesture path.
            lb=label_box(actual) if key=='shattered_front' else None
            x=lb['x']+lb['width']/2 if lb else box['x']+box['width']*.45;y=lb['y']+lb['height']/2 if lb else box['y']+box['height']*.5
            start=actual.evaluate('()=>__livingQA.angle')
            page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+60,y+3,steps=8);page.mouse.up();page.wait_for_timeout(300)
            row['gesture']['mouse_drag']=actual.evaluate('()=>__livingQA.focus') is None and actual.evaluate('()=>__livingQA.angle')!=start
            if args.pan_places:
                # Real shift-drag pan from visible canvas; projected position
                # changes and camera angle/zoom remain unaffected.
                reset(actual);pose(actual,25,1,'day')
                q0=actual.evaluate('()=>({a:__livingQA.angle,z:__livingQA.zoom,pt:__livingQA.nativeInteraction.getTargets()[0].centroid})')
                p0=actual.evaluate('()=>{const c=document.querySelector("#canvas-host canvas"),r=c.getBoundingClientRect();for(const f of [[.2,.7],[.75,.7],[.2,.5],[.5,.75]]){const x=r.width*f[0],y=r.height*f[1];if(document.elementFromPoint(r.left+x,r.top+y)===c)return [x,y]}return null}')
                assert p0 is not None
                x=box['x']+p0[0];y=box['y']+p0[1];page.keyboard.down('Shift')
                page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+40,y+8,steps=8);page.mouse.up();page.keyboard.up('Shift');page.wait_for_timeout(320)
                q1=actual.evaluate('()=>({a:__livingQA.angle,z:__livingQA.zoom,pt:__livingQA.nativeInteraction.getTargets()[0].centroid,f:__livingQA.focus})')
                import math
                row['gesture']['shift_pan_no_selection']=q1['f'] is None and q1['a']==q0['a'] and abs(q1['z']-q0['z'])<.02 and math.dist(q1['pt'],q0['pt'])>5
            if width<500:
                reset(actual);pose(actual,25,1,'day');lb=label_box(actual) if key=='shattered_front' else None
                x=lb['x']+lb['width']/2 if lb else box['x']+box['width']*.45;y=lb['y']+lb['height']/2 if lb else box['y']+box['height']*.5;start=actual.evaluate('()=>__livingQA.angle')
                touchdrag(cdp,x,y);page.wait_for_timeout(260)
                row['gesture']['touch_drag']=actual.evaluate('()=>__livingQA.focus') is None and actual.evaluate('()=>__livingQA.angle')!=start
                # Genuine two-finger pinch from terrain and, in SF, label.
                reset(actual);pose(actual,25,1,'day')
                lb=label_box(actual) if key=='shattered_front' else None
                x=lb['x']+lb['width']/2 if lb else box['x']+box['width']*.45
                y=lb['y']+lb['height']/2 if lb else box['y']+box['height']*.50
                other=min(box['x']+box['width']-55,x+45)
                if other-x<20:other=x-45
                z0=actual.evaluate('()=>__livingQA.zoom')
                cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y,'id':1},{'x':other,'y':y+15,'id':2}]})
                for i in range(1,7):
                    cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x-(i*3 if other>x else -i*3),'y':y,'id':1},{'x':other+(i*3 if other>x else -i*3),'y':y+15,'id':2}]})
                cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
                page.wait_for_timeout(200)
                row['gesture']['touch_pinch']=actual.evaluate('()=>__livingQA.focus') is None and abs(actual.evaluate('()=>__livingQA.zoom')-z0)>0.05
            # Each visible exact centroid: actual mouse/touch selection asserts specific expected ID.
            for typ in (['mouse','touch'] if width<500 else ['mouse']):
                reset(actual);pose(actual,25,1,'day')
                ids=actual.evaluate(oracle)
                tested=[];failed=[];obscured=[]
                for q in ids:
                    reset(actual);pose(actual,25,1,'day')
                    # Find an actually visible geometric point for this ID. A
                    # button covering its centroid is not a geometry tap.
                    pointfinder='''id=>{const n=__livingQA.nativeInteraction,t=n.getTargets().find(q=>q.id===id);if(!t)return null;const c=document.querySelector("#canvas-host canvas"),r=c.getBoundingClientRect();const candidate=[t.centroid];if(t.poly)for(const q of t.poly)candidate.push([(q[0]*.75+t.centroid[0]*.25),(q[1]*.75+t.centroid[1]*.25)]);for(let y=t.bbox[1];y<=t.bbox[3];y+=5)for(let x=t.bbox[0];x<=t.bbox[2];x+=5)candidate.push([x,y]);return candidate.map(p=>[Math.round(p[0]),Math.round(p[1])]).find(p=>p[0]>4&&p[0]<r.width-4&&p[1]>4&&p[1]<r.height-4&&[[0,0],[-2,0],[2,0],[0,-2],[0,2]].every(([dx,dy])=>document.elementFromPoint(r.left+p[0]+dx,r.top+p[1]+dy)===c&&n.hitTest(p[0]+dx,p[1]+dy)?.id===id))||null}'''
                    pt=actual.evaluate(pointfinder,q['id'])
                    if not pt and args.alternate and key=='shattered_front':
                        for a,z in [(25,1.5),(25,2.0),(25,3.1),(100,1.5),(175,2),(250,1.5),(325,2)]:
                            pose(actual,a,z,'day');pt=actual.evaluate(pointfinder,q['id'])
                            if pt:break
                    if not pt:obscured.append(q['id']);continue
                    x=box['x']+pt[0];y=box['y']+pt[1]
                    if typ=='mouse':page.mouse.click(x,y)
                    else:page.touchscreen.tap(x,y)
                    page.wait_for_timeout(140);got=actual.evaluate('()=>__livingQA.focus');tested.append(q['id'])
                    if got!=q['id']:failed.append({'id':q['id'],'got':got})
                row['gesture'][typ+'_taps']={'tested':tested,'failed':failed,'obscured':obscured}
            if args.pan_places:
                reset(actual);pose(actual,25,1,'day')
                actual.locator('#places').click()
                ids=[x['id'] for x in actual.evaluate(oracle)]
                failed=[]
                for id in ids:
                    if not actual.locator('#place-list').is_visible():actual.locator('#places').click()
                    actual.locator(f'#place-list [data-id="{id}"]').click()
                    page.wait_for_timeout(100)
                    if actual.evaluate('()=>__livingQA.focus')!=id:failed.append(id)
                    reset(actual);pose(actual,25,1,'day')
                row['gesture']['places']={'tested':ids,'failed':failed}
                if key=='shattered_front':
                    failed=[]
                    for id in ids:
                        reset(actual);pose(actual,25,1,'day')
                        actual.locator(f'#pins .pin[data-id="{id}"]').focus();page.keyboard.press('Enter');page.wait_for_timeout(120)
                        if actual.evaluate('()=>__livingQA.focus')!=id:failed.append(id)
                    row['gesture']['keyboard_labels']={'tested':ids,'failed':failed}
            if key=='shattered_front':
                # Test each explicit semantic label, independently of any
                # different underlying geometric target.
                for typ in (['mouse','touch'] if width<500 else ['mouse']):
                    tested=[];failed=[]
                    for id in ['signal_recovery','defense_line','recon_outpost','supply_approach']:
                        reset(actual);pose(actual,25,1,'day')
                        pin=actual.locator(f'#pins .pin[data-id="{id}"]');bb=pin.bounding_box()
                        if not bb:failed.append({'id':id,'got':'not visible'});continue
                        x,y=bb['x']+bb['width']/2,bb['y']+bb['height']/2
                        if typ=='mouse':page.mouse.click(x,y)
                        else:page.touchscreen.tap(x,y)
                        page.wait_for_timeout(140);got=actual.evaluate('()=>__livingQA.focus');tested.append(id)
                        if got!=id:failed.append({'id':id,'got':got})
                    row['gesture'][typ+'_labels']={'tested':tested,'failed':failed}
                reset(actual);pose(actual,25,1,'day')
                # Pointer capture must not turn a boundary crossing into a click.
                edge=actual.locator('#pins .pin[data-id="signal_recovery"]').bounding_box()
                if edge:
                    px,py=edge['x']+edge['width']-2,edge['y']+edge['height']/2
                    page.mouse.move(px,py);page.mouse.down();page.mouse.move(px+5,py);page.mouse.up();page.wait_for_timeout(120)
                    row['gesture']['cross_label_boundary_no_selection']=actual.evaluate('()=>__livingQA.focus') is None
                reset(actual);pose(actual,25,1,'day')
                # Two rapid activations of an inspect label must not dispatch operations.
                bb=label_box(actual)
                if bb:
                    lx,ly=bb['x']+bb['width']/2,bb['y']+bb['height']/2
                    page.mouse.dblclick(lx,ly,delay=25);page.wait_for_timeout(160)
                    if width<500:page.touchscreen.tap(lx,ly);page.touchscreen.tap(lx,ly);page.wait_for_timeout(160)
                    row['gesture']['double_label_no_implicit_operation']=not embedded or not page.evaluate('()=>calls.some(x=>["node","brief","surface"].includes(x[0]))')
            reset(actual);pose(actual,25,1,'night');page.screenshot(path=str(OUT/f'{key}-{width}-night.png'))
            reset(actual);pose(actual,25,1,'day');page.screenshot(path=str(OUT/f'{key}-{width}-day.png'))
            if embedded:row['hostCalls']=page.evaluate('()=>calls')
            if key=='shattered_front':
                row['pillSize']=actual.locator('#pins .pin').evaluate_all('(els)=>els.map(e=>[e.dataset.id,e.offsetWidth,e.offsetHeight])')
                row['pillReadability']=actual.locator('#pins .pin:visible').evaluate_all('''(els)=>{const rr=els.map(e=>({id:e.dataset.id,r:e.getBoundingClientRect().toJSON(),pips:e.querySelectorAll(".pin-vote-pips i").length,votes:+e.dataset.votes,clipped:e.scrollWidth>e.clientWidth+2||e.scrollHeight>e.clientHeight+2}));return {count:rr.length,rows:rr.map(({id,pips,votes,clipped})=>({id,pips,votes,clipped})),overlaps:rr.flatMap((a,i)=>rr.slice(i+1).filter(b=>Math.min(a.r.right,b.r.right)-Math.max(a.r.left,b.r.left)>1&&Math.min(a.r.bottom,b.r.bottom)-Math.max(a.r.top,b.r.top)>1).map(b=>[a.id,b.id]))}}''')
            if key=='shattered_front' and embedded:
                page.goto(base+'&nativeHit='+key+'&elapsed=1',wait_until='domcontentloaded')
                page.locator('iframe').wait_for(state='attached');actual=page.frames[-1];ready(actual);reset(actual);pose(actual,25,1,'day')
                pin=actual.locator('#pins .pin[data-id="signal_recovery"]');bb=pin.bounding_box()
                if width<500:page.touchscreen.tap(bb['x']+bb['width']/2,bb['y']+bb['height']/2)
                else:page.mouse.click(bb['x']+bb['width']/2,bb['y']+bb['height']/2)
                page.wait_for_timeout(160)
                row['gesture']['elapsed_signal_relay_disabled']=actual.evaluate('()=>__livingQA.focus==="signal_recovery" && document.querySelector("#enter-place").disabled')
                row['elapsedHostCalls']=page.evaluate('()=>calls')
            print(json.dumps(row),flush=True);data.append(row)
            (OUT/'results.json').write_text(json.dumps({'results':data,'errors':errors},indent=2))
        ctx.close()
    b.close()
s.shutdown()
faults=[r for r in data if r['identityErrors'] or any(x is False or isinstance(x,dict) and x.get('failed') for x in r['gesture'].values()) or r.get('hostCalls') or r.get('elapsedHostCalls') or r.get('pillReadability',{}).get('overlaps') or any(x['clipped'] or x['pips']!=2*x['votes'] for x in r.get('pillReadability',{}).get('rows',[]))]
assert not faults, faults
assert not errors,errors
