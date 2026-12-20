import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const css = readFileSync("css/faction_chamber.css", "utf8");
const factionData = readFileSync("js/faction_identity.js", "utf8");
const chamber = readFileSync("js/faction_chamber.js", "utf8");
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE, args:["--no-sandbox"]});
try {
  for (const [width,height] of [[320,568],[390,780],[430,860]]) {
    const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:"reduce"});
    await page.setContent(`<meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}${css}</style>`);
    await page.addScriptTag({content:factionData});
    await page.addScriptTag({content:chamber});
    await page.evaluate(()=>{
      window.joinCalls=[];
      window.openedHQ=false;
      window.FactionHQ={open:()=>{window.openedHQ=true;}};
      window.FactionChamber.init({apiPost:async (path,body)=>{
        window.joinCalls.push([path,body]); return {ok:true};
      }});
      window.FactionChamber.open();
    });
    for(const name of ["Inner Howl","Rogue Byte","Echo Wardens","Pack Burners"]) {
      const signal=page.getByRole("button",{name,exact:true});
      await signal.click();
      await page.waitForFunction(name=>document.querySelector(".fc-title")?.textContent===name,name);
      assert.equal(await signal.getAttribute("aria-pressed"),"true");
      assert.equal(await page.evaluate(()=>{
        if (document.documentElement.scrollWidth>innerWidth) return false;
        return [...document.querySelectorAll(".fc-top,.fc-bottom,.fc-signal-name,.fc-actions button")].every(node=>{
          const b=node.getBoundingClientRect();
          return b.left>=-1 && b.right<=innerWidth+1 && b.top>=-1 && b.bottom<=innerHeight+1;
        });
      }),true,"Player-facing labels and controls must fit; cropped scene fog can bleed");
      assert.equal(await page.evaluate(()=>window.joinCalls.length),0);
    }
    const accept=page.getByRole("button",{name:"Join Pack Burners"});
    const b=await accept.boundingBox();
    await page.mouse.move(b.x + b.width/2, b.y + b.height/2);
    await page.mouse.down(); await page.mouse.up();
    assert.equal(await page.evaluate(()=>window.joinCalls.length),0,"A short tap cannot bind");
    await accept.focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(()=>window.openedHQ);
    const joins=await page.evaluate(()=>window.joinCalls);
    assert.equal(joins.length,1);
    assert.equal(joins[0][0],"/webapp/faction/join");
    assert.equal(joins[0][1].faction,"pack_burners");
    await page.close();
    console.log("PASS: faction previews, no accidental bind, and keyboard confirmation",width);
  }
} finally { await browser.close(); }
