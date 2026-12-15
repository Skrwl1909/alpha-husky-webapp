import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";

const src=readFileSync("js/bloodmoon.js","utf8");
const window={};
runInNewContext(src.replace("window.BloodMoon = BloodMoon;", "window.qa = { shopFoundation, haloAvailabilityText };"),{window});
const {shopFoundation,haloAvailabilityText}=window.qa;
const halo={id:"bloodmoon_frame_v1",owned:false};
const label=raw=>haloAvailabilityText(shopFoundation({catalog:[halo],...raw}));
assert.equal(label({opensAt:"2027-01-24T10:19:00Z"}),"Blood Moon Halo next shop opening: 2027-01-24 10:19 UTC");
assert.equal(label({opensAt:"2027-01-24T10:19:00+01:00"}),"Blood Moon Halo next shop opening: 2027-01-24 09:19 UTC");
assert.match(label({countdownTargetAt:"2027-01-24T10:19:00Z"}),/not confirmed/);
assert.match(label({opensAt:"2027-01-24T10:19:00"}),/not confirmed/);
assert.match(label({opensAt:"badZ"}),/not confirmed/);
assert.equal(label({available:true,opensAt:"2027-01-24T10:19:00Z"}),"");
assert.equal(label({catalog:[{...halo,owned:true}]}),"");
assert.equal(label({catalog:[]}),"");
console.log("PASS Halo visibility: server-only UTC opening, unknown, active, owned, and omitted rows");
