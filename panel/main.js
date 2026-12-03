"use strict";(()=>{var le="openchamber.sdk";var q=class extends Error{code;constructor(n,o){super(o),this.name="BridgeError",this.code=n}},Ke=()=>{if(window.parent===window)return{whenReady:Promise.resolve({directory:null,standalone:!0}),serviceRequest:async m=>{let d=new URL(m.path,window.location.href);for(let[b,x]of Object.entries(m.query??{}))d.searchParams.set(b,x);let y;try{y=await fetch(d.toString(),{method:m.method,headers:m.body===void 0?void 0:{"content-type":"application/json"},body:m.body})}catch(b){throw new q("NETWORK",b instanceof Error?b.message:String(b))}return{status:y.status,body:await y.text()}}};let n=window.parent,o=new Map,r={value:0},a=null,s=new Promise(m=>{a=m}),w=m=>{if(m.source!==n)return;let d=m.data;if(!d||typeof d!="object"||d.channel!==le||d.v!==1)return;if(d.type==="ready"){a?.({directory:typeof d.payload?.directory=="string"?d.payload.directory:null,standalone:!1}),a=null;return}if(d.type==="directory"&&a||d.type!=="result")return;let y=o.get(String(d.id));if(y){if(o.delete(String(d.id)),clearTimeout(y.timer),d.ok===!0){let b=d.payload;if(!b||typeof b!="object"||!Number.isInteger(b.status)||typeof b.body!="string"){y.reject(new q("HOST_REJECTED","Host service request result was malformed."));return}y.resolve(b);return}y.reject(new q(typeof d.code=="string"&&d.code?d.code:"HOST_ERROR",typeof d.error=="string"?d.error:"Host request failed."))}};return window.addEventListener("message",w),n.postMessage({channel:le,v:1,type:"hello"},"*"),{whenReady:s,serviceRequest:m=>new Promise((d,y)=>{let b=`oc-${r.value+=1}`,x=setTimeout(()=>{o.delete(b),y(new q("HOST_TIMEOUT","Der Dienst hat nicht rechtzeitig geantwortet."))},45e3);o.set(b,{resolve:d,reject:y,timer:x}),n.postMessage({channel:le,v:1,type:"service-request",id:b,payload:m},"*")})}},pe=e=>{if(typeof e!="string"||!e.trim())return null;let n=e.indexOf("#");return n>0?{model:e.slice(0,n),variant:e.slice(n+1)}:{model:e,variant:null}},Ge=e=>{try{return JSON.parse(e)}catch{return null}},O=e=>e instanceof q?`${e.code}: ${e.message}`:e instanceof Error?e.message:String(e),Ue=e=>{let n=[];for(let o of e){let r=o.tiers&&typeof o.tiers=="object"?o.tiers:null,a=o.overlays&&typeof o.overlays=="object"?o.overlays:null;if(r)for(let s of Object.keys(r)){let w=(r[s]??[])[0];typeof w=="string"&&n.push({id:`${o.persona}-${s}`,model:w})}else if(a)for(let s of Object.keys(a)){let w=(a[s]??[])[0];typeof w=="string"&&n.push({id:`${o.persona}-${s}`,model:w})}else if(o.default?.length){let s=o.default[0];typeof s=="string"&&n.push({id:o.persona,model:s})}}return n},Je=e=>{let n=[];if(e.default?.length&&n.push({label:null,rungs:e.default.map(pe).filter(o=>o!==null)}),e.tiers)for(let[o,r]of Object.entries(e.tiers))n.push({label:o,rungs:(r??[]).map(pe).filter(a=>a!==null)});if(e.overlays)for(let[o,r]of Object.entries(e.overlays))n.push({label:o,rungs:(r??[]).map(pe).filter(a=>a!==null)});return n},t=(e,n="",o="")=>{let r=document.createElement(e);return n&&(r.className=n),o&&(r.textContent=o),r},Te=e=>{let n=typeof e=="number"&&Number.isFinite(e)?e:null;return n===null?"\u2013":`${Math.round(n*100)} %`},Ze=e=>{let n=e.lastIndexOf("/");return n>0?e.slice(n+1):e},be=(e,n=400)=>{let o=e.trim();return o.length>n?`\u2026${o.slice(-n)}`:o},$=e=>e.toLocaleString("de-DE"),Ye=`
.omoc {
  /* Fallbacks when the host injects no theme variables; the --oc-* values win. */
  --_f-fg: var(--oc-fg, #e4e4e2);
  --_f-muted: var(--oc-muted, #9a9a9a);
  --_f-card: var(--oc-card, rgba(127,127,127,.07));
  --_f-hover: var(--oc-hover, rgba(127,127,127,.14));
  --_f-border: var(--oc-border, rgba(127,127,127,.28));
  --_f-primary: var(--oc-primary, #4f7cf0);
  --_f-primary-foreground: var(--oc-primary-foreground, #ffffff);
  --_f-success: var(--oc-success, #35b264);
  --_f-warning: var(--oc-warning, #d99a08);
  --_f-destructive: var(--oc-destructive, #e5484d);
  --_f-info: var(--oc-info, #4f7cf0);
  --_f-mono: var(--oc-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  --_f-radius: var(--oc-radius, 8px);
 display:flex; flex-direction:column; gap:8px; padding:10px 12px 14px; min-width:0; color:var(--_f-fg); }
.omoc * { box-sizing:border-box; }
.omoc button { font:inherit; color:inherit; }
.omoc :focus-visible { outline:none; box-shadow:0 0 0 2px var(--_f-focus); }
.omoc-code { font-family:var(--_f-mono); }

.omoc-head { display:flex; flex-direction:column; gap:6px; }
.omoc-title { margin:0; font-size:13px; font-weight:600; letter-spacing:.01em; }
.omoc-fields { display:grid; grid-template-columns:1fr 1fr; gap:6px; min-width:0; }
.omoc-field { display:flex; flex-direction:column; gap:3px; min-width:0; }
.omoc-field > span { font-size:10px; text-transform:uppercase; letter-spacing:.06em; color:var(--_f-muted); }
.omoc-input {
  width:100%; min-width:0; padding:4px 7px; font-size:11px;
  color:var(--_f-fg); background:var(--_f-hover);
  border:1px solid var(--_f-border); border-radius:var(--_f-radius);
}
.omoc-input::placeholder { color:var(--_f-muted); }
.omoc-input:disabled { opacity:.55; }
@media (max-width: 460px) { .omoc-fields { grid-template-columns:1fr; } }
@media (max-width: 460px) {
  .omoc-stats { grid-template-columns:1fr 1fr; }
  .omoc-weight-stat { grid-column:1 / -1; }
}

.omoc-banner {
  display:flex; gap:8px; align-items:flex-start; padding:8px 10px; border-radius:var(--_f-radius);
  border:1px solid var(--_f-border); font-size:12px; line-height:1.45;
}
.omoc-banner-body { flex:1 1 auto; min-width:0; }
.omoc-banner-title { font-weight:600; }
.omoc-banner-text { color:var(--_f-muted); overflow-wrap:anywhere; white-space:pre-wrap; }
.omoc-banner-close {
  flex:none; border:0; background:transparent; cursor:pointer; padding:0 2px;
  color:var(--_f-muted); font-size:13px; line-height:1;
}
.omoc-banner-close:hover { color:var(--_f-fg); }
.omoc-banner-action {
  flex:none; margin-top:6px; padding:3px 9px; font-size:11px; cursor:pointer;
  border:1px solid var(--_f-border); border-radius:6px;
  background:transparent; color:var(--_f-fg);
}
.omoc-banner-action:hover { background:var(--_f-hover); }
.omoc-banner.is-success { border-color:var(--_f-success); }
.omoc-banner.is-warning { border-color:var(--_f-warning); }
.omoc-banner.is-error { border-color:var(--_f-destructive); }
.omoc-banner.is-info { border-color:var(--_f-info); }
.omoc-banner.is-success > .omoc-banner-title, .omoc-banner.is-success .omoc-glyph { color:var(--_f-success); }
.omoc-banner.is-warning > .omoc-banner-title, .omoc-banner.is-warning .omoc-glyph { color:var(--_f-warning); }
.omoc-banner.is-error > .omoc-banner-title, .omoc-banner.is-error .omoc-glyph { color:var(--_f-destructive); }
.omoc-banner.is-info > .omoc-banner-title, .omoc-banner.is-info .omoc-glyph { color:var(--_f-info); }
.omoc-glyph { flex:none; font-weight:700; }
.omoc-glyph.is-success { color:var(--_f-success); }
.omoc-banner .omoc-code { font-size:11px; }

.omoc-packbanner:empty { display:none; }
.omoc-banner-action.is-primary {
  background:var(--_f-primary); color:var(--_f-primary-foreground);
  border-color:transparent; font-weight:600;
}
.omoc-banner-action.is-primary:hover:not(:disabled) { background:var(--_f-primary); filter:brightness(1.08); }
.omoc-banner-action.is-primary:disabled { opacity:.55; cursor:default; }
.omoc-banner-action.is-busy { position:relative; color:transparent !important; }
.omoc-banner-action.is-busy.is-primary::after {
  content:''; position:absolute; inset:0; margin:auto; width:12px; height:12px;
  border:2px solid var(--_f-primary-foreground); border-right-color:transparent;
  border-radius:50%; animation:omoc-spin .7s linear infinite;
}
.omoc-banner-action.is-busy:not(.is-primary)::after {
  content:''; position:absolute; inset:0; margin:auto; width:10px; height:10px;
  border:2px solid var(--_f-muted); border-right-color:transparent;
  border-radius:50%; animation:omoc-spin .7s linear infinite;
}
.omoc-pack-ok { display:flex; gap:6px; align-items:center; font-size:11px; color:var(--_f-muted); }

.omoc-tabs { display:flex; gap:2px; border-bottom:1px solid var(--_f-border); }
.omoc-tab {
  appearance:none; border:0; background:transparent; cursor:pointer;
  padding:6px 10px 7px; font-size:12px; color:var(--_f-muted);
  border-bottom:2px solid transparent; margin-bottom:-1px;
}
.omoc-tab:hover { color:var(--_f-fg); }
.omoc-tab[aria-selected="true"] { color:var(--_f-fg); border-bottom-color:var(--_f-primary); font-weight:600; }
.omoc-tab .omoc-count { font-size:10px; color:var(--_f-muted); margin-left:3px; }

.omoc-pane { display:flex; flex-direction:column; gap:8px; min-width:0; }
.omoc-tabpane { display:flex; flex-direction:column; gap:8px; min-width:0; }

.omoc-toolbar { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
.omoc-btn {
  appearance:none; cursor:pointer; padding:5px 12px; font-size:12px; font-weight:600;
  border:1px solid transparent; border-radius:var(--_f-radius);
  background:var(--_f-primary); color:var(--_f-primary-foreground);
}
.omoc-btn:hover:not(:disabled) { filter:brightness(1.08); }
.omoc-btn:disabled { opacity:.55; cursor:default; }
.omoc-btn.is-busy { position:relative; color:transparent !important; }
.omoc-btn.is-busy::after {
  content:''; position:absolute; inset:0; margin:auto; width:12px; height:12px;
  border:2px solid var(--_f-primary-foreground); border-right-color:transparent;
  border-radius:50%; animation:omoc-spin .7s linear infinite;
}
@keyframes omoc-spin { to { transform:rotate(360deg); } }
.omoc-btn-ghost {
  appearance:none; cursor:pointer; padding:5px 9px; font-size:11px;
  border:1px solid var(--_f-border); border-radius:var(--_f-radius);
  background:transparent; color:var(--_f-muted);
}
.omoc-btn-ghost:hover:not(:disabled) { color:var(--_f-fg); background:var(--_f-hover); }
.omoc-btn-ghost:disabled { opacity:.55; cursor:default; }
.omoc-btn-ghost.is-busy { position:relative; color:transparent !important; }
.omoc-btn-ghost.is-busy::after {
  content:''; position:absolute; inset:0; margin:auto; width:10px; height:10px;
  border:2px solid var(--_f-muted); border-right-color:transparent;
  border-radius:50%; animation:omoc-spin .7s linear infinite;
}
.omoc-hint { font-size:11px; color:var(--_f-muted); }

.omoc-card {
  border:1px solid var(--_f-border); border-radius:var(--_f-radius);
  background:var(--_f-card); overflow:hidden;
}
.omoc-card-head {
  display:flex; align-items:baseline; gap:8px; padding:7px 10px;
  border-bottom:1px solid var(--_f-border);
}
.omoc-agent-name { font-weight:650; font-size:12.5px; }
.omoc-card-badges { margin-left:auto; display:flex; gap:4px; flex-wrap:wrap; justify-content:flex-end; }
.omoc-card-body { padding:8px 10px 10px; display:flex; flex-direction:column; gap:7px; }

.omoc-agent-file { color:var(--_f-muted); font-size:10px; }

.omoc-chain-group { display:flex; gap:6px; align-items:baseline; min-width:0; flex-wrap:wrap; }
.omoc-chain-label {
  flex:none; font-size:10px; text-transform:uppercase; letter-spacing:.06em;
  color:var(--_f-muted); min-width:52px;
}
.omoc-rungs { display:flex; gap:4px; flex-wrap:wrap; align-items:center; min-width:0; }
.omoc-rung { font-size:11px; overflow-wrap:anywhere; }
.omoc-rung.is-primary { font-weight:700; color:var(--_f-fg); }
.omoc-rung.is-fallback { color:var(--_f-muted); }
.omoc-rung.is-fallback::after { content:'Fallback'; font-size:9px; margin-left:3px; opacity:.75; }
.omoc-arrow { color:var(--_f-muted); font-size:10px; }
.omoc-rung.is-empty { color:var(--_f-muted); font-style:italic; }

.omoc-model-row { display:flex; align-items:center; gap:8px; min-width:0; flex-wrap:wrap; }
.omoc-model-label {
  flex:none; font-size:10px; text-transform:uppercase; letter-spacing:.06em;
  color:var(--_f-muted);
}
.omoc-model-value {
  font-family:var(--_f-mono); font-size:12.5px; font-weight:650;
  overflow-wrap:anywhere; min-width:0;
}
.omoc-model-value.is-missing { font-weight:400; color:var(--_f-muted); font-style:italic; }
.omoc-pencil {
  flex:none; appearance:none; cursor:pointer; padding:2px 7px; font-size:11px;
  border:1px solid var(--_f-border); border-radius:6px;
  background:transparent; color:var(--_f-muted);
}
.omoc-pencil:hover:not(:disabled) { color:var(--_f-fg); background:var(--_f-hover); }
.omoc-pencil:disabled { opacity:.55; cursor:default; }
.omoc-model-edit { display:flex; gap:5px; align-items:center; width:100%; min-width:0; flex-wrap:wrap; }
.omoc-model-edit .omoc-input { flex:1 1 200px; font-family:var(--_f-mono); }
.omoc-model-hint { font-size:10.5px; color:var(--_f-muted); overflow-wrap:anywhere; }

.omoc-details { border:0; padding:0; margin:0; }
.omoc-details > summary {
  cursor:pointer; font-size:10.5px; color:var(--_f-muted); user-select:none;
}
.omoc-details > summary:hover { color:var(--_f-fg); }
.omoc-doc {
  margin:6px 0 0; padding:7px 8px; font-size:10.5px; line-height:1.5; white-space:pre-wrap;
  overflow-wrap:anywhere; color:var(--_f-muted);
  background:var(--_f-hover); border-radius:6px; max-height:180px; overflow-y:auto;
}

.omoc-body-editor { display:flex; flex-direction:column; gap:6px; margin-top:6px; }
.omoc-textarea {
  width:100%; min-height:230px; resize:vertical; padding:8px 9px;
  font-family:var(--_f-mono); font-size:11px; line-height:1.55;
  color:var(--_f-fg); background:var(--_f-hover);
  border:1px solid var(--_f-border); border-radius:var(--_f-radius);
}
.omoc-textarea:disabled { opacity:.55; }
.omoc-textarea::placeholder { color:var(--_f-muted); }
.omoc-body-actions { display:flex; gap:6px; align-items:center; flex-wrap:wrap; }
.omoc-charcount { font-size:10px; color:var(--_f-muted); font-variant-numeric:tabular-nums; }
.omoc-ref-chain { display:flex; flex-direction:column; gap:5px; padding:7px 8px; background:var(--_f-hover); border-radius:6px; }
.omoc-ref-persona { font-size:11px; font-weight:650; }

.omoc-badge {
  flex:none; display:inline-block; padding:1px 6px 2px; font-size:9.5px; font-weight:650;
  letter-spacing:.03em; border-radius:999px; border:1px solid var(--_f-border);
  color:var(--_f-muted); white-space:nowrap;
}
.omoc-badge.is-success { border-color:var(--_f-success); color:var(--_f-success); }
.omoc-badge.is-warning { border-color:var(--_f-warning); color:var(--_f-warning); }
.omoc-badge.is-error { border-color:var(--_f-destructive); color:var(--_f-destructive); }
.omoc-badge.is-info { border-color:var(--_f-info); color:var(--_f-info); }

.omoc-skeleton { display:flex; flex-direction:column; gap:8px; }
.omoc-skeleton-item {
  height:64px; border-radius:var(--_f-radius);
  background:var(--_f-hover);
  animation:omoc-pulse 1.3s ease-in-out infinite;
}
.omoc-skeleton-item:nth-child(2) { animation-delay:.15s; }
.omoc-skeleton-item:nth-child(3) { animation-delay:.3s; }
@keyframes omoc-pulse { 0%,100% { opacity:.55; } 50% { opacity:1; } }

.omoc-stats { display:grid; grid-template-columns:repeat(3, 1fr); gap:6px; }
.omoc-stat {
  padding:8px 10px; border:1px solid var(--_f-border);
  border-radius:var(--_f-radius); background:var(--_f-card); min-width:0;
}
.omoc-stat-value { font-size:17px; font-weight:700; font-variant-numeric:tabular-nums; }
.omoc-stat-label { font-size:10px; text-transform:uppercase; letter-spacing:.06em; color:var(--_f-muted); margin-top:2px; }
.omoc-weights { display:flex; gap:4px; flex-wrap:wrap; align-items:center; }
.omoc-weights > span { font-size:10.5px; color:var(--_f-muted); }
.omoc-chips { display:flex; gap:5px; flex-wrap:wrap; }

.omoc-table-wrap { overflow-x:auto; border:1px solid var(--_f-border); border-radius:var(--_f-radius); }
.omoc-table { width:100%; border-collapse:collapse; font-size:11.5px; min-width:520px; }
.omoc-table th {
  text-align:left; font-size:9.5px; text-transform:uppercase; letter-spacing:.06em;
  color:var(--_f-muted); font-weight:600; padding:6px 9px;
  border-bottom:1px solid var(--_f-border); white-space:nowrap;
}
.omoc-table td { padding:5px 9px; border-bottom:1px solid var(--_f-border); vertical-align:top; }
.omoc-table tr:last-child > td { border-bottom:0; }
.omoc-table .omoc-id { font-size:11px; white-space:nowrap; }
.omoc-table .omoc-cat { color:var(--_f-muted); white-space:nowrap; }
.omoc-mini { display:flex; gap:3px; flex-wrap:wrap; }
.omoc-judge { font-size:10.5px; color:var(--_f-muted); white-space:nowrap; }

.omoc-command {
  display:block; padding:7px 9px; font-size:10.5px; line-height:1.5; overflow-wrap:anywhere;
  background:var(--_f-hover); border-radius:6px;
  user-select:all; color:var(--_f-fg);
}

@media (prefers-color-scheme: light) {
  .omoc {
    --_f-fg: var(--oc-fg, #1a1c22);
    --_f-muted: var(--oc-muted, #61646b);
    --_f-card: var(--oc-card, #ffffff);
    --_f-hover: var(--oc-hover, #eceef1);
    --_f-border: var(--oc-border, #d6d9df);
    --_f-primary: var(--oc-primary, #3b63d8);
    --_f-primary-foreground: var(--oc-primary-foreground, #ffffff);
    --_f-success: var(--oc-success, #1b7f47);
    --_f-warning: var(--oc-warning, #a36508);
    --_f-destructive: var(--oc-destructive, #cd3439);
    --_f-info: var(--oc-info, #3b63d8);
  }
}
`,ie="omoc.projectDir",Se="omoc.packDir",ye="/home/dev/coding/omoc-testing",ve="/home/dev/coding/openchamber-orchestration",U=1e5,Me=document.querySelector("#app");if(!Me)throw new Error("missing #app");var Le=Ke(),Z=(()=>{let e=new Map,n=!1;try{let o="__omoc_probe";window.localStorage.setItem(o,"1"),window.localStorage.removeItem(o),n=!0}catch{n=!1}return{get(o){if(n)try{return window.localStorage.getItem(o)}catch{}return e.get(o)??null},set(o,r){if(n)try{window.localStorage.setItem(o,r);return}catch{}e.set(o,r)}}})(),v=Z.get(ie)??ye,Y=Z.get(Se)??ve,k={kind:"connecting"},P={kind:"unloaded"},G="agents",H=null,ee=null,N=!1,ue=!1,_=null,ae=new Set,I=new Map,z=new Map,ne=new Set,W=new Set,oe=0,me=!1,fe=!1,ge=0,$e=()=>{ee&&(clearTimeout(ee),ee=null)},E=(e,n=0)=>{$e(),H=e,l(),!e.sticky&&n>0&&(ee=setTimeout(()=>{ee=null,H===e&&(H=null,l())},n))},Ce=()=>{$e(),H=null,l()},xe=()=>{I.clear(),z.clear(),ne.clear()},D=async(e,n,o={})=>{let r=await Le.serviceRequest({method:e,path:n,query:o.query,body:o.body===void 0?void 0:JSON.stringify(o.body)}),a=Ge(r.body);if(r.status>=400)throw new Error(typeof a?.error=="string"&&a.error||`Dienst antwortete mit HTTP ${r.status}`);if(!a||a.ok!==!0)throw new Error(typeof a?.error=="string"&&a.error?a.error:"Ung\xFCltige Antwort des Dienstes.");return a},ze=e=>{if(!e||typeof e!="object")return null;let n=e;return typeof n.id!="string"||typeof n.file!="string"?null:{id:n.id,file:n.file,model:typeof n.model=="string"&&n.model?n.model:null,inReference:n.inReference===!0,bodyLength:typeof n.bodyLength=="number"&&Number.isFinite(n.bodyLength)?n.bodyLength:0,customized:n.customized===!0,agentPackVersion:typeof n.agentPackVersion=="string"&&n.agentPackVersion?n.agentPackVersion:null,stale:n.stale===!0}},se=e=>({projectDir:typeof e.projectDir=="string"?e.projectDir:v,packInstalled:e.packInstalled===!0,generator:typeof e.generator=="string"?e.generator:null,chainsDoc:typeof e.chainsDoc=="string"?e.chainsDoc:null,chains:Array.isArray(e.chains)?e.chains:[],agents:(Array.isArray(e.agents)?e.agents:[]).map(ze).filter(n=>n!==null),reference:(Array.isArray(e.reference)?e.reference:[]).filter(n=>n&&typeof n.kind=="string"&&typeof n.agentId=="string"),bundledPackVersion:typeof e.bundledPackVersion=="string"&&e.bundledPackVersion?e.bundledPackVersion:null,installedPackVersion:typeof e.installedPackVersion=="string"&&e.installedPackVersion?e.installedPackVersion:null,packOutdated:e.packOutdated===!0}),Qe=async()=>se(await D("GET","/state",{query:{projectDir:v}})),We=async()=>{try{return await D("GET","/health"),!0}catch{return!1}},te=async()=>{if(me){fe=!0;return}me=!0;let e=++oe;try{let n=await Qe();if(e!==oe)return;k={kind:"ready",state:n},H&&H.sticky&&Ce(),l()}catch(n){if(e!==oe)return;let o=await We();if(e!==oe)return;k={kind:"failed",title:o?"Zustand konnte nicht geladen werden":"Dienst nicht erreichbar",detail:O(n)},l()}finally{me=!1,fe&&(fe=!1,te())}},he=async()=>{let e=++ge;P={kind:"loading"},l();try{let n=await D("GET","/report",{query:{projectDir:v,packDir:Y}});if(e!==ge)return;if(n.found===!0){let o=n.report;if(!o||typeof o!="object")throw new Error("Report enth\xE4lt keine verwertbaren Daten.");P={kind:"ready",report:o}}else P={kind:"none"};l()}catch(n){if(e!==ge)return;P={kind:"failed",detail:O(n)},l()}},Xe=()=>{v=j.value.trim()||ye,Y=B.value.trim()||ve,Z.set(ie,v),Z.set(Se,Y),_=null,ae.clear(),xe(),te(),P.kind!=="unloaded"&&he()},De=e=>{if(k.kind!=="ready")return;let n=k.state.agents,o=n.findIndex(r=>r.id===e.id);o===-1?n.push(e):n[o]=e},en=async e=>{if(!(z.has(e)||ne.has(e))){ne.add(e),l();try{let n=await D("GET","/agent-body",{query:{projectDir:v,agentId:e}});typeof n.body=="string"&&z.set(e,n.body)}catch(n){z.set(e,""),E({tone:"error",title:`Prompt von ${e} konnte nicht geladen werden`,detail:O(n)}),l();return}finally{ne.delete(e)}l()}},nn=async(e,n)=>{if(!W.has(e)){if(n.trim().length===0){E({tone:"error",title:"Prompt ist leer",detail:"Der Prompt-Text darf nicht leer sein."});return}if(n.length>U){E({tone:"error",title:"Prompt zu lang",detail:`${$(n.length)} Zeichen \u2014 erlaubt sind ${$(U)}.`});return}W.add(e),I.set(e,n),l();try{let o=await D("POST","/set-agent-body",{body:{projectDir:v,agentId:e,body:n}});W.delete(e),z.set(e,n),I.delete(e);let r=k.kind==="ready"?k.state.agents.find(a=>a.id===e):void 0;r&&De({...r,bodyLength:typeof o.bodyLength=="number"?o.bodyLength:n.length,customized:!0}),E({tone:"success",title:`Prompt von ${e} gespeichert`},4e3),l()}catch(o){W.delete(e),E({tone:"error",title:`Prompt von ${e} konnte nicht gespeichert werden`,detail:O(o)}),l()}}},Ae=async(e,n)=>{if(_?.busy)return;let o=n.trim();if(!/^[\w.-]+\/[\w.-]+(#\w+)?$/.test(o)){E({tone:"error",title:"Ung\xFCltiges Modell",detail:"Format: provider/model[#variant], z. B. opencode-go/glm-5.3-flash#high"});return}_={id:e,value:o,busy:!0},l();try{let a=await D("POST","/set-agent-model",{body:{projectDir:v,agentId:e,model:o}}),s=ze(a.agent);if(!s)throw new Error("Der Dienst lieferte keinen aktualisierten Agenten.");De(s),_=null,E({tone:"success",title:`Modell von ${e} gespeichert`,detail:o},4e3),l()}catch(a){_=null,E({tone:"error",title:`Modell von ${e} konnte nicht gespeichert werden`,detail:O(a)}),l()}},tn=async()=>{if(!N){N=!0,l();try{let e=await D("POST","/regenerate",{body:{projectDir:v}}),n=e.output??{},o=typeof n.stderr=="string"?n.stderr:"",r=typeof n.code=="number"?n.code:0;k={kind:"ready",state:se(e)};let a=k.state,s=r!==0||o.trim().length>0;E({tone:s?"warning":"success",title:s?"Generierung beendet, mit Ausgabe":"Fehlende Agents erzeugt",detail:[`${a.agents.length} Agenten \xB7 ${a.reference.length} Referenz-Hinweis${a.reference.length===1?"":"e"}`,o.trim()?`stderr: ${be(o)}`:""].filter(Boolean).join(`
`)||void 0},12e3),l()}catch(e){E({tone:"error",title:"Generierung fehlgeschlagen",detail:O(e)})}finally{N=!1,l()}}},A=null,je=e=>{let n=e.output??{},o=Array.isArray(n.steps)?n.steps.filter(m=>typeof m=="string"):[],r=typeof n.stdout=="string"?n.stdout:"",a=typeof n.stderr=="string"?n.stderr:"",s=typeof n.code=="number"?n.code:0,w=[o.join(" \xB7 "),r.trim()?be(r,240):""];return(a.trim()||s!==0)&&w.push(`stderr: ${be(a)}`),w.filter(Boolean).join(`
`)||void 0},on=async()=>{if(!A){A="activate",l();try{let e=await D("POST","/activate",{body:{projectDir:v}});k={kind:"ready",state:se(e)},xe(),E({tone:"success",title:"Pack aktiviert",detail:je(e)},1e4),l()}catch(e){E({tone:"error",title:"Aktivierung fehlgeschlagen",detail:O(e)})}finally{A=null,l()}}},He=async()=>{if(!A){A="update",l();try{let e=await D("POST","/update-pack",{body:{projectDir:v}});k={kind:"ready",state:se(e)},xe(),E({tone:"success",title:"Pack aktualisiert",detail:je(e)},1e4),l()}catch(e){E({tone:"error",title:"Aktualisierung fehlgeschlagen",detail:O(e)})}finally{A=null,l()}}},C=(e,n,o)=>{let r=t("span",`omoc-badge${e==="neutral"?"":` is-${e}`}`,n);return o&&(r.title=o),r},rn=e=>{let n=t("div",`omoc-banner is-${e.tone}`);n.setAttribute("role","status"),n.append(t("span","omoc-glyph",e.tone==="success"?"\u2713":e.tone==="error"?"\xD7":e.tone==="warning"?"!":"i"));let o=t("div","omoc-banner-body");if(o.append(t("div","omoc-banner-title",e.title)),e.detail){let a=t("div","omoc-banner-text",e.detail);o.append(a)}if(n.append(o),e.action){let a=t("button","omoc-banner-action",e.action.label);a.type="button",a.addEventListener("click",e.action.onClick),n.append(a)}let r=t("button","omoc-banner-close","\xD7");return r.type="button",r.setAttribute("aria-label","Hinweis schlie\xDFen"),r.addEventListener("click",Ce),n.append(r),n},an=e=>{let n=e.bundledPackVersion;if(!e.installedPackVersion){let r=t("div","omoc-banner is-info");r.setAttribute("role","status"),r.append(t("span","omoc-glyph","i"));let a=t("div","omoc-banner-body");a.append(t("div","omoc-banner-title","Pack nicht installiert")),a.append(t("div","omoc-banner-text",`In ${e.projectDir||v} ist oh-my-openchamber nicht installiert. Die Extension bringt das Pack mit (v${n??"?"}).`));let s=t("button",`omoc-banner-action is-primary${A==="activate"?" is-busy":""}`,"Pack aktivieren");return s.type="button",s.disabled=A!==null||!v.trim(),s.addEventListener("click",()=>void on()),a.append(s),r.append(a),r}if(e.packOutdated){let r=t("div","omoc-banner is-warning");r.setAttribute("role","status"),r.append(t("span","omoc-glyph","!"));let a=t("div","omoc-banner-body");a.append(t("div","omoc-banner-title",`Pack veraltet (installiert ${e.installedPackVersion} \u2192 verf\xFCgbar ${n??"?"})`)),a.append(t("div","omoc-banner-text","Aktualisieren \xFCberschreibt Pack-Ressourcen und frischt die Agent-Doctrine auf \u2014 Modelle, chains.json und <!-- custom:begin -->-Bl\xF6cke bleiben erhalten."));let s=t("button",`omoc-banner-action is-primary${A==="update"?" is-busy":""}`,"Pack aktualisieren");return s.type="button",s.disabled=A!==null||!v.trim(),s.addEventListener("click",()=>void He()),a.append(s),r.append(a),r}let o=t("div","omoc-pack-ok");return o.append(t("span","omoc-glyph is-success","\u2713"),t("span","",`oh-my-openchamber v${n??"?"} aktuell`)),o},sn=e=>{let n=t("div","omoc-chain-group");e.label&&n.append(t("span","omoc-chain-label",e.label));let o=t("span","omoc-rungs");return e.rungs.length===0&&o.append(t("span","omoc-rung is-empty","keine Rungs")),e.rungs.forEach((r,a)=>{a>0&&o.append(t("span","omoc-arrow","\u2192"));let s=r.variant?`${r.model}#${r.variant}`:r.model,w=t("span",a===0?"omoc-rung is-primary":"omoc-rung is-fallback",Ze(s));w.title=s,o.append(w)}),n.append(o),n},cn=(e,n,o)=>{let r=n.agents.find(u=>u.id===e)??null,a=o.has(e),s=e==="conductor",w=a&&!r,m=!a&&!s,d=t("div","omoc-card"),y=t("div","omoc-card-head"),b=t("span","omoc-agent-name");b.append(document.createTextNode(e)),r?.file&&b.append(t("span","omoc-agent-file",` ${r.file}`)),y.append(b);let x=t("span","omoc-card-badges");w?x.append(C("info","noch nicht erzeugt","Erwarteter Persona-Agent aus chains.json \u2014 die Datei existiert noch nicht.")):m&&x.append(C("info","custom","Nicht aus chains.json ableitbar \u2014 eigener Agent.")),r&&!s&&!r.inReference&&x.append(C("info","nicht dokumentiert","Modell ist in chains.json nicht dokumentiert (nur Referenz-Info).")),r?.customized&&x.append(C("neutral","angepasst","Datei nach der Pack-Installation ge\xE4ndert (mtime-Vergleich mit chains.json \u2014 Approximation).")),r?.stale&&x.append(C("warning","veraltet",`Agent-Version ${r.agentPackVersion??"?"} \u2260 Pack ${n.bundledPackVersion??"?"} \u2014 Doctrine-Inhalte via \u201EAgents aktualisieren\u201C auffrischen (Modell bleibt erhalten).`)),s&&x.append(C("neutral","Host","conductor.md wird vom Host verwaltet.")),x.childElementCount>0&&y.append(x),d.append(y);let p=t("div","omoc-card-body"),f=t("div","omoc-model-row");if(w){f.append(t("span","omoc-model-label","Modell (Referenz)"));let u=o.get(e)??"",g=t("span","omoc-model-value is-missing",u||"\u2014");g.title=`Erster Rung der Kette in chains.json: ${u}`,f.append(g),f.append(t("span","omoc-model-hint","Agentendatei fehlt \u2014 entsteht beim \u201EFehlende Agents erzeugen\u201C."))}else if(_&&_.id===e){let u=t("div","omoc-model-edit"),g=t("input","omoc-input omoc-code");g.type="text",g.value=_.value,g.spellcheck=!1,g.placeholder="provider/model[#variant]",g.setAttribute("aria-label",`Modell f\xFCr ${e}`),g.disabled=_.busy;let c=t("button",`omoc-btn${_.busy?" is-busy":""}`,"Speichern");c.type="button",c.disabled=_.busy;let i=t("button","omoc-btn-ghost","Abbrechen");i.type="button",i.disabled=_.busy,c.addEventListener("click",()=>void Ae(e,g.value)),g.addEventListener("keydown",h=>{h.key==="Enter"?(h.preventDefault(),Ae(e,g.value)):h.key==="Escape"&&(h.preventDefault(),_=null,l())}),i.addEventListener("click",()=>{_=null,l()}),u.append(g,c,i),f.append(u)}else if(r){f.append(t("span","omoc-model-label","Modell"));let u=r.model,g=t("span",`omoc-model-value${u?"":" is-missing"}`,u||"kein Modell gesetzt");u&&(g.title=u),f.append(g);let c=t("button","omoc-pencil","\u270E Modell");c.type="button",c.setAttribute("aria-label",`Modell von ${e} bearbeiten`),c.addEventListener("click",()=>{_={id:e,value:u??"",busy:!1},l()}),f.append(c),!r.inReference&&!s&&f.append(t("span","omoc-model-hint","Modell steht nicht in chains.json \u2014 erlaubt, nur ein Hinweis."))}if(p.append(f),r){let u=t("details","omoc-details");ae.has(e)&&(u.open=!0);let g=t("summary","",`Prompt bearbeiten \xB7 ${$(r.bodyLength)} Zeichen`);u.append(g);let c=t("div","omoc-body-editor"),i=t("textarea","omoc-textarea omoc-code");i.spellcheck=!1,i.maxLength=U,i.setAttribute("aria-label",`Prompt von ${e}`);let h=W.has(e),L=ne.has(e)&&!z.has(e);i.value=I.get(e)??z.get(e)??"",L&&(i.placeholder="Lade Prompt \u2026"),i.disabled=h,i.addEventListener("input",()=>{I.set(e,i.value),K.textContent=`${$(i.value.length)} / ${$(U)} Zeichen`});let V=t("div","omoc-body-actions"),R=t("button",`omoc-btn${h?" is-busy":""}`,"Prompt speichern");R.type="button",R.disabled=h;let S=t("button","omoc-btn-ghost","Verwerfen");S.type="button",S.disabled=h;let K=t("span","omoc-charcount",`${$(i.value.length)} / ${$(U)} Zeichen`);R.addEventListener("click",()=>void nn(e,i.value)),S.addEventListener("click",()=>{let Q=z.get(e)??"";I.delete(e),i.value=Q,K.textContent=`${$(Q.length)} / ${$(U)} Zeichen`}),V.append(R,S,K),c.append(i,V),u.append(c),u.addEventListener("toggle",()=>{u.open?(ae.add(e),z.has(e)||en(e)):(ae.delete(e),I.delete(e))}),p.append(u)}return d.append(p),d},dn=e=>{let n=t("div","omoc-tabpane"),o=t("div","omoc-toolbar"),r=t("button",`omoc-btn${N?" is-busy":""}`,"Fehlende Agents erzeugen");r.type="button",r.disabled=N||!v.trim(),r.addEventListener("click",()=>{tn()}),o.append(r);let a=t("button",`omoc-btn-ghost${A==="update"?" is-busy":""}`,"Agents aktualisieren");a.type="button",a.disabled=A!==null||N||!v.trim(),a.title="Agent-Doctrine auffrischen (Pack aktualisieren): Modelle und <!-- custom:begin -->-Bl\xF6cke bleiben erhalten.",a.addEventListener("click",()=>{He()}),o.append(a);let s=t("button","omoc-btn-ghost","Zustand neu laden");s.type="button",s.disabled=N,s.addEventListener("click",()=>{te()}),o.append(s);let w=e.reference.filter(p=>p.kind==="missing-agent").length;if(o.append(t("span","omoc-hint",`${e.agents.length} Agenten \xB7 ${w} fehlen`)),n.append(o),n.append(t("div","omoc-hint","Existierende Agentendateien werden nie ver\xE4ndert \u2014 es werden nur fehlende Dateien neu angelegt. \u201EAgents aktualisieren\u201C frischt die Doctrine-Inhalte auf und beh\xE4lt Modell und <!-- custom:begin -->-Bl\xF6cke.")),!e.packInstalled&&e.installedPackVersion){let p=t("div","omoc-banner is-warning");p.setAttribute("role","status"),p.append(t("span","omoc-glyph","!"));let f=t("div","omoc-banner-body");f.append(t("div","omoc-banner-title","Pack unvollst\xE4ndig")),f.append(t("div","omoc-banner-text",`In ${e.projectDir||v} fehlt oder ist unlesbar: .opencode/oh-my-openchamber/chains.json. \u201EPack aktivieren\u201C repariert die Installation.`)),p.append(f),n.append(p)}let m=new Map;for(let p of Ue(e.chains))m.set(p.id,p.model);let d=[...m.keys()],y=e.agents.filter(p=>!m.has(p.id)),b=[...d,...y.map(p=>p.id)],x=t("div","omoc-cards");x.style.display="flex",x.style.flexDirection="column",x.style.gap="8px";for(let p of b)x.append(cn(p,e,m));if(e.chains.length===0&&e.agents.length===0){let p=t("div","omoc-card"),f=t("div","omoc-card-body");f.append(t("span","omoc-hint","Keine Personas in chains.json gefunden.")),p.append(f),x.append(p)}if(n.append(x),e.chains.length>0){let p=t("details","omoc-details");p.append(t("summary","","chains.json \u2013 Referenz (nur Dokumentation)"));let f=t("div","omoc-doc");f.style.display="flex",f.style.flexDirection="column",f.style.gap="8px";for(let u of e.chains){let g=t("div","omoc-ref-chain");g.append(t("span","omoc-ref-persona",u.persona));for(let c of Je(u))g.append(sn(c));f.append(g)}if(p.append(f),e.chainsDoc?.trim()){let u=t("pre","omoc-doc omoc-code",e.chainsDoc);p.append(u)}n.append(p)}return n},ln=()=>{let e=t("div","omoc-tabpane"),n=t("div","omoc-toolbar"),o=t("button","omoc-btn-ghost","Report neu laden");if(o.type="button",o.disabled=P.kind==="loading",o.addEventListener("click",()=>{he()}),n.append(o),e.append(n),P.kind==="unloaded"||P.kind==="loading"){let c=t("div","omoc-skeleton");P.kind==="unloaded"&&he();for(let i=0;i<3;i+=1)c.append(t("div","omoc-skeleton-item"));return e.append(c),e}if(P.kind==="failed"){let c=t("div","omoc-banner is-error");c.setAttribute("role","status"),c.append(t("span","omoc-glyph","\xD7"));let i=t("div","omoc-banner-body");return i.append(t("div","omoc-banner-title","Report konnte nicht geladen werden")),i.append(t("div","omoc-banner-text",P.detail)),c.append(i),e.append(c),e}if(P.kind==="none"){let c=t("div","omoc-banner is-info");c.setAttribute("role","status"),c.append(t("span","omoc-glyph","i"));let i=t("div","omoc-banner-body");i.append(t("div","omoc-banner-title","Harness noch nicht gelaufen")),i.append(t("div","omoc-banner-text",`Kein Report im Pack-Verzeichnis (${Y}). Starte den Routing-Harness mit:`));let h=t("code","omoc-command omoc-code",`node ${Y}/evals/run.mjs --project ${v} --suite routing`);return i.append(h),c.append(i),e.append(c),e}let r=P.report,a=r.summary??{},s=a.byCategory??{},w=a.weighted??{},m=t("div","omoc-stats"),d=(c,i)=>{let h=t("div","omoc-stat");return h.append(t("div","omoc-stat-value",c)),h.append(t("div","omoc-stat-label",i)),h};m.append(d(Te(a.passRate),"Pass-Rate")),m.append(d(Te(a.consistencyPassCubed),"Konsistenz (pass\xB3)"));let y=Object.entries(w).filter(([,c])=>typeof c=="number"),b=y.reduce((c,[,i])=>c+i,0),x=y.length>0?y.map(([c,i])=>`${c} ${Math.round(i/(b||1)*100)}%`).join(" \xB7 "):"\u2013",p=d(x,"Gewichtung (Komposit)");p.classList.add("omoc-weight-stat"),m.append(p),e.append(m);let f=t("div","omoc-chips"),u=Object.entries(s);for(let[c,i]of u){let h=typeof i.n=="number"?i.n:0,L=typeof i.passed=="number"?i.passed:0,V=L===h&&h>0?"success":L===0?"error":"warning";f.append(C(V,`${c} ${L}/${h}`,`${L} von ${h} bestanden`))}u.length===0&&f.append(t("span","omoc-hint","Keine Kategorien im Report.")),e.append(f);let g=r.cases??[];if(g.length>0){let c=t("div","omoc-table-wrap"),i=t("table","omoc-table"),h=t("thead"),L=t("tr");for(let R of["Case","Kategorie","Ergebnis","Fehlgepr\xFCft","Judge"])L.append(t("th","",R));h.append(L),i.append(h);let V=t("tbody");for(let R of g){let S=t("tr");S.append(t("td","omoc-id",R.id??"\u2013")),S.append(t("td","omoc-cat",R.category??"\u2013"));let K=t("td");K.append(C(R.pass===!0?"success":"error",R.pass===!0?"Pass":"Fail")),S.append(K);let Q=t("td"),Re=[...new Set((R.checks??[]).filter(M=>M?.pass===!1).map(M=>M.type??"unbekannt"))],ce=t("span","omoc-mini");if(Re.length===0)ce.append(t("span","omoc-judge","\u2013"));else for(let M of Re)ce.append(C("warning",M));Q.append(ce),S.append(Q);let T=R.judge,de=t("td");if(T&&(T.routingAccuracy!==void 0||T.briefingAdequacy!==void 0||T.failureClass!==void 0)){let M=[];T.routingAccuracy!==void 0&&M.push(`RA ${T.routingAccuracy}`),T.briefingAdequacy!==void 0&&M.push(`BA ${T.briefingAdequacy}`),T.failureClass&&M.push(T.failureClass);let Pe=t("span","omoc-judge",M.join(" \xB7 "));T.notes&&(Pe.title=T.notes),de.append(Pe)}else de.append(t("span","omoc-judge","\u2013"));S.append(de),V.append(S)}i.append(V),c.append(i),e.append(c)}else e.append(t("span","omoc-hint","Der Report enth\xE4lt keine Cases."));return e},j=t("input","omoc-input omoc-code");j.type="text";j.value=v;j.spellcheck=!1;j.placeholder=ye;j.setAttribute("aria-label","Projekt-Verzeichnis");var B=t("input","omoc-input omoc-code");B.type="text";B.value=Y;B.spellcheck=!1;B.placeholder=ve;B.setAttribute("aria-label","Pack-Repository");var re=null,Oe=()=>{ue=!0,re&&clearTimeout(re),re=setTimeout(()=>{re=null,ue&&(ue=!1,Xe())},450)};j.addEventListener("input",Oe);B.addEventListener("input",Oe);var F=t("button","omoc-tab","Agents & Modelle");F.type="button";var J=t("button","omoc-tab","Harness-Report");J.type="button";var X=t("div","omoc-pane"),Be=e=>{G=e,l()};F.addEventListener("click",()=>Be("agents"));J.addEventListener("click",()=>Be("report"));var we=t("div","omoc-head");we.append(t("h1","omoc-title","oMoC Pack Manager"));var Ve=t("div","omoc-fields"),ke=t("div","omoc-field");ke.append(t("span","","Projekt-Verzeichnis"));ke.append(j);var _e=t("div","omoc-field");_e.append(t("span","","Pack-Repository"));_e.append(B);Ve.append(ke,_e);we.append(Ve);var qe=t("div","omoc-bannerhost"),Ne=t("div","omoc-packbanner"),Ee=t("div","omoc-tabs");Ee.setAttribute("role","tablist");Ee.append(F,J);var Ie=t("div","omoc");Ie.append(we,Ne,qe,Ee,X);var Fe=document.createElement("style");Fe.textContent=Ye;document.head.append(Fe);Me.replaceChildren(Ie);var l=()=>{qe.replaceChildren(...H?[rn(H)]:[]);let e=k.kind==="ready"&&G==="agents"?an(k.state):null;Ne.replaceChildren(...e?[e]:[]),F.setAttribute("aria-selected",String(G==="agents")),J.setAttribute("aria-selected",String(G==="report")),F.classList.toggle("is-active",G==="agents"),G==="agents"?(F.textContent="Agents & Modelle",J.textContent="Harness-Report",k.kind==="connecting"||k.kind==="loading"?X.replaceChildren(pn("Verbinde mit Dienst \u2026")):k.kind==="failed"?X.replaceChildren(un(k.title,k.detail)):X.replaceChildren(dn(k.state))):(F.textContent="Agents & Modelle",J.textContent="Harness-Report",X.replaceChildren(ln()))},pn=e=>{let n=t("div","omoc-skeleton");for(let o=0;o<3;o+=1)n.append(t("div","omoc-skeleton-item"));return n.append(t("span","omoc-hint",e)),n},un=(e,n)=>{let o=t("div","omoc-banner is-error");o.setAttribute("role","status"),o.append(t("span","omoc-glyph","\xD7"));let r=t("div","omoc-banner-body");r.append(t("div","omoc-banner-title",e)),r.append(t("div","omoc-banner-text",n));let a=t("button","omoc-banner-action","Erneut versuchen");return a.type="button",a.addEventListener("click",()=>{te()}),r.append(a),o.append(r),o};(async()=>{l();let e=await Le.whenReady;e.directory&&!Z.get(ie)&&(v=e.directory,j.value=v,Z.set(ie,v)),k={kind:"loading"},l(),te()})();})();
