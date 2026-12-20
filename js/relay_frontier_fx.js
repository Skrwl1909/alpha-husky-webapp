/* Relay Frontier presentation. Original procedural art and synthesized SFX.
 * No game state writes, asset fetches, dependencies, or extra render surfaces.
 */
(function(w){
  "use strict";
  const profiles={
    strike:{hot:0xf1ffff, bright:0x9defff, dark:0x2489c8, t:185, shards:6},
    rend:{hot:0xffe9c3,bright:0xff8169,dark:0x9a2045,t:325,shards:9},
    howl:{hot:0xe8fbff,bright:0x9fd1ff,dark:0x6850c2,t:470,shards:7},
    bleed:{hot:0xff9ab0,bright:0xfb688e,dark:0xae3359,t:160,shards:3},
    hurt:{hot:0xffc29e,bright:0xf57277,dark:0xa3484a,t:150,shards:3}
  };
  const ease=t=>1-(1-t)**3;
  const ATLAS="rf_effect_";
  const SHAPES=["strike","rend","howl","shard","flare","runes"];
  // Rasterize six small masks once; during combat Phaser batches transformed quads.
  // No per-frame path building, polygon triangulation, or temporary vertices.
  function bake(textures){
    const added=[];
    for(const name of SHAPES){
      const key=ATLAS+name;
      if(textures.exists(key))continue;
      const canvas=w.document.createElement("canvas");canvas.width=canvas.height=128;
      const c=canvas.getContext("2d");if(!c)continue;
      c.translate(64,64);c.fillStyle="#fff";c.strokeStyle="#fff";
      if(name==="shard"){
        c.beginPath();c.moveTo(-57,0);c.lineTo(7,-42);c.lineTo(56,0);c.lineTo(5,24);c.closePath();c.fill();
      }else if(name==="flare"){
        const halo=c.createRadialGradient(0,0,2,0,0,62);
        halo.addColorStop(0,"rgba(255,255,255,.96)");halo.addColorStop(.25,"rgba(255,255,255,.62)");halo.addColorStop(1,"rgba(255,255,255,0)");
        c.fillStyle=halo;c.fillRect(-64,-64,128,128);
        c.fillStyle="#fff";c.beginPath();c.moveTo(0,-29);c.lineTo(5,-4);c.lineTo(49,0);c.lineTo(4,5);c.lineTo(0,28);c.lineTo(-5,4);c.lineTo(-40,0);c.lineTo(-5,-4);c.closePath();c.fill();
      }else if(name==="howl"||name==="runes"){
        for(let i=0;i<12;i++){
          const angle=i*Math.PI/6;c.save();c.rotate(angle);
          if(name==="howl"){
            c.globalAlpha=.28;c.lineWidth=9;c.beginPath();c.arc(0,0,55,-.24,.22);c.stroke();
            c.globalAlpha=.96;c.lineWidth=3;c.beginPath();c.arc(0,0,55,-.23,.21);c.stroke();
            c.beginPath();c.moveTo(48,-5);c.lineTo(61,0);c.lineTo(52,4);c.closePath();c.fill();
          }else{
            c.lineWidth=2;c.beginPath();c.moveTo(50,-5);c.lineTo(57,0);c.lineTo(50,5);c.lineTo(45,0);c.closePath();c.stroke();
          }
          c.restore();
        }
      }else{
        const cuts=name==="rend"?3:1;
        for(let i=0;i<cuts;i++){
          const scale=1-i*.19;
          c.save();c.scale(scale,scale);c.rotate(i*-.18);
          c.globalAlpha=i?.7:1;
          c.beginPath();c.moveTo(5,-52);c.bezierCurveTo(71,-49,84,34,16,53);
          c.bezierCurveTo(52,27,64,-22,5,-52);c.closePath();c.fill();
          c.globalAlpha=.28;c.lineWidth=11;c.beginPath();c.moveTo(10,-50);c.quadraticCurveTo(94,-20,36,40);c.stroke();
          c.restore();
        }
      }
      if(textures.addCanvas(key,canvas))added.push(key);
    }
    return added;
  }
  function create(s){
    const textures=bake(s.textures);
    const effects=[], fxPool=[], poses=new Map(), pool=[];
    const POOL_MAX=5;
    let gust=null, motes=[];
    const PULSE={strike:[12,150],rend:[19,250],howl:[5,315],hurt:[10,145]};
    // Overlay only: the physics sprite, position, body, speed and animation clock are never moved.
    function releasePose(actor){
      const entry=poses.get(actor);if(!entry)return;
      poses.delete(actor);
      if(actor.active)actor.setVisible(entry.wasVisible);
      entry.sprite.setVisible(false);pool.push(entry.sprite);
    }
    function pose(actor,source,dir,react=false){
      if(dead||reduced()||!PULSE[source]||!actor?.active||!actor.frame||!s.add.image)return;
      releasePose(actor);
      if(!actor.visible||poses.size>=(small()?2:POOL_MAX))return;
      const sprite=pool.pop()||s.add.image(actor.x,actor.y,actor.texture.key,actor.frame.name);
      poses.set(actor,{sprite,source,dir,react,ms:0,wasVisible:actor.visible});
      sprite.setVisible(true).setOrigin(actor.originX,actor.originY)
        .setFlip(actor.flipX,actor.flipY).setDepth(actor.depth+.25);actor.setVisible(false);
      paintPose(actor,poses.get(actor));
    }
    function paintPose(actor,f){
      const [distance,duration]=PULSE[f.source], t=f.ms/duration;
      const motion=f.react?Math.sin(Math.PI*Math.min(1,t*1.28)):
        f.source==="howl"?-.65*Math.sin(Math.PI*t):Math.pow(1-t,2)*(1-3*Math.min(t,1-t));
      const {sprite}=f;
      if(f.frame!==actor.frame){sprite.setTexture(actor.texture.key,actor.frame.name);f.frame=actor.frame;}
      sprite.setPosition(actor.x+Math.cos(f.dir)*distance*motion,actor.y+Math.sin(f.dir)*distance*motion)
        .setScale(actor.scaleX*(1-.05*motion),actor.scaleY*(1+.09*motion)).setAlpha(actor.alpha);
      if(f.react&&t<.28)sprite.setTint(profiles[f.source].hot);
      else if(actor.isTinted)sprite.setTint(actor.tintTopLeft);
      else sprite.clearTint();
    }
    let dead=false, audio=null, volume=.22, master=null, lastVoice=-1, noise=null;
    let soundOn=true;
    const motionPreference=w.matchMedia?.("(prefers-reduced-motion: reduce)");
    const reduced=()=>!!motionPreference?.matches;
    // Full is an explicit override for this expedition only. The app's
    // automatic small-screen CSS rule applies even on an S26 and must not
    // silently block the player from selecting Full in Relay Frontier.
    const small=()=>s.rfLite || reduced();
    function unlock(){
      if(dead||!soundOn)return;
      if(!audio){
        const Context=w.AudioContext||w.webkitAudioContext;if(!Context)return;
        try{
          audio=new Context();master=audio.createGain();master.gain.value=volume;
          master.connect(audio.destination);
          noise=audio.createBuffer(1,Math.ceil(audio.sampleRate*.25),audio.sampleRate);
          const data=noise.getChannelData(0);
          let seed=194;
          for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;data[i]=seed/2147483648-1;}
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
      function grit(freq,duration,level){
        if(!noise)return;
        const n=audio.createBufferSource(), filter=audio.createBiquadFilter(), gain=audio.createGain();
        n.buffer=noise;filter.type="bandpass";filter.frequency.value=freq;filter.Q.value=.72;
        gain.gain.setValueAtTime(level,now);gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
        n.connect(filter);filter.connect(gain);gain.connect(master);
        n.onended=()=>{n.disconnect();filter.disconnect();gain.disconnect();};n.start(now);n.stop(now+duration);
      }
      if(source==="howl"){
        grit(640,.22,.22);
        tone("triangle",116,53,.49,.27,0,.045);tone("sine",298,142,.47,.15,.018,.067);
        tone("triangle",455,233,.31,.066,.06,.075);
      }else if(source==="rend"){
        grit(1300,.18,.29);tone("sawtooth",342,58,.14,.078);tone("sine",126,43,.22,.35,.026,.01);
      }else{
        grit(source==="hurt"?430:2500,.075,.19);
        tone("triangle",source==="hurt"?180:655,source==="hurt"?54:230,.09,.16);
      }
    }
    const quad=(shape,x,y,depth)=>{
      const key=ATLAS+shape;
      if(!s.textures.exists(key))return null;
      return (fxPool.pop()||s.add.image(x,y,key)).setTexture(key).setDepth(depth).setVisible(true);
    };
    const put=sprite=>{sprite.setVisible(false);fxPool.push(sprite);};
    function drop(i){
      const [f]=effects.splice(i,1);
      for(const bit of f.bits)put(bit.sprite);
    }
    function add(kind,source,x,y,dir,range=0,finish=false,elite=false){
      const p=profiles[source];
      if(dead||!p||!Number.isFinite(x+y+dir+range))return;
      const lite=small(), isReduced=reduced();
      if(effects.length>=(lite?5:6))drop(0);
      const f={kind,source,x,y,dir,range,p,finish,elite,lite,clock:0,bits:[],
        duration:p.t+(elite&&!lite?165:finish?75:0)};
      function bit(shape,tint,depth,role,a=dir,offset=0){
        const sprite=quad(shape,x,y,depth);
        if(sprite)f.bits.push({sprite:sprite.setTint(tint),role,a,offset});
      }
      if(kind==="cast"){
        if(source==="howl"){
          bit("howl",p.bright,25,"wave",.06);
          if(!lite){bit("runes",p.hot,24,"wake",.16);bit("flare",p.dark,24,"halo",0);}
        }else{
          bit(source,p.bright,31,"sweep");
          if(!lite)bit(source,p.dark,24,"trace",dir-.20);
        }
      }else{
        bit("flare",p.hot,31,"pulse");
        const count=isReduced?0:lite?(source==="bleed"?0:1):(source==="bleed"?2:finish?5:3);
        for(let i=0;i<count;i++){
          const a=dir+(i-(count-1)/2)*.62;
          bit("shard",i%2?p.hot:p.bright,26,"splinter",a,12+(i*11)%21);
        }
        if(elite)bit(lite?"howl":"runes",p.bright,24,"finish",0);
      }
      paint(f,0);
      effects.push(f);
    }
    function paint(f,t){
      const {x,y,range,lite}=f, d=ease(t);
      const alpha=Math.min(1,(1-t)*1.47);
      for(const {sprite,role,a,offset} of f.bits){
        let u=x,v=y,wide=18,high=18,opacity=alpha,angle=a;
        if(role==="sweep"||role==="trace"){
          const reach=range*(.79+d*.19);
          u+=Math.cos(a)*reach*.16;v+=Math.sin(a)*reach*.16;
          wide=reach*1.86;high=wide*.77;
          angle+=((role==="trace"?-.55:-.34)+d*.47);
          if(role==="trace")opacity*=.58;
        }else if(role==="wave"||role==="wake"){
          wide=range*2.10*(.21+.79*d)*(role==="wake"?.72:1);
          high=wide;angle+=t*.22;if(role==="wake")opacity*=.65;
        }else if(role==="halo"){
          wide=high=42+d*36;opacity*=.43;
        }else if(role==="pulse"){
          wide=(f.finish?60:43)*(1+.24*d);high=wide*.72;opacity*=Math.pow(1-t,2);
        }else if(role==="finish"){
          wide=28+(lite?98:155)*d;high=wide*.56;opacity*=.75;
        }else{
          const run=(f.finish?1.25:1)*(10+offset)*d;
          u+=Math.cos(a)*run;v+=Math.sin(a)*run+10*t*t;
          wide=4+10*(1-t);high=wide*.37;
        }
        sprite.setPosition(u,v).setDisplaySize(wide,high).setRotation(angle).setAlpha(opacity);
      }
    }
    function clearMotes(){for(const m of motes)put(m.sprite);motes=[];}
    function tick(_,dt){
      if(dead||w.document.hidden)return;
      if(!effects.length&&!poses.size&&!gust)return;
      const delta=Math.min(Math.max(dt||0,0),80),lite=small();
      if(gust&&!lite){
        gust.ms+=delta;
        if(!motes.length){
          for(const [x,y] of gust.nodes.slice(0,5)){
            const sprite=quad("shard",x,y,6);
            if(sprite)motes.push({sprite:sprite.setTint(gust.color),x,y});
          }
        }
        if(gust.ms>=gust.next){
          gust.next=gust.ms+80;
          for(let i=0;i<motes.length;i++){
            const {sprite,x,y}=motes[i],phase=(gust.ms*.00031+i*.173)%1;
            sprite.setPosition(x+phase*(gust.index===0?90:28),y-phase*52)
              .setDisplaySize(gust.index===1?10:6,2).setRotation(-.7).setAlpha(Math.sin(Math.PI*phase)*.46);
          }
        }
      }else if(motes.length)clearMotes();
      for(const [actor,f] of poses){
        f.ms+=delta;
        if(!actor.active||actor.ah?.dead||reduced()||f.ms>=PULSE[f.source][1])releasePose(actor);
        else paintPose(actor,f);
      }
      for(let i=effects.length-1;i>=0;i--){
        const f=effects[i],t=(f.clock+=delta)/f.duration;
        if(t>=1)drop(i);else paint(f,t);
      }
    }
    function clear(){
      while(effects.length)drop(effects.length-1);
      gust=null;clearMotes();
      for(const actor of poses.keys())releasePose(actor);
    }
    function dispose(){
      if(dead)return;clear();dead=true;
      s.events.off("update",tick);
      s.events.off("shutdown",dispose);s.events.off("destroy",dispose);
      w.document.removeEventListener("visibilitychange",onVisibility);
      for(const sprite of [...pool,...fxPool])sprite.destroy();
      pool.length=0;fxPool.length=0;
      for(const key of textures)s.textures.remove(key);
      audio?.close().catch(()=>{});audio=null;
    }
    function onVisibility(){
      if(w.document.hidden){const room=gust;clear();gust=room;if(audio?.state==="running")audio.suspend().catch(()=>{});}
    }
    s.events.on("update",tick);
    s.events.once("shutdown",dispose);s.events.once("destroy",dispose);
    w.document.addEventListener("visibilitychange",onVisibility);
    return Object.freeze({
      ambience(index,color,nodes){gust={index,color,nodes,ms:0,next:0};},
      changeQuality(){const room=gust;clear();gust=room;},
      isLite:small,
      cast(source,player,direction,range){
        unlock();add("cast",source,player.x,player.y,direction,range);pose(player,source,direction);voice(source);
      },
      hit(source,enemy,player,defeated){
        const a=Math.atan2(enemy.y-player.y,enemy.x-player.x);
        add("hit",source,enemy.x,enemy.y-11,a,0,defeated,defeated&&enemy.ah?.type==="sentinel");
        if(defeated){
          releasePose(enemy);
          voice("rend",true);
        }else if(source!=="bleed")pose(enemy,source,a,true);
      },
      hurt(player,direction){add("hit","hurt",player.x,player.y-8,direction);pose(player,"hurt",direction,true);voice("hurt",true);},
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
