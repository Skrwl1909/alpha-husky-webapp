/* Heart of the Pack — The Hearth / share presentation. No auth or mutations. */
(function (global) {
  "use strict";
  const W=1080,H=1350;
  const dimensions=Object.freeze({width:W,height:H});
  const layout=Object.freeze({brandY:95,kickerY:135,skin:{x:93,y:170,w:560,h:735},badge:{x:475,y:850,w:130,h:130},titleY:1033,nameY:1120,quoteY:1191,footerY:1282});
  const color={gold:"#f5d59a",ivory:"#fff4dd",muted:"#cfdae5"};
  const font={serif:"HearthSerif, Georgia, serif",italic:"HearthItalic, Georgia, serif",sans:"HearthSans, system-ui, sans-serif"};
  const fontList=[["HearthSerif","hearth-serif-bold.woff"],["HearthItalic","hearth-serif-italic.woff"],["HearthSans","hearth-sans-bold.woff"]];
  let baseFontPromise,baseFontPath;
  function loadFonts(root) {
    if (baseFontPromise && root===baseFontPath) return baseFontPromise;
    baseFontPath=root;
    baseFontPromise=Promise.all(fontList.map(async ([name,file])=>{
      const face=new FontFace(name,'url("'+root+file+'")');
      const loaded=await face.load(); document.fonts.add(loaded); return loaded;
    })).catch(e=>{baseFontPromise=null;throw e;});
    return baseFontPromise;
  }
  function loadImage(src) {
    return new Promise((resolve,reject)=>{
      const image=new Image();
      image.crossOrigin="anonymous";
      image.onload=()=>resolve(image);
      image.onerror=()=>reject(new Error("HEARTH_ART_UNAVAILABLE"));
      image.src=src;
    });
  }
  async function loadAssets(root, verifiedSkinSrc) {
    if (!verifiedSkinSrc) throw new Error("HEARTH_SKIN_NOT_VERIFIED");
    const [background,badge,skin]=await Promise.all([
      loadImage(root+"hearth-bg.webp"),loadImage(root+"hearth-insignia.webp"),loadImage(verifiedSkinSrc),loadFonts(root)
    ]);
    return {background,badge,skin};
  }
  function crop(img) {
    const w=img.naturalWidth||img.width,h=img.naturalHeight||img.height;
    const scale=Math.min(1,256/Math.max(w,h));
    const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
    const ctx=canvas.getContext("2d",{willReadFrequently:true});ctx.drawImage(img,0,0,canvas.width,canvas.height);
    const p=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    let x0=canvas.width,y0=canvas.height,x1=-1,y1=-1;
    for(let y=0;y<canvas.height;y++) for(let x=0;x<canvas.width;x++) if(p[(y*canvas.width+x)*4+3]>18){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}
    if(x1<0) throw new Error("HEARTH_EMPTY_SKIN");
    if(x0===0&&y0===0&&x1===canvas.width-1&&y1===canvas.height-1) {
      // Retain opaque image bounds; caller must provide a canonical transparent skin.
      return {x:0,y:0,w,h};
    }
    const pad=3;let l=Math.max(0,x0-pad),t=Math.max(0,y0-pad),r=Math.min(canvas.width,x1+pad+1),b=Math.min(canvas.height,y1+pad+1);
    return {x:l*w/canvas.width,y:t*h/canvas.height,w:(r-l)*w/canvas.width,h:(b-t)*h/canvas.height};
  }
  function tracked(ctx,v,x,y,size,spacing,fill){
    ctx.font=size+"px "+font.sans;ctx.textBaseline="alphabetic";ctx.textAlign="left";ctx.fillStyle=fill;
    const chars=Array.from(v),widths=chars.map(c=>ctx.measureText(c).width);let sx=x-(widths.reduce((a,b)=>a+b,0)+spacing*(chars.length-1))/2;
    chars.forEach((c,i)=>{ctx.fillText(c,sx,y);sx+=widths[i]+spacing;});
  }
  function graphemes(s) {
    return typeof Intl.Segmenter==="function" ? Array.from(new Intl.Segmenter(undefined,{granularity:"grapheme"}).segment(s), x=>x.segment):Array.from(s);
  }
  function fitted(ctx,v,x,y,size,min,max,face,fill){
    let label=v;
    ctx.textAlign="center";ctx.textBaseline="alphabetic";ctx.fillStyle=fill;
    for(;size>min;size--){ctx.font=size+"px "+face;if(ctx.measureText(label).width<=max) break;}
    ctx.font=size+"px "+face;
    if(ctx.measureText(label).width>max){const letters=graphemes(label);while(letters.length&&ctx.measureText(letters.join("")+"…").width>max)letters.pop();label=letters.join("")+"…";}
    ctx.fillText(label,x,y);
    return label;
  }
  function dateLabel(value) {
    if(typeof value!=="string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|\+00:00)$/.test(value)||!Number.isFinite(Date.parse(value))) throw new Error("HEARTH_GRANT_DATE_REQUIRED");
    return new Intl.DateTimeFormat("en-GB",{day:"2-digit",month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(value)).toUpperCase();
  }
  function draw(canvas,assets,data) {
    const name=String(data?.name??"").trim().replace(/[\u0000-\u001f\u007f]/g,"");
    if(!name) throw new Error("HEARTH_NAME_REQUIRED");
    const preview=data?.preview===true;
    const footer=preview?"DESIGN PREVIEW · NOT AN AWARD":("AWARDED "+dateLabel(data?.grantedAt));
    const {background,badge,skin}=assets||{};
    if(!background||!badge||!skin) throw new Error("HEARTH_ART_UNAVAILABLE");
    canvas.width=W;canvas.height=H;
    const ctx=canvas.getContext("2d",{alpha:false});if(!ctx) throw new Error("HEARTH_NO_CANVAS");
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";
    ctx.drawImage(background,0,0,W,H);
    const c=crop(skin),box=layout.skin;
    const scale=Math.min(box.w/c.w,box.h/c.h),dw=c.w*scale,dh=c.h*scale;
    const x=box.x+(box.w-dw)/2,y=box.y+box.h-dh;
    // Ease the bottom edge of torso-only assets into the winter mist, without modifying the source art.
    const layer=document.createElement("canvas");layer.width=W;layer.height=H;
    const lc=layer.getContext("2d");lc.imageSmoothingEnabled=true;lc.imageSmoothingQuality="high";
    lc.shadowBlur=20;lc.shadowColor="rgba(4,12,20,.65)";lc.drawImage(skin,c.x,c.y,c.w,c.h,x,y,dw,dh);lc.shadowBlur=0;
    const fade=lc.createLinearGradient(0,y+dh-75,0,y+dh);fade.addColorStop(0,"rgba(0,0,0,1)");fade.addColorStop(1,"rgba(0,0,0,0)");
    lc.globalCompositeOperation="destination-in";lc.fillStyle=fade;lc.fillRect(0,0,W,H);lc.globalCompositeOperation="source-over";
    ctx.drawImage(layer,0,0);
    ctx.save();ctx.shadowColor="#050a10";ctx.shadowBlur=8;
    tracked(ctx,"ALPHA HUSKY",W/2,layout.brandY,32,7,color.ivory);
    tracked(ctx,"PACK LEGACY RECOGNITION",W/2,layout.kickerY,18,4,color.gold);
    ctx.restore();
    const b=layout.badge,bc=crop(badge);const bs=Math.min(b.w/bc.w,b.h/bc.h);ctx.drawImage(badge,bc.x,bc.y,bc.w,bc.h,b.x+(b.w-bc.w*bs)/2,b.y+(b.h-bc.h*bs)/2,bc.w*bs,bc.h*bs);
    ctx.save();ctx.shadowColor="rgba(255,156,47,.28)";ctx.shadowBlur=12;
    fitted(ctx,"HEART OF THE PACK",W/2,layout.titleY,65,50,940,font.serif,color.gold);
    ctx.restore();
    // Hairline instead of a second ornamental plaque.
    const line=ctx.createLinearGradient(144,0,936,0);line.addColorStop(0,"rgba(238,181,86,0)");line.addColorStop(.5,"rgba(238,181,86,.85)");line.addColorStop(1,"rgba(238,181,86,0)");
    ctx.strokeStyle=line;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(144,1055);ctx.lineTo(936,1055);ctx.stroke();
    const renderedName=fitted(ctx,name,W/2,layout.nameY,57,30,900,font.sans,color.ivory);
    fitted(ctx,"Some earn their place through battle.",W/2,layout.quoteY-7,31,26,880,font.italic,color.muted);
    fitted(ctx,"Others earn it through heart.",W/2,layout.quoteY+31,31,26,880,font.italic,color.muted);
    tracked(ctx,footer,W/2,layout.footerY,17,2,color.gold);
    fitted(ctx,"alphahusky.win",W/2,1313,16,14,900,font.sans,"#b6c8da");
    return {width:W,height:H,renderedName,preview,skinBox:{x,y,w:dw,h:dh}};
  }
  global.AHHearthCard=Object.freeze({dimensions,layout,loadAssets,loadFonts,draw});
})(window);
