export const WAR_TABLE_RENAISSANCE_CSS = `
#tacticalOpsRoot .t-war-table-visual-v2{--rns-ink:#09131b;--rns-deep:#111e28;--rns-steel:#263944;--rns-border:#3e4b4e;--rns-gold:#f0c676;--rns-ice:#79dbe1;--rns-text:#eee7d7;--rns-muted:#aab9c0;--wtv2-text:var(--rns-text);--wtv2-cyan:var(--rns-ice);--wtv2-gold:var(--rns-gold)}
#tacticalOpsRoot .t-war-table-visual-v2 .t-wtv2-hero{border:0;border-bottom:1px solid #97754b;border-radius:0;box-shadow:none;min-height:clamp(85px,22vw,150px)}
#tacticalOpsRoot .t-war-table-visual-v2 .t-wtv2-hero::after{display:none}
#tacticalOpsRoot .t-war-table-visual-v2 .t-wtv2-wordmark{font-size:clamp(21px,5.7vw,38px);letter-spacing:.025em}
#tacticalOpsRoot .t-war-table-visual-v2 .t-wtv2-hero .t-wtv2-kicker{margin-bottom:4px;letter-spacing:.12em}
#tacticalOpsRoot .t-war-table-visual-v2 .t-wtv2-hero .t-wt-title{margin:4px 0 0}
#tacticalOpsRoot .t-war-table-visual-v2 .t-command-nav{gap:4px;align-items:stretch;border:0;border-bottom:1px solid #3e4b4e;border-radius:0;background:none;padding:0;box-shadow:none}
#tacticalOpsRoot .t-war-table-visual-v2 .t-command-nav button{min-height:48px;position:relative;border:0;border-bottom:2px solid transparent;border-radius:0;background:#111e28c9;padding:6px 3px!important;color:var(--rns-muted)}
#tacticalOpsRoot .t-war-table-visual-v2 .t-command-nav button>svg{height:16px;width:16px;color:inherit}
#tacticalOpsRoot .t-war-table-visual-v2 .t-wtv2-wordmark{margin:0}
#tacticalOpsRoot .t-war-table-visual-v2 .t-command-nav button.is-current{background:#263944dc;border-bottom-color:var(--rns-gold);color:var(--rns-text);box-shadow:none}
#tacticalOpsRoot .t-war-table-visual-v2 .t-command-nav button.is-current::after{display:none}
#tacticalOpsRoot .t-war-table-visual-v2 .t-command-nav button>span{font-size:10px;line-height:1.15}
#tacticalOpsRoot .t-war-table-visual-v2 .t-command-nav button>strong{font-size:clamp(9px,2.8vw,12px);letter-spacing:0;white-space:normal;word-break:normal}
#tacticalOpsRoot .t-war-table-visual-v2 .t-wtv2-directory-head{border-bottom:1px solid #97754b66;padding-bottom:7px;margin-bottom:8px}
#tacticalOpsRoot .t-war-table-visual-v2 .t-wtv2-directory-head h2{font-size:22px;color:var(--rns-text);margin:0}
#tacticalOpsRoot .t-war-table-visual-v2 .t-wtv2-directory-head .t-wtv2-eyebrow{color:var(--rns-muted);letter-spacing:.08em;font-size:10px}
#tacticalOpsRoot .t-war-table-visual-v2 .t-wtv2-grid{gap:7px;grid-template-columns:repeat(2,minmax(0,1fr))}
#tacticalOpsRoot .t-war-table-visual-v2 .t-wtv2-category{border:0;border-bottom:2px solid var(--wtv2-accent);border-radius:2px;background:#111e28;box-shadow:none;min-height:122px;overflow:hidden;justify-content:end;isolation:isolate;transition:none}
#tacticalOpsRoot .t-war-table-visual-v2 .t-wtv2-category:last-child{grid-column:1/-1;min-height:116px}
#tacticalOpsRoot .t-war-table-visual-v2 .t-wtv2-card-image{position:absolute;inset:0;height:100%;width:100%;aspect-ratio:auto;border:0;z-index:-2}
#tacticalOpsRoot .t-war-table-visual-v2 .t-wtv2-card-image::after{background:linear-gradient(0deg,#09131bfa 3%,#09131be6 30%,#09131b44 68%,#09131b11)}
#tacticalOpsRoot .t-war-table-visual-v2 .t-wtv2-card-copy{padding:10px;gap:2px;display:grid}
#tacticalOpsRoot .t-war-table-visual-v2 .t-wtv2-card-title{font-size:clamp(15px,4vw,20px);color:var(--rns-text);line-height:1.15;gap:3px;overflow-wrap:normal;word-break:normal}
#tacticalOpsRoot .t-war-table-visual-v2 .t-wtv2-card-title svg{width:13px;height:13px}
#tacticalOpsRoot .t-war-table-visual-v2 .t-wtv2-card-goal{font-size:11px;line-height:1.25;color:#e1e5df}
#tacticalOpsRoot .t-war-table-visual-v2 .t-wtv2-category-state{font-size:10px;font-weight:750;white-space:normal;color:var(--wtv2-accent);line-height:1.25;margin-top:2px}
#tacticalOpsRoot .t-war-table-visual-v2 .t-wtv2-destination{min-height:120px;border:0;border-bottom:1px solid #97754b;border-radius:0;margin-bottom:10px}
#tacticalOpsRoot .t-war-table-visual-v2 .t-wtv2-destination-copy{padding:6px 12px 12px}
#tacticalOpsRoot .t-war-table-visual-v2 .t-wtv2-destination-copy h2{font-size:clamp(23px,6vw,32px);margin:0;color:var(--rns-text)}
#tacticalOpsRoot .t-war-table-visual-v2 .t-wtv2-destination-copy p{color:#cbd4d2;margin-top:3px}
#tacticalOpsRoot .t-war-table-visual-v2 .t-wtv2-return{min-height:44px;border:0;border-radius:0;background:transparent;padding:0 3px;color:var(--rns-gold);margin:0 0 3px;box-shadow:none}
#tacticalOpsRoot .t-war-table-visual-v2 .t-wtv3-next,#tacticalOpsRoot .t-war-table-visual-v2 .t-wtv3-accepted{background:#111e28e8;border:0;border-top:1px solid #97754b;border-bottom:1px solid #97754b;border-radius:0;box-shadow:none}
#tacticalOpsRoot .t-rns-defense{display:grid;gap:12px;color:#eee7d7;min-width:0}
#tacticalOpsRoot .t-rns-kicker{display:block;font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:.11em;color:#f0c676}
#tacticalOpsRoot .t-rns-defense h3,#tacticalOpsRoot .t-rns-defense p{margin:0}
#tacticalOpsRoot .t-rns-roster-select{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:3px;background:#09131b;border-bottom:1px solid #3e4b4e}
#tacticalOpsRoot .t-rns-roster-select button{border:0;border-bottom:2px solid transparent;color:#aab9c0;min-height:44px;padding:8px 4px;background:#111e28;display:flex;align-items:center;justify-content:center;gap:7px;font-weight:800;font:inherit;cursor:pointer}
#tacticalOpsRoot .t-rns-roster-select button[aria-pressed=true]{color:#eee7d7;background:#263944;border-bottom-color:#79dbe1}
#tacticalOpsRoot .t-rns-roster-select button svg{width:17px;height:17px}
#tacticalOpsRoot .t-rns-roster-select button:disabled{opacity:.55;cursor:default}
#tacticalOpsRoot .t-rns-defense-actions{padding:10px;border-top:1px solid #97754b;border-bottom:1px solid #3e4b4e;background:linear-gradient(110deg,#242c31,#111e28);display:grid;gap:7px}
#tacticalOpsRoot .t-rns-defense-actions strong{font-size:18px;line-height:1.15}
#tacticalOpsRoot .t-rns-defense-actions p{font-size:12px;line-height:1.35;color:#aab9c0}
#tacticalOpsRoot .t-rns-defense .t-btn{min-height:44px;white-space:normal;overflow-wrap:normal;word-break:normal}
#tacticalOpsRoot .t-rns-defense .t-btn-primary{background:linear-gradient(120deg,#d4aa62,#f0c676);border:1px solid #f0c676;color:#09131b;box-shadow:none;font-weight:900}
#tacticalOpsRoot .t-rns-alt-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
#tacticalOpsRoot .t-rns-alt-actions button{display:flex;align-items:center;justify-content:center;gap:5px;font-size:12px;text-transform:none}
#tacticalOpsRoot .t-rns-alt-actions svg{width:16px;height:16px;flex-shrink:0}
#tacticalOpsRoot .t-rns-course{background:linear-gradient(90deg,#09131be8,#111e28e8),url('/images/tactical_ops/presentation/command_deck/operations/alpha_wartable_dead_relay_v1.webp') center/cover;position:relative;border-top:1px solid #97754b;border-bottom:1px solid #3e4b4e;padding:10px 8px;min-width:0}
#tacticalOpsRoot .t-rns-course-heading{display:flex;justify-content:space-between;gap:8px;align-items:end;margin-bottom:8px}
#tacticalOpsRoot .t-rns-course-heading h3{color:#eee7d7;font-size:21px;line-height:1.15}
#tacticalOpsRoot .t-rns-course-stat{font-size:11px;color:#aab9c0;text-align:right}
#tacticalOpsRoot .t-rns-route-map{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;position:relative}
#tacticalOpsRoot .t-rns-route-map::before{content:"";position:absolute;pointer-events:none;left:49%;top:9px;bottom:9px;border-left:1px dashed #97754b77}
#tacticalOpsRoot .t-rns-chapter{position:relative;isolation:isolate;border:1px solid #3e4b4e;border-radius:2px;border-left:3px solid var(--chapter-tone);text-align:left;padding:7px;min-width:0;min-height:96px;display:flex;flex-direction:column;align-items:start;justify-content:end;gap:3px;background:#111e28e8;color:#eee7d7;cursor:pointer;font:inherit;overflow:hidden}
#tacticalOpsRoot .t-rns-chapter.is-selected{border-color:#f0c676;border-left:3px solid #f0c676;background:#263944;box-shadow:inset 0 0 0 1px #f0c67644}
#tacticalOpsRoot .t-rns-chapter.is-locked{border-left-color:#53616a;color:#aab9c0;background:#09131bd9;cursor:default}
#tacticalOpsRoot .t-rns-chapter-crest{display:flex;align-items:center;gap:5px;color:var(--chapter-tone)}
#tacticalOpsRoot .t-rns-chapter-crest svg{width:20px;height:20px}
#tacticalOpsRoot .t-rns-chapter-crest small{font-size:10px;font-weight:800}
#tacticalOpsRoot .t-rns-chapter-main{display:flex;flex-direction:column;gap:2px;position:relative;z-index:1;min-width:0}
#tacticalOpsRoot .t-rns-chapter-main strong{font-size:14px;line-height:1.12;color:inherit;overflow-wrap:normal;word-break:normal}
#tacticalOpsRoot .t-rns-chapter-main small{font-size:11px;color:#aab9c0;line-height:1.2}
#tacticalOpsRoot .t-rns-chapter-state{display:flex;align-items:center;gap:3px;color:#79dbe1;font-size:10px;line-height:1.15;font-weight:750}
#tacticalOpsRoot .t-rns-chapter-state svg{width:11px;height:11px;flex:none}
#tacticalOpsRoot .t-rns-chapter.is-locked .t-rns-chapter-state,#tacticalOpsRoot .t-rns-chapter.is-locked .t-rns-chapter-crest{color:#aab9c0}
#tacticalOpsRoot .t-rns-chapter-routes{position:absolute;top:3px;right:3px;width:51%;height:65%;color:var(--chapter-tone);opacity:.48;z-index:-1;pointer-events:none}
#tacticalOpsRoot .t-rns-chapter.is-locked .t-rns-chapter-routes{opacity:.19}
#tacticalOpsRoot .t-rns-chapter-best{font-size:10px;color:#f0c676;line-height:1.25;white-space:normal}
#tacticalOpsRoot .t-rns-course-foot{display:flex;align-items:center;gap:6px;margin-top:9px;font-size:11px;line-height:1.35;color:#aab9c0}
#tacticalOpsRoot .t-rns-course-foot svg{width:16px;height:16px;flex:none}
#tacticalOpsRoot .t-rns-training{border:0;border-top:1px solid #3e4b4e;background:#111e28;padding:0 9px 8px;box-shadow:none}
#tacticalOpsRoot .t-rns-training summary{cursor:pointer;min-height:44px;display:flex;justify-content:space-between;align-items:center;gap:8px;font-weight:800;font-size:14px;padding:8px 0;color:#eee7d7}
#tacticalOpsRoot .t-rns-training summary::marker{content:""}
#tacticalOpsRoot .t-rns-training summary::after{content:"+";color:#f0c676;font-size:20px}
#tacticalOpsRoot .t-rns-training[open] summary::after{content:"−"}
#tacticalOpsRoot .t-rns-training p{font-size:12px;color:#aab9c0;line-height:1.35;margin:4px 0 8px}
#tacticalOpsRoot .t-rns-training .t-btn{margin:3px 0;font-size:12px}
#tacticalOpsRoot .t-rns-defense button:focus-visible{outline:2px solid #79dbe1;outline-offset:2px}
@media(max-width:359px){#tacticalOpsRoot .t-war-table-visual-v2 .t-wtv2-card-copy{padding:8px 6px}#tacticalOpsRoot .t-war-table-visual-v2 .t-wtv2-category{min-height:123px}#tacticalOpsRoot .t-rns-route-map{gap:6px}#tacticalOpsRoot .t-rns-chapter{padding:6px;min-height:94px}#tacticalOpsRoot .t-rns-chapter-main strong{font-size:13px}#tacticalOpsRoot .t-rns-chapter-state{font-size:9px}}
@media(min-width:740px){#tacticalOpsRoot .t-war-table-visual-v2 .t-wtv2-grid{grid-template-columns:repeat(5,minmax(0,1fr))}#tacticalOpsRoot .t-war-table-visual-v2 .t-wtv2-category:last-child{grid-column:auto}#tacticalOpsRoot .t-rns-route-map{grid-template-columns:repeat(3,minmax(0,1fr))}#tacticalOpsRoot .t-rns-route-map::before{display:none}}
@media(prefers-reduced-motion:reduce){#tacticalOpsRoot .t-war-table-visual-v2 .t-wtv2-category:active{transform:none}}

/* V2 — illustrated route. No generated or runtime battle assets, no timers. */
#tacticalOpsRoot .t-rns-journey{padding:10px 0 8px;background:#09131be8;border-top:1px solid #97754b;border-bottom:1px solid #3e4b4e;overflow:hidden}
#tacticalOpsRoot .t-rns-journey .t-rns-course-heading{padding:0 10px;margin:0 0 9px}
#tacticalOpsRoot .t-rns-journey .t-rns-course-foot{padding:0 10px}
#tacticalOpsRoot .t-rns-journey-landscape{position:relative;isolation:isolate;padding:0 4px;max-width:650px;margin:auto;background:linear-gradient(180deg,#09131b75,#09131b32 50%,#09131b95),url('/images/map/v2/world_map_master_v1.webp') center/cover}
#tacticalOpsRoot .t-rns-journey-link{position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none}
#tacticalOpsRoot .t-rns-journey-link path{stroke:#f0c676;stroke-width:2.4;stroke-dasharray:5 5;opacity:.96}
#tacticalOpsRoot .t-rns-journey-link path.is-open{stroke:#9be9ec;stroke-width:2;stroke-dasharray:none;opacity:.95}
#tacticalOpsRoot .t-rns-journey-route{position:relative;z-index:1;list-style:none;margin:0;padding:0;display:grid;gap:0}
#tacticalOpsRoot .t-rns-journey-stop{padding:0;margin:0;min-width:0;position:relative}
#tacticalOpsRoot .t-rns-journey-node{height:112px;min-width:0;width:100%;display:grid;grid-template-columns:32% minmax(0,68%);align-items:center;gap:0;border:0;background:transparent;color:#eee7d7;text-align:left;cursor:pointer;font:inherit;padding:4px 5px;isolation:isolate;border-radius:0;box-shadow:none}
#tacticalOpsRoot .t-rns-journey-stop.is-even .t-rns-journey-node{grid-template-columns:minmax(0,68%) 32%;text-align:right}
#tacticalOpsRoot .t-rns-journey-stop.is-even .t-rns-journey-emblem{grid-column:2;grid-row:1}
#tacticalOpsRoot .t-rns-journey-stop.is-even .t-rns-journey-caption{grid-column:1;grid-row:1;align-items:end}
#tacticalOpsRoot .t-rns-journey-emblem{width:58px;height:58px;border:2px solid var(--chapter-tone);border-radius:50%;background:radial-gradient(circle,#263944,#09131b 74%);color:var(--chapter-tone);position:relative;display:grid;place-items:center;justify-self:center;box-shadow:0 2px 5px #000a,inset 0 0 0 3px #09131b}
#tacticalOpsRoot .t-rns-journey-emblem>svg{width:27px;height:27px;stroke-width:1.8}
#tacticalOpsRoot .t-rns-journey-emblem>small{position:absolute;bottom:-7px;font-size:10px;font-weight:850;color:#eee7d7;background:#111e28;border:1px solid #97754b;padding:0 5px;line-height:16px;border-radius:2px}
#tacticalOpsRoot .t-rns-journey-sigil{position:absolute;top:-4px;right:-4px;width:19px;height:19px;display:none;align-items:center;justify-content:center;background:#111e28;border:1px solid currentColor;color:inherit;border-radius:50%}
#tacticalOpsRoot .t-rns-journey-sigil svg{width:12px;height:12px}
#tacticalOpsRoot .t-rns-journey-sigil:not(:empty){display:flex}
#tacticalOpsRoot .t-rns-journey-caption{align-self:center;display:flex;flex-direction:column;gap:3px;min-width:0;max-width:100%;background:linear-gradient(90deg,#09131bf2,#09131bbb);padding:7px 8px;border-top:1px solid #97754b66;border-bottom:1px solid #09131b;text-shadow:0 1px 2px #000}
#tacticalOpsRoot .t-rns-journey-stop.is-even .t-rns-journey-caption{background:linear-gradient(270deg,#09131bf2,#09131bbb)}
#tacticalOpsRoot .t-rns-journey-caption>strong{font-size:clamp(15px,4.5vw,21px);line-height:1.05;color:#eee7d7;overflow-wrap:normal;word-break:normal}
#tacticalOpsRoot .t-rns-journey-range{font-size:10px;text-transform:uppercase;letter-spacing:.07em;color:#aab9c0;font-weight:700}
#tacticalOpsRoot .t-rns-journey-state{font-size:11px;color:#91dbe1;font-weight:750;line-height:1.2}
#tacticalOpsRoot .t-rns-journey-best{font-size:10px;color:#f0c676;line-height:1.22}
#tacticalOpsRoot .t-rns-journey-node.is-locked{cursor:default;opacity:1}
#tacticalOpsRoot .t-rns-journey-node.is-locked .t-rns-journey-emblem{border-color:#7e898e;background:#111e28ed;color:#aab9c0;box-shadow:none}
#tacticalOpsRoot .t-rns-journey-node.is-locked .t-rns-journey-state,#tacticalOpsRoot .t-rns-journey-node.is-locked .t-rns-journey-caption>strong{color:#bac5c8}
#tacticalOpsRoot .t-rns-journey-node.is-selected .t-rns-journey-emblem{border-color:#f0c676;color:#f0c676;box-shadow:0 0 0 3px #97754b88,0 2px 8px #000}
#tacticalOpsRoot .t-rns-journey-node.is-selected .t-rns-journey-caption{border-top-color:#f0c676}
#tacticalOpsRoot .t-rns-journey-node.is-selected .t-rns-journey-caption>strong{color:#f0c676}
#tacticalOpsRoot .t-rns-journey-node:focus-visible{outline:2px solid #79dbe1;outline-offset:-2px}
#tacticalOpsRoot .t-rns-journey-snapshot{display:grid;grid-template-columns:minmax(0,1fr) 108px;gap:10px;align-items:center;margin:9px 10px 0;padding:8px 0;border-top:1px solid #97754b66;min-width:0}
#tacticalOpsRoot .t-rns-journey-snapshot h4{font-size:17px;color:#eee7d7;margin:2px 0}
#tacticalOpsRoot .t-rns-journey-snapshot p{font-size:11px;color:#aab9c0;line-height:1.3;margin:0}
#tacticalOpsRoot .t-rns-journey-snapshot small{font-size:10px;color:#f0c676}
#tacticalOpsRoot .t-rns-journey-map{width:100%;max-height:77px;color:#79dbe1;padding:6px;background:#09131b;border:1px solid #3e4b4e}
#tacticalOpsRoot .t-rns-training-hub{background:#111e28;padding:0 12px 10px;border:0;border-top:1px solid #97754b;box-shadow:none}
#tacticalOpsRoot .t-rns-training-hub>summary{min-height:56px;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 0;cursor:pointer}
#tacticalOpsRoot .t-rns-training-hub>summary::marker{content:""}
#tacticalOpsRoot .t-rns-training-hub>summary::after{content:"+";font-size:20px;color:#f0c676}
#tacticalOpsRoot .t-rns-training-hub[open]>summary::after{content:"−"}
#tacticalOpsRoot .t-rns-training-title{display:flex;align-items:center;gap:8px}
#tacticalOpsRoot .t-rns-training-title svg{color:#f0c676;width:23px;height:23px;flex:none}
#tacticalOpsRoot .t-rns-training-title strong{display:block;font-size:17px;color:#eee7d7}
#tacticalOpsRoot .t-rns-training-title small{font-size:11px;color:#aab9c0}
#tacticalOpsRoot .t-rns-training-group{padding:10px 0;border-top:1px solid #3e4b4e;display:grid;gap:5px;min-width:0}
#tacticalOpsRoot .t-rns-training-group h4{font-size:15px;color:#eee7d7;margin:0}
#tacticalOpsRoot .t-rns-training-group p{font-size:12px;color:#aab9c0;line-height:1.35;margin:0 0 3px}
#tacticalOpsRoot .t-rns-training-choices{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;min-width:0}
#tacticalOpsRoot .t-rns-training-choices>.t-btn{font-size:11px;letter-spacing:.035em;line-height:1.2;padding:8px 5px;min-width:0}
#tacticalOpsRoot .t-rns-training-choices>.t-btn:only-child{grid-column:1/-1}
#tacticalOpsRoot .t-rns-classic-exercises{border-top:1px solid #3e4b4e;margin-top:2px;background:none;padding:0;box-shadow:none}
#tacticalOpsRoot .t-rns-classic-exercises>summary{min-height:44px;color:#aab9c0;padding:10px 0;cursor:pointer;font-size:13px}
@media(max-width:359px){#tacticalOpsRoot .t-rns-journey-emblem{width:51px;height:51px}#tacticalOpsRoot .t-rns-journey-emblem>svg{width:23px;height:23px}#tacticalOpsRoot .t-rns-journey-node{height:106px;padding:3px}#tacticalOpsRoot .t-rns-journey-caption{padding:6px}#tacticalOpsRoot .t-rns-journey-caption>strong{font-size:15px}#tacticalOpsRoot .t-rns-journey-snapshot{grid-template-columns:minmax(0,1fr) 86px}}
`;
