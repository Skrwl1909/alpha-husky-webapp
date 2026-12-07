/** Verify the six existing rarity labels and their shared visual metadata. */
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
const read=file=>readFileSync(new URL("../"+file,import.meta.url),"utf8");
const window={};
runInNewContext(read("js/item_presentation.js"),{window});
const rarity=window.AHItemPresentation.rarity, css=read("css/item_presentation.css");
const expected=Object.freeze({
  common:["Common","#b5bec8"],uncommon:["Uncommon","#5fe3a1"],rare:["Rare","#64b5ff"],
  epic:["Epic","#b286ff"],legendary:["Legendary","#ffd76a"],mythic:["Mythic","#ff79c8"],
});
for(const [key,[label,color]] of Object.entries(expected)){
  const fromDto=rarity(" "+label+" ");
  assert.equal(fromDto.key,key);
  assert.equal(fromDto.label,label);
  assert.equal(fromDto.color,color);
  const rule=new RegExp(`\\[data-gear-rarity="${key}"\\]\\s*\\{--gear-rarity:${color}`);
  assert.match(css,rule);
}
assert.equal(rarity("Unrecorded").key,"unknown");
assert.equal(rarity("Unrecorded").label,"Unrecorded");
assert.equal(rarity("<img>").label,"Unclassified");
assert.equal(rarity(undefined).key,"unknown");
for(const file of ["js/inventory.js","js/forge.js","js/equipped.js"]){
  assert.match(read(file),/AHItemPresentation/);
  assert.match(read(file),/data-gear-rarity/);
}
console.log("PASS: six inventory rarity values rendered consistently across equipment surfaces, unknown neutral");
