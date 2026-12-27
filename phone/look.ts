// 「[Opus 5.6] The look of a phone (phone.ts), whole and in one place. It stands in a root of its own, so no style of a page reaches it,」
// 「[Opus 5.6] and nothing here reaches elements without it. Its text and its gaps are from the phone's sets (sizes.ts), and nothing else.」

import { PHONE_GAPS as GAP, PHONE_INSETS as INSET, PHONE_TEXT as TEXT } from './sizes';

export const PHONE_LOOK: string = `
:host{color-scheme:dark;--ink:#fff;--soft:#bdbdbd;--edge:#8a8a8a;--hour:#808080;--isl:#0c0c0c;
  --text-xs:${TEXT.xs}px;--text-sm:${TEXT.sm}px;--text-md:${TEXT.md}px;--text-field:${TEXT.field}px;
  --line-gap:${GAP.line}px;--near:${GAP.near}px;--column:${GAP.column}px;--side:${GAP.side}px;--between:${GAP.between}px;--group:${GAP.group}px;
  --out:${INSET.out}px;--in:${INSET.in}px;--tall:${INSET.tall}px;
  --mono:ui-monospace,"SF Mono",SFMono-Regular,Menlo,Consolas,monospace;
  display:block;box-sizing:border-box;width:393px;height:836px;max-width:100%;max-height:100%;padding:23px 0 0!important;overflow-x:hidden;overflow-y:auto;background:#000}
*{box-sizing:border-box;min-width:0}
.phone{all:initial;-webkit-locale:"en";display:block;color-scheme:dark;padding:0 var(--out) 40px;color:var(--ink);font:var(--text-md)/1.35 var(--mono)}
button,input{font:inherit;color:inherit}
button{cursor:pointer;background:none;border:0;padding:0;text-align:left}
button:focus-visible,label:focus-within{outline:1.5px solid var(--ink);outline-offset:-4px;border-radius:10px}
.num{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
h2{margin:var(--group) 0 var(--near);padding:0 var(--in);font-size:var(--text-md);font-weight:400}
h2:first-child{margin-top:0}
.source{border:.5px solid var(--edge);border-radius:36px;background:var(--isl);overflow:hidden}
.source + .source{margin-top:var(--between)}
[data-fold=more] > div{padding-top:var(--between)}
.row,.four,.why,.set{border-top:.5px solid var(--edge)}
button.set{border-top:0}
.fold{overflow:hidden}
.head,.name,.one,button.set{transition:background .35s ease-out}
.head:active,.name:active,.one:active,button.set:active{background:#2a2a2a;transition-duration:0s}
.four button{transition:background .35s ease-out}
.four button:active{transition-duration:0s}
.name{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:var(--line-gap) var(--side);width:100%;padding:14px var(--in) 12px}
.name span:nth-child(n+3){color:var(--soft)}
.wasted{position:relative}
.wasted::before{content:"";position:absolute;inset:8px 8px 8px 37.5%;border-radius:3px 28px 3px 3px;background:var(--elements-phone-expired,#fff)}
.wasted span.num{position:relative;color:var(--elements-phone-on-expired,#000)}
.head{display:grid;grid-template-columns:3fr 3fr 2fr;align-items:center;width:100%;height:var(--tall)}
.head > :first-child{padding-left:var(--in)}
.head > :last-child{padding-right:var(--in)}
.head svg{display:block;width:100%;height:24px}
.hr{stroke:var(--hour);stroke-width:.75;vector-effect:non-scaling-stroke}
.ln{fill:none;stroke:var(--ink);stroke-width:1.5;stroke-linejoin:round;vector-effect:non-scaling-stroke}
.off .head{color:var(--soft)}
.why{padding:7px 0}
.one{display:grid;grid-template-columns:minmax(0,1fr) 5ch;gap:var(--column);align-items:baseline;width:100%;padding:6px var(--in);color:var(--soft);overflow-wrap:anywhere}
.whole{margin:0;padding:0 var(--in) 6px;font-size:var(--text-sm);color:var(--soft);overflow-wrap:anywhere}
.four{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));height:var(--tall)}
.four > *{display:flex;align-items:center;justify-content:center}
.four .a{grid-column:1;border-right:.5px solid var(--edge)}
.four .bc{grid-column:2 / span 2}
.four .to-the-end{grid-column:2 / span 3}
.four .d{grid-column:4;border-left:.5px solid var(--edge)}
.sk{width:18px;height:18px;fill:none;stroke:var(--ink);stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
.four button:active{background:#2c2c2c}
.value{display:flex;align-items:center;gap:var(--near);height:var(--tall);white-space:nowrap}
.value input{padding:0;border:0;outline:0;background:none;text-align:right;font-size:var(--text-field);font-variant-numeric:tabular-nums}
.source.line{border-radius:22px}
button.more{display:block;width:100%;height:var(--tall);text-align:center;color:#8f8f8f}
.soft{color:var(--soft)}
.graph{position:relative}
.graph svg{position:relative;z-index:1}
.graph::before,.graph::after{content:"";position:absolute;inset:-1px 0;border-radius:3px;transition:opacity .35s ease-out,background .35s ease-out}
.graph::before{background:#262626}
.graph::after{opacity:0}
.hit > .head .graph{--hour:rgba(255,255,255,.45)}
.hit > .head .graph::before{background:var(--elements-phone-hit,#ffffff4d)}
.hit > .head .graph::after{background:repeating-linear-gradient(135deg,var(--elements-phone-hit,#ffffff4d) 0 8px,var(--elements-phone-hit-stripe,#ffffff33) 8px 16px)}
.hit > .head[aria-expanded=true] .graph::after{opacity:1}
.held > .head .graph{--ink:#000;--hour:rgba(0,0,0,.4)}
.held > .head .graph::before{background:var(--elements-phone-held,#fff)}
.held > .head .graph::after{opacity:1;background:repeating-linear-gradient(135deg,var(--elements-phone-held,#fff) 0 8px,var(--elements-phone-held-stripe,#d9d9d9) 8px 16px)}
.graph.week{height:6px;border-radius:3px;overflow:hidden;background:var(--line)}
.graph.week::before{content:none}
.graph.week::after{inset:0}
.limit{display:flex;justify-content:space-between;gap:var(--side);padding:2px var(--in) 12px;color:var(--soft)}
button.set{width:100%}
.set{display:flex;align-items:center;justify-content:space-between;height:var(--tall);padding:0 var(--in)}
.logins{border-top:.5px solid var(--edge)}
.source > .logins:first-child{border-top:0}
.stamp{height:26px;padding:0 8px;border-radius:3px;line-height:26px;white-space:nowrap}
.who{display:grid;grid-template-columns:3fr 1fr;align-items:center;min-height:var(--tall);border-top:.5px solid var(--edge)}
.who > div{padding:0 10px 0 var(--in);font-size:var(--text-xs);overflow-wrap:anywhere}
.who > div > span{display:block}
.who > div > span + span{color:var(--soft)}
.who > button{align-self:stretch;text-align:center}
.who > button:active{background:#2c2c2c}
.expired{background:var(--elements-phone-expired,#fff);color:var(--elements-phone-on-expired,#000)}
.expiring{background:var(--elements-phone-expiring,#fff);color:var(--elements-phone-on-expiring,#000)}
.valid{background:var(--elements-phone-valid,#fff);color:var(--elements-phone-on-valid,#000)}
.set a{flex:none;color:inherit}
.fold[inert]{height:0}
.head:has(> .long){height:auto;min-height:var(--tall);padding:6px 0}
.long{overflow-wrap:anywhere}
.one{grid-template-columns:minmax(0,1fr) var(--num,5ch)}
.whole{white-space:pre-wrap}
.said{margin:0;padding:8px var(--in);font-size:var(--text-sm);color:var(--soft);overflow-wrap:anywhere}
.hit .more,.held .more{color:var(--soft)}
.deep > .head > :first-child{padding-left:calc(var(--in) + 16px)}
.busy{opacity:.55}
`;
