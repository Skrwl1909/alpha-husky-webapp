/* Relay Frontier presentation. Original procedural art and synthesized SFX.
 * No game state writes, asset fetches, dependencies, or extra render surfaces.
 */
(function(w){
  "use strict";
  const profiles={
    strike:{hot:0xe8ffff, bright:0x84e6ff, dark:0x277eae, t:155, shards:5},
    rend:{hot:0xfff1d6,bright:0xfe826c,dark:0x98213b,t:275,shards:9},
    howl:{hot:0xe8fbff,bright:0x9fd1ff,dark:0x6850c2,t:395,shards:7},
    bleed:{hot:0xff9ab0,bright:0xfb688e,dark:0xae3359,t:160,shards:3},
    hurt:{hot:0xffc29e,bright:0xf57277,dark:0xa3484a,t:150,shards:3}
  };
  const mix=(a,b,t)=>a+(b-a)*t;
  const ease=t=>1-Math.pow(1-t,3);
  function create(s){
    const light=s.add.graphics().setDepth(25);
    const effects=[];
    let dead=false, audio=null, volume=.22, master=null, lastVoice=0;
    let soundOn=true;
    const small=()=>s.rfLite || w.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ||
      w.document.documentElement.classList.contains("ah-perf-lite");
    function unlock(){
      if(dead||!soundOn)return;
      if(!audio){
        const Context=w.AudioContext||w.webkitAudioContext;if(!Context)return;
        try{
          audio=new Context();master=audio.createGain();master.gain.value=volume;
          master.connect(audio.destination);
        }catch(_){audio=null;return;}
      }
      if(audio.state==="suspended")audio.resume().catch(()=>{});
    }
    function voice(source, impact=false){
      if(!soundOn||!audio||audio.state!=="running")return;
      const now=audio.currentTime;
      if(now-lastVoice<.035 && !impact)return;
      if(impact&&now-lastVoice<.055)return;
      lastVoice=now;
      function tone(type,f0,f1,dur,gain,delay=0, rise=.008){
        const o=audio.createOscillator(), g=audio.createGain(), t=now+delay;
        o.type=type;o.frequency.setValueAtTime(f0,t);
        o.frequency.exponentialRampToValueAtTime(f1,t+dur);
        g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(gain,t+rise);
        g.gain.exponentialRampToValueAtTime(.0001,t+dur);
        o.connect(g);g.connect(master);o.onended=()=>{o.disconnect();g.disconnect();};
        o.start(t);o.stop(t+dur+.01);
      }
      if(source==="howl"){
        tone("triangle",116,53,.49,.27,0,.045);tone("sine",298,142,.47,.15,.018,.067);
        tone("triangle",455,233,.31,.066,.06,.075);
      }else if(source==="rend"){
        tone("sawtooth",342,58,.14,.078);tone("sine",126,43,.22,.35,.026,.01);
      }else{
        tone("triangle",source==="hurt"?180:655,source==="hurt"?54:230,.09,.16);
      }
    }
    function add(kind,source,x,y,dir,range=0,finish=false){
      const p=profiles[source];
      if(dead||!p||!Number.isFinite(x+y+dir+range))return;
      if(effects.length>= (small()?9:24))effects.shift();
      effects.push({kind,source,x,y,dir,range,p,finish,clock:0});
    }
    function diamond(x,y,angle,length,width,color,alpha){
      const c=Math.cos(angle), b=Math.sin(angle);
      light.fillStyle(color,alpha).fillPoints([
        {x:x+c*length,y:y+b*length},
        {x:x-b*width,y:y+c*width},
        {x:x-c*length*.7,y:y-b*length*.7},
        {x:x+b*width,y:y-c*width}],true);
    }
    function slash(f,t,alpha,rend){
      const n=small()?9:16, reach=f.range*(rend?.98:.86);
      const base=f.dir-(rend?1.14:.95);
      const start=Math.min(.82,t*.8), end=Math.min(1,.25+t*1.6);
      const strips=rend&&!small()?3:2;
      for(let layer=0;layer<strips;layer++){
        const outer=[], inner=[];
        for(let i=0;i<=n;i++){
          const u=mix(start,end,i/n), a=base+u*(rend?2.18:1.8)-layer*.08;
          const taper=Math.sin(Math.PI*i/n);
          const radius=reach*(.54+.46*u)+8*Math.sin(u*Math.PI)-layer*6;
          const thick=taper*(rend?17:10)*(layer===1?.41:1);
          const rx=Math.cos(a), ry=Math.sin(a)*.76;
          outer.push({x:f.x+rx*(radius+thick*.5),y:f.y+ry*(radius+thick*.5)});
          inner.push({x:f.x+rx*(radius-thick),y:f.y+ry*(radius-thick)});
        }
        light.fillStyle(layer===0?f.p.dark:(layer===1?f.p.hot:f.p.bright),alpha*(layer===0?.72:.95))
          .fillPoints(outer.concat(inner.reverse()),true);
      }
    }
    function wave(f,t,alpha){
      const r=f.range*ease(t), low=small(), count=low?14:28;
      for(let i=0;i<count;i++){
        const a=i*Math.PI*2/count, v=a+.13;
        const j=Math.sin(i*2.4)*8*alpha;
        const x=f.x+Math.cos(a)*(r+j), y=f.y+Math.sin(a)*(r+j);
        const X=f.x+Math.cos(v)*r,Y=f.y+Math.sin(v)*r;
        light.lineStyle(low?3:6,f.p.dark,alpha*.62).lineBetween(x,y,X,Y);
        light.lineStyle(2,f.p.hot,alpha*.85).lineBetween(x,y,X,Y);
        if(!low&&i%2===0)diamond(x,y,a,r*.085+4,2.7,f.p.bright,alpha*.73);
      }
      if(!low&&t<.55){
        const r0=r*.46;
        light.lineStyle(3,f.p.bright,(1-t/.55)*.55).strokeCircle(f.x,f.y,r0);
        for(let i=0;i<8;i++){
          const a=i*Math.PI/4+t*.28;
          diamond(f.x+Math.cos(a)*r0,f.y+Math.sin(a)*r0,a,9,4,f.p.hot,alpha);
        }
      }
    }
    function contact(f,t,alpha){
      const full=!small(), n=full?f.p.shards+(f.finish?4:0):3;
      const scale=f.finish?1.45:1;
      if(t<.38){
        const core=(1-t/.38)*alpha, a=f.dir;
        diamond(f.x,f.y,a,20*core*scale,9*core,f.p.hot,core);
        if(full)diamond(f.x,f.y,a+Math.PI/2,13*core*scale,3*core,f.p.bright,core);
      }
      for(let i=0;i<n;i++){
        // Fixed angles: presentation cannot alter simulation RNG.
        const q=Math.sin(i*62.9+f.x), a=f.dir+q*(f.finish?Math.PI:1.24);
        const r=scale*(14+((i*31)%35))*ease(t);
        diamond(f.x+Math.cos(a)*r,f.y+Math.sin(a)*r+3*t*t,a,3+7*alpha,1+1.5*alpha,
          i%2?f.p.bright:f.p.hot,alpha*.92);
      }
      if(f.finish&&full){
        light.lineStyle(3,f.p.bright,alpha*.75).strokeEllipse(f.x,f.y+10,66*ease(t),35*ease(t));
      }
    }
    function tick(_,dt){
      if(dead||!effects.length)return;
      light.clear();
      if(w.document.hidden){effects.length=0;return;}
      for(let i=effects.length-1;i>=0;i--){
        const f=effects[i];
        const t=(f.clock+=Math.min(dt||0,45))/(f.p.t+(f.finish?160:0));
        if(t>=1){effects.splice(i,1);continue;}
        const alpha=Math.min(1,(1-t)*1.48);
        if(f.kind==="cast"){
          if(f.source==="howl")wave(f,t,alpha);
          else slash(f,t,alpha,f.source==="rend");
        }else contact(f,t,alpha);
      }
    }
    function clear(){effects.length=0;if(!dead)light.clear();}
    function dispose(){
      if(dead)return;clear();dead=true;
      s.events.off("update",tick);
      s.events.off("shutdown",dispose);s.events.off("destroy",dispose);
      w.document.removeEventListener("visibilitychange",onVisibility);
      light.destroy();audio?.close().catch(()=>{});audio=null;
    }
    function onVisibility(){
      if(w.document.hidden){clear();if(audio?.state==="running")audio.suspend().catch(()=>{});}
    }
    s.events.on("update",tick);
    s.events.once("shutdown",dispose);s.events.once("destroy",dispose);
    w.document.addEventListener("visibilitychange",onVisibility);
    return Object.freeze({
      cast(source,player,direction,range){unlock();add("cast",source,player.x,player.y,direction,range);voice(source);},
      hit(source,enemy,player,defeated){
        const a=Math.atan2(enemy.y-player.y,enemy.x-player.x);
        add("hit",source,enemy.x,enemy.y-11,a,0,defeated);
        if(defeated)voice("rend",true);
      },
      hurt(player){add("hit","hurt",player.x,player.y-8,-Math.PI/2);voice("hurt",true);},
      setVolume(value){
        volume=Number.isFinite(value)?Math.max(0,Math.min(.6,value)):0;
        soundOn=volume>0;if(master)master.gain.value=volume;
        if(soundOn)unlock();
      },
      clear,dispose
    });
  }
  w.AlphaRelayFrontierFX=Object.freeze({create});
})(window);
