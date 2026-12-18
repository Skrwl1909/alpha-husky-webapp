/* V3.1 presentation only. Historical raw styles remain byte-identical. */
export const CONFIRMED_BEAT_CSS = `
/* V3: a single receiver-local accent, below numeric/target/telegraph layers.
   Only opacity and transform animate. No filter, blend pass or textures. */
#tacticalOpsRoot .t-battle .t-confirmed-beat {
  --beat-hot:#f0f7ff;--beat-edge:#a8d5e2;
  position:absolute;z-index:13;pointer-events:none;contain:paint;
  width:clamp(43px,12.8vw,69px);height:clamp(36px,10.7vw,58px);
  overflow:hidden;
  animation:t-confirmed-beat-v3 280ms cubic-bezier(.18,.55,.3,1) both;
  transform:translate(-50%,-68%);fill:none;stroke-linecap:round;stroke-linejoin:round;
}
#tacticalOpsRoot .t-confirmed-beat[data-beat=frost] {--beat-hot:#d5f9ff;--beat-edge:#62cfe9}
#tacticalOpsRoot .t-confirmed-beat[data-beat=steel] {--beat-hot:#fff2ce;--beat-edge:#e88c56}
#tacticalOpsRoot .t-confirmed-beat[data-beat=precision] {--beat-hot:#edfaff;--beat-edge:#8bb9ff}
#tacticalOpsRoot .t-confirmed-beat[data-beat=claw] {--beat-hot:#fff1ca;--beat-edge:#d5ad65}
#tacticalOpsRoot .t-confirmed-beat[data-beat=machine] {--beat-hot:#ffe7cb;--beat-edge:#ec936b}
#tacticalOpsRoot .t-confirmed-beat[data-beat=mend] {--beat-hot:#e4ffe9;--beat-edge:#77ccaa}
#tacticalOpsRoot .t-confirmed-beat[data-beat=guard] {--beat-hot:#e0fff9;--beat-edge:#83c0bb}
#tacticalOpsRoot .t-confirmed-beat[data-beat=rally] {--beat-hot:#e4f9ff;--beat-edge:#97b7df}
#tacticalOpsRoot .t-confirmed-beat[data-beat=slow] {--beat-hot:#e9efff;--beat-edge:#9caeff}
#tacticalOpsRoot .t-confirmed-beat[data-beat=pressure] {--beat-hot:#d8faff;--beat-edge:#73c8e4}
#tacticalOpsRoot .t-confirmed-beat .t-beat-form {stroke:var(--beat-hot);stroke-width:2.15;transform:rotate(var(--beat-course,0deg))}
#tacticalOpsRoot .t-confirmed-beat .t-beat-ground {stroke:var(--beat-edge);stroke-width:1.2;opacity:.68}
#tacticalOpsRoot .t-confirmed-beat:is([data-beat=mend],[data-beat=guard],[data-beat=slow],[data-beat=pressure],[data-beat=rally]) .t-beat-ground {display:none}
#tacticalOpsRoot .t-confirmed-beat[data-grade=decisive] {width:clamp(55px,15vw,80px);animation-duration:335ms}
#tacticalOpsRoot .t-confirmed-beat .t-beat-weight {stroke:var(--beat-edge);stroke-width:1.8}
@keyframes t-confirmed-beat-v3 {
  0% {opacity:.86;transform:translate(-50%,-68%) scale(.79)}
  25% {opacity:1;transform:translate(-50%,-68%) scale(1)}
  100% {opacity:0;transform:translate(-50%,-68%) scale(1.09)}
}
:where(html.ah-perf-lite,body.ah-perf-lite) #tacticalOpsRoot .t-battle .t-confirmed-beat {
  width:43px;height:36px;animation-name:t-confirmed-beat-lite;animation-duration:225ms;
}
:where(html.ah-perf-lite,body.ah-perf-lite) #tacticalOpsRoot .t-confirmed-beat :is(.t-beat-ground,.t-beat-weight){display:none}
@keyframes t-confirmed-beat-lite { from{opacity:.88} to{opacity:0} }
@media(prefers-reduced-motion:reduce) {
 #tacticalOpsRoot .t-battle .t-confirmed-beat {display:none}
}
#tacticalOpsRoot .t-battle[data-decision="TARGET"] .t-confirmed-beat{visibility:hidden}

/* V3.1 layered signature, no new texture, compositor loop or flash covering the board. */
#tacticalOpsRoot .t-battle .t-confirmed-beat[data-signature=true]{
 width:clamp(70px,22vw,107px);height:clamp(60px,18.92vw,92px);
 animation-name:t-v31-envelope;animation-duration:345ms;
}
#tacticalOpsRoot .t-battle .t-confirmed-beat[data-beat=guard]{
 --beat-hot:#e8ffeb;--beat-edge:#65c9b7;
 width:clamp(61px,19vw,86px);height:clamp(52px,16.34vw,74px);animation-duration:395ms;
}
#tacticalOpsRoot .t-battle .t-confirmed-beat[data-beat=bleed]{
 --beat-hot:#ffc4a9;--beat-edge:#d04350;
 width:clamp(47px,14vw,64px);height:clamp(40px,12.04vw,55px);animation-duration:290ms;
}
#tacticalOpsRoot .t-battle .t-confirmed-beat[data-grade=decisive]{
 width:clamp(81px,25vw,115px);height:clamp(70px,21.5vw,99px);
 animation-name:t-v31-envelope;animation-duration:410ms;
}
#tacticalOpsRoot .t-battle .t-confirmed-beat :is(.t-v31-course,.t-v31-crown,.t-v31-core,.t-v31-fragments){
 transform-box:view-box;transform-origin:50% 54%;
}
#tacticalOpsRoot .t-confirmed-beat[data-signature=true] .t-beat-form{opacity:0}
#tacticalOpsRoot .t-confirmed-beat .t-v31-course{transform:rotate(var(--beat-course,0deg))}
#tacticalOpsRoot .t-confirmed-beat:is([data-beat=guard],[data-beat=bleed]) .t-v31-course{transform:none}
#tacticalOpsRoot .t-confirmed-beat .t-v31-core{
 stroke:var(--beat-hot);stroke-width:1.8;
 animation:t-v31-core 240ms cubic-bezier(.12,.7,.18,1) both;
}
#tacticalOpsRoot .t-confirmed-beat[data-beat=steel] .t-v31-core{stroke-width:2.65}
#tacticalOpsRoot .t-confirmed-beat[data-beat=guard] .t-v31-core {animation-duration:335ms;stroke-width:1.75}
#tacticalOpsRoot .t-confirmed-beat .t-v31-fragments{
 fill:var(--beat-edge);stroke:var(--beat-hot);stroke-width:.45;
 animation:t-v31-break 305ms ease-out both;
}
#tacticalOpsRoot .t-confirmed-beat .t-v31-ward{stroke:var(--beat-edge);stroke-width:1.35}
#tacticalOpsRoot .t-confirmed-beat .t-v31-crown{
 animation:t-v31-break 340ms ease-out both;
}
#tacticalOpsRoot .t-confirmed-beat .t-v31-crest{opacity:.72}
#tacticalOpsRoot .t-confirmed-beat .t-v31-ground{stroke:var(--beat-edge);stroke-width:1.4;opacity:.8}
@keyframes t-v31-envelope{
 0%{opacity:.65;transform:translate(-50%,-67%) scale(.72)}
 16%{opacity:1;transform:translate(-50%,-67%) scale(.98)}
 49%{opacity:.82;transform:translate(-50%,-67%) scale(1)}
 100%{opacity:0;transform:translate(-50%,-67%) scale(1.07)}
}
@keyframes t-v31-core{
 from{opacity:1;transform:scale(.84)} 40%{opacity:.96;transform:scale(1)} to{opacity:.2;transform:scale(1.015)}
}
@keyframes t-v31-break{
 from{opacity:.36;transform:scale(.72)} 28%{opacity:.98} to{opacity:.14;transform:scale(1.24)}
}
#tacticalOpsRoot .t-v31-howl-shell{
 position:absolute;overflow:hidden;pointer-events:none;contain:paint;
}
#tacticalOpsRoot .t-v31-howl-cast{
 position:absolute;left:var(--crest-x);top:var(--crest-y);width:142%;height:116%;
 animation:t-v31-lunar-wave min(540ms,var(--cue-ms)) cubic-bezier(.19,.7,.3,1) both;
}
#tacticalOpsRoot .t-v31-howl-wake{fill:#84b7db;opacity:.32}
#tacticalOpsRoot .t-v31-howl-edge{fill:none;stroke:#d8f3ff;stroke-width:1.55;stroke-linecap:round}
#tacticalOpsRoot .t-v31-howl-mark{
 position:absolute;pointer-events:none;width:clamp(25px,8vw,38px);height:clamp(17px,5.3vw,26px);
 fill:none;stroke:#c9edff;stroke-width:1.7;stroke-linejoin:round;stroke-linecap:round;
 animation:t-v31-lunar-mark min(415ms,var(--cue-ms)) ease-out both;
}
@keyframes t-v31-lunar-wave{
 0%{opacity:0;transform:translate(-50%,-50%) scale(.15)}
 22%{opacity:.96} 66%{opacity:.66}
 100%{opacity:0;transform:translate(-50%,-50%) scale(1)}
}
@keyframes t-v31-lunar-mark{
 0%,10%{opacity:0;transform:translate(-50%,-68%) scale(.62)}
 42%{opacity:.96} 100%{opacity:0;transform:translate(-50%,-90%) scale(1)}
}
:where(html.ah-perf-lite,body.ah-perf-lite) #tacticalOpsRoot .t-battle .t-confirmed-beat[data-grade]{
 width:43px;height:36px;animation-name:t-confirmed-beat-lite;animation-duration:225ms;
}
:where(html.ah-perf-lite,body.ah-perf-lite) #tacticalOpsRoot .t-confirmed-beat .t-beat-form{opacity:1;stroke-width:3}
:where(html.ah-perf-lite,body.ah-perf-lite) #tacticalOpsRoot :is(.t-v31-course,.t-v31-crown,.t-v31-ward,.t-v31-howl-shell,.t-v31-howl-mark){display:none}
@media(prefers-reduced-motion:reduce){
 #tacticalOpsRoot :is(.t-v31-howl-shell,.t-v31-howl-mark){display:none}
}

/* Keep staged Dead Air’s existing no-double-contact behavior. Only the
   redundant matching contact sheet is hidden, never the actor or telegraph. */
@media (prefers-reduced-motion:no-preference) {
 #tacticalOpsRoot .t-battle.t-feel-b .t-field:has(> .t-confirmed-beat[data-beat=frost]) > .t-sprite-fx.fx-strike,
 #tacticalOpsRoot .t-battle.t-feel-b .t-field:has(> .t-confirmed-beat[data-beat=steel]) > .t-sprite-fx.fx-rend {
  visibility:hidden;
 }
}
`;
