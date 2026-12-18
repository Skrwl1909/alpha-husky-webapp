/* V3 presentation only. Historical raw styles remain byte-identical. */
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
#tacticalOpsRoot .t-confirmed-beat[data-beat=slow] {--beat-hot:#e9efff;--beat-edge:#9caeff}
#tacticalOpsRoot .t-confirmed-beat[data-beat=pressure] {--beat-hot:#d8faff;--beat-edge:#73c8e4}
#tacticalOpsRoot .t-confirmed-beat .t-beat-form {stroke:var(--beat-hot);stroke-width:2.15;transform:rotate(var(--beat-course,0deg))}
#tacticalOpsRoot .t-confirmed-beat .t-beat-ground {stroke:var(--beat-edge);stroke-width:1.2;opacity:.68}
#tacticalOpsRoot .t-confirmed-beat:is([data-beat=mend],[data-beat=guard],[data-beat=slow],[data-beat=pressure]) .t-beat-ground {display:none}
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
`;
