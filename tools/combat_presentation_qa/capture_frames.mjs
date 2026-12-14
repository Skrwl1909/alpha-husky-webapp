/** Optional imported QA-only screenshot-stream capture. No recording in CI. */
import {mkdirSync,writeFileSync} from "node:fs";
import {join} from "node:path";
export async function captureFrames(page,root,label,width=390,height=844){
  if(!root)return async()=>{};
  const dir=join(root,label),trace=[];
  mkdirSync(dir,{recursive:true});
  const cdp=await page.context().newCDPSession(page);
  cdp.on("Page.screencastFrame",({data,metadata,sessionId})=>{
    void cdp.send("Page.screencastFrameAck",{sessionId}).catch(()=>{});
    if(!Number.isFinite(metadata.timestamp))return;
    const f="f"+String(trace.length).padStart(5,"0")+".jpg";
    writeFileSync(join(dir,f),Buffer.from(data,"base64"));trace.push([f,metadata.timestamp]);
  });
  await cdp.send("Page.startScreencast",{format:"jpeg",quality:82,maxWidth:width,maxHeight:height,everyNthFrame:1});
  return async()=>{
    await cdp.send("Page.stopScreencast");
    writeFileSync(join(dir,"frames.json"),JSON.stringify(trace));
    await cdp.detach();
  };
}
