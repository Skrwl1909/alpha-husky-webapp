/* Render only the two server-confirmed cosmetic settlement receipts. */
(function (global) {
  "use strict";
  const skins = Object.freeze({
    vault_warden_alpha: {name:"Vault Warden Alpha", rarity:"Legendary", source:"challenge:fortress", art:"https://res.cloudinary.com/dnjwvxinh/image/upload/v1782825740/skins/vault_warden_alpha.webp"},
    shardborn_wardener: {name:"Shardborn Wardener", rarity:"Epic", source:"progress:forge", art:"https://res.cloudinary.com/dnjwvxinh/image/upload/v1784285400/skins/shardborn_wardener.webp"}
  });
  function confirmed(event,key) {
    return !!event && event.version===1 && event.status==="AWARDED" &&
      event.rewardId==="skin:"+key && event.sourceId===skins[key].source &&
      typeof event.operationId==="string" && event.operationId.length>0 && event.operationId.length<=141 &&
      typeof event.receiptId==="string" && /^prestige_settle_[a-f0-9]{64}$/.test(event.receiptId) &&
      event.grantId===event.receiptId+":"+key && Number.isSafeInteger(event.awardedAt) && event.awardedAt>0;
  }
  function moonlab(result) {
    const e=result?.rewards?.prestigeReward, key="vault_warden_alpha";
    if (!confirmed(e,key) || result.result!=="VICTORY" ||
        !/^moonlab_[a-f0-9]{32}$/.test(e.operationId) ||
        !Number.isInteger(e.floor) || e.floor<20 || e.floor>30 ||
        result.floorAttempted!==e.floor || result.floorCleared!==e.floor) return null;
    return Object.freeze({key,detail:"Moon Lab · Floor "+e.floor+" victory",receiptId:e.receiptId});
  }
  function forge(response,operation,slot,item) {
    const result=response?.result, e=result?.prestigeReward, key="shardborn_wardener";
    if (response?.ok!==true || result?.ok!==true || !confirmed(e,key) ||
        e.operationId!==operation || e.slot!==slot || e.itemKey!==item ||
        result.slot!==slot || result.key!==item ||
        !Number.isInteger(e.newLevel) || e.newLevel<3 || e.newLevel!==result.newLevel) return null;
    return Object.freeze({key,detail:"Forge · "+e.newLevel+"-star upgrade",receiptId:e.receiptId});
  }
  function append(parent,award,activate) {
    if (!parent || !award || !Object.hasOwn(skins,award.key)) return null;
    const meta=skins[award.key];
    const card=document.createElement("section");
    card.className="ah-prestige-unlock ah-prestige-"+meta.rarity.toLowerCase();
    card.setAttribute("aria-label",meta.name+" unlocked");
    const visual=document.createElement("div"); visual.className="ah-prestige-art";
    const fallback=document.createElement("span"); fallback.textContent="◆"; fallback.setAttribute("aria-hidden","true");
    const img=document.createElement("img"); img.alt=""; img.src=meta.art;
    img.addEventListener("error",()=>img.hidden=true,{once:true});
    visual.append(fallback,img);
    const copy=document.createElement("div"); copy.className="ah-prestige-copy";
    const line=(tag,cls,value)=>{ const n=document.createElement(tag); n.className=cls;n.textContent=value;copy.append(n); };
    line("div","ah-prestige-kicker",meta.rarity.toUpperCase()+" · SKIN UNLOCKED");
    line("h3","ah-prestige-name",meta.name);
    line("div","ah-prestige-source",award.detail);
    line("div","ah-prestige-note","Permanent · Cosmetic only");
    if (typeof activate==="function") {
      const btn=document.createElement("button");btn.type="button";btn.className="ah-prestige-cta";
      btn.textContent="VIEW PROFILE SKINS";
      btn.addEventListener("click",activate);copy.append(btn);
    }
    card.append(visual,copy);parent.append(card);return card;
  }
  global.PrestigeExpansionV1=Object.freeze({moonlab,forge,append});
})(window);
