"use strict";(()=>{var ue="openchamber.sdk";var I=class extends Error{code;constructor(n,o){super(o),this.name="BridgeError",this.code=n}},Ge=()=>{if(window.parent===window)return{whenReady:Promise.resolve({directory:null,standalone:!0}),serviceRequest:async m=>{let l=new URL(m.path,window.location.href);for(let[b,x]of Object.entries(m.query??{}))l.searchParams.set(b,x);let y;try{y=await fetch(l.toString(),{method:m.method,headers:m.body===void 0?void 0:{"content-type":"application/json"},body:m.body})}catch(b){throw new I("NETWORK",b instanceof Error?b.message:String(b))}return{status:y.status,body:await y.text()}}};let n=window.parent,o=new Map,r={value:0},a=null,i=new Promise(m=>{a=m}),f=m=>{if(m.source!==n)return;let l=m.data;if(!l||typeof l!="object"||l.channel!==ue||l.v!==1)return;if(l.type==="ready"){a?.({directory:typeof l.payload?.directory=="string"?l.payload.directory:null,standalone:!1}),a=null;return}if(l.type==="directory"&&a||l.type!=="result")return;let y=o.get(String(l.id));if(y){if(o.delete(String(l.id)),clearTimeout(y.timer),l.ok===!0){let b=l.payload;if(!b||typeof b!="object"||!Number.isInteger(b.status)||typeof b.body!="string"){y.reject(new I("HOST_REJECTED","Host service request result was malformed."));return}y.resolve(b);return}y.reject(new I(typeof l.code=="string"&&l.code?l.code:"HOST_ERROR",typeof l.error=="string"?l.error:"Host request failed."))}};return window.addEventListener("message",f),n.postMessage({channel:ue,v:1,type:"hello"},"*"),{whenReady:i,serviceRequest:m=>new Promise((l,y)=>{let b=`oc-${r.value+=1}`,x=setTimeout(()=>{o.delete(b),y(new I("HOST_TIMEOUT","Der Dienst hat nicht rechtzeitig geantwortet."))},45e3);o.set(b,{resolve:l,reject:y,timer:x}),n.postMessage({channel:ue,v:1,type:"service-request",id:b,payload:m},"*")})}},me=e=>{if(typeof e!="string"||!e.trim())return null;let n=e.indexOf("#");return n>0?{model:e.slice(0,n),variant:e.slice(n+1)}:{model:e,variant:null}},Ke=e=>{try{return JSON.parse(e)}catch{return null}},j=e=>e instanceof I?`${e.code}: ${e.message}`:e instanceof Error?e.message:String(e),Ue=e=>{let n=[];for(let o of e){let r=o.tiers&&typeof o.tiers=="object"?o.tiers:null,a=o.overlays&&typeof o.overlays=="object"?o.overlays:null;if(r)for(let i of Object.keys(r)){let f=(r[i]??[])[0];typeof f=="string"&&n.push({id:`${o.persona}-${i}`,model:f})}else if(a)for(let i of Object.keys(a)){let f=(a[i]??[])[0];typeof f=="string"&&n.push({id:`${o.persona}-${i}`,model:f})}else if(o.default?.length){let i=o.default[0];typeof i=="string"&&n.push({id:o.persona,model:i})}}return n},Je=e=>{let n=[];if(e.default?.length&&n.push({label:null,rungs:e.default.map(me).filter(o=>o!==null)}),e.tiers)for(let[o,r]of Object.entries(e.tiers))n.push({label:o,rungs:(r??[]).map(me).filter(a=>a!==null)});if(e.overlays)for(let[o,r]of Object.entries(e.overlays))n.push({label:o,rungs:(r??[]).map(me).filter(a=>a!==null)});return n},t=(e,n="",o="")=>{let r=document.createElement(e);return n&&(r.className=n),o&&(r.textContent=o),r},Le=e=>{let n=typeof e=="number"&&Number.isFinite(e)?e:null;return n===null?"\u2013":`${Math.round(n*100)} %`},Ze=e=>{let n=e.lastIndexOf("/");return n>0?e.slice(n+1):e},ye=(e,n=400)=>{let o=e.trim();return o.length>n?`\u2026${o.slice(-n)}`:o},C=e=>e.toLocaleString("de-DE"),Ye=`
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

.omoc-packbanner { display:flex; flex-direction:column; gap:6px; }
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
.omoc-btn-ghost.is-danger { color:var(--_f-destructive); border-color:var(--_f-destructive); }
.omoc-btn-ghost.is-danger:hover:not(:disabled) { color:var(--_f-destructive); background:var(--_f-hover); }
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
`,ce="omoc.projectDir",Me="omoc.packDir",ke="/home/dev/coding/omoc-testing",xe="/home/dev/coding/openchamber-orchestration",U=1e5,$e=document.querySelector("#app");if(!$e)throw new Error("missing #app");var Ce=Ge(),Z=(()=>{let e=new Map,n=!1;try{let o="__omoc_probe";window.localStorage.setItem(o,"1"),window.localStorage.removeItem(o),n=!0}catch{n=!1}return{get(o){if(n)try{return window.localStorage.getItem(o)}catch{}return e.get(o)??null},set(o,r){if(n)try{window.localStorage.setItem(o,r);return}catch{}e.set(o,r)}}})(),h=Z.get(ce)??ke,Y=Z.get(Me)??xe,v={kind:"connecting"},P={kind:"unloaded"},K="agents",O=null,ee=null,N=!1,fe=!1,R=null,ie=new Set,q=new Map,z=new Map,ne=new Set,Q=new Set,re=0,ge=!1,be=!1,he=0,ze=()=>{ee&&(clearTimeout(ee),ee=null)},w=(e,n=0)=>{ze(),O=e,p(),!e.sticky&&n>0&&(ee=setTimeout(()=>{ee=null,O===e&&(O=null,p())},n))},je=()=>{ze(),O=null,p()},de=()=>{q.clear(),z.clear(),ne.clear()},$=async(e,n,o={})=>{let r=await Ce.serviceRequest({method:e,path:n,query:o.query,body:o.body===void 0?void 0:JSON.stringify(o.body)}),a=Ke(r.body);if(r.status>=400)throw new Error(typeof a?.error=="string"&&a.error||`Dienst antwortete mit HTTP ${r.status}`);if(!a||a.ok!==!0)throw new Error(typeof a?.error=="string"&&a.error?a.error:"Ung\xFCltige Antwort des Dienstes.");return a},De=e=>{if(!e||typeof e!="object")return null;let n=e;return typeof n.id!="string"||typeof n.file!="string"?null:{id:n.id,file:n.file,model:typeof n.model=="string"&&n.model?n.model:null,inReference:n.inReference===!0,bodyLength:typeof n.bodyLength=="number"&&Number.isFinite(n.bodyLength)?n.bodyLength:0,customized:n.customized===!0,agentPackVersion:typeof n.agentPackVersion=="string"&&n.agentPackVersion?n.agentPackVersion:null,stale:n.stale===!0}},te=e=>({projectDir:typeof e.projectDir=="string"?e.projectDir:h,packInstalled:e.packInstalled===!0,generator:typeof e.generator=="string"?e.generator:null,chainsDoc:typeof e.chainsDoc=="string"?e.chainsDoc:null,chains:Array.isArray(e.chains)?e.chains:[],agents:(Array.isArray(e.agents)?e.agents:[]).map(De).filter(n=>n!==null),reference:(Array.isArray(e.reference)?e.reference:[]).filter(n=>n&&typeof n.kind=="string"&&typeof n.agentId=="string"),bundledPackVersion:typeof e.bundledPackVersion=="string"&&e.bundledPackVersion?e.bundledPackVersion:null,installedPackVersion:typeof e.installedPackVersion=="string"&&e.installedPackVersion?e.installedPackVersion:null,packOutdated:e.packOutdated===!0,latestRelease:(()=>{if(!e.latestRelease||typeof e.latestRelease!="object")return null;let n=e.latestRelease;return typeof n.tag=="string"&&typeof n.version=="string"?{tag:n.tag,version:n.version,url:typeof n.url=="string"?n.url:"",checkedAt:""}:null})(),releaseNewer:e.releaseNewer===!0,codegraph:(()=>{let n=e.codegraph&&typeof e.codegraph=="object"?e.codegraph:{};return{cli:n.cli===!0,indexed:n.indexed===!0}})()}),We=async()=>te(await $("GET","/state",{query:{projectDir:h}})),Qe=async()=>{try{return await $("GET","/health"),!0}catch{return!1}},oe=async()=>{if(ge){be=!0;return}ge=!0;let e=++re;try{let n=await We();if(e!==re)return;v={kind:"ready",state:n},O&&O.sticky&&je(),p()}catch(n){if(e!==re)return;let o=await Qe();if(e!==re)return;v={kind:"failed",title:o?"Zustand konnte nicht geladen werden":"Dienst nicht erreichbar",detail:j(n)},p()}finally{ge=!1,be&&(be=!1,oe())}},ve=async()=>{let e=++he;P={kind:"loading"},p();try{let n=await $("GET","/report",{query:{projectDir:h,packDir:Y}});if(e!==he)return;if(n.found===!0){let o=n.report;if(!o||typeof o!="object")throw new Error("Report enth\xE4lt keine verwertbaren Daten.");P={kind:"ready",report:o}}else P={kind:"none"};p()}catch(n){if(e!==he)return;P={kind:"failed",detail:j(n)},p()}},Xe=()=>{h=D.value.trim()||ke,Y=B.value.trim()||xe,Z.set(ce,h),Z.set(Me,Y),R=null,ie.clear(),de(),oe(),P.kind!=="unloaded"&&ve()},He=e=>{if(v.kind!=="ready")return;let n=v.state.agents,o=n.findIndex(r=>r.id===e.id);o===-1?n.push(e):n[o]=e},en=async e=>{if(!(z.has(e)||ne.has(e))){ne.add(e),p();try{let n=await $("GET","/agent-body",{query:{projectDir:h,agentId:e}});typeof n.body=="string"&&z.set(e,n.body)}catch(n){z.set(e,""),w({tone:"error",title:`Prompt von ${e} konnte nicht geladen werden`,detail:j(n)}),p();return}finally{ne.delete(e)}p()}},nn=async(e,n)=>{if(!Q.has(e)){if(n.trim().length===0){w({tone:"error",title:"Prompt ist leer",detail:"Der Prompt-Text darf nicht leer sein."});return}if(n.length>U){w({tone:"error",title:"Prompt zu lang",detail:`${C(n.length)} Zeichen \u2014 erlaubt sind ${C(U)}.`});return}Q.add(e),q.set(e,n),p();try{let o=await $("POST","/set-agent-body",{body:{projectDir:h,agentId:e,body:n}});Q.delete(e),z.set(e,n),q.delete(e);let r=v.kind==="ready"?v.state.agents.find(a=>a.id===e):void 0;r&&He({...r,bodyLength:typeof o.bodyLength=="number"?o.bodyLength:n.length,customized:!0}),w({tone:"success",title:`Prompt von ${e} gespeichert`},4e3),p()}catch(o){Q.delete(e),w({tone:"error",title:`Prompt von ${e} konnte nicht gespeichert werden`,detail:j(o)}),p()}}},Se=async(e,n)=>{if(R?.busy)return;let o=n.trim();if(!/^[\w.-]+\/[\w.-]+(#\w+)?$/.test(o)){w({tone:"error",title:"Ung\xFCltiges Modell",detail:"Format: provider/model[#variant], z. B. opencode-go/glm-5.3-flash#high"});return}R={id:e,value:o,busy:!0},p();try{let a=await $("POST","/set-agent-model",{body:{projectDir:h,agentId:e,model:o}}),i=De(a.agent);if(!i)throw new Error("Der Dienst lieferte keinen aktualisierten Agenten.");He(i),R=null,w({tone:"success",title:`Modell von ${e} gespeichert`,detail:o},4e3),p()}catch(a){R=null,w({tone:"error",title:`Modell von ${e} konnte nicht gespeichert werden`,detail:j(a)}),p()}},tn=async()=>{if(!N){N=!0,p();try{let e=await $("POST","/regenerate",{body:{projectDir:h}}),n=e.output??{},o=typeof n.stderr=="string"?n.stderr:"",r=typeof n.code=="number"?n.code:0;v={kind:"ready",state:te(e)};let a=v.state,i=r!==0||o.trim().length>0;w({tone:i?"warning":"success",title:i?"Generierung beendet, mit Ausgabe":"Fehlende Agents erzeugt",detail:[`${a.agents.length} Agenten \xB7 ${a.reference.length} Referenz-Hinweis${a.reference.length===1?"":"e"}`,o.trim()?`stderr: ${ye(o)}`:""].filter(Boolean).join(`
`)||void 0},12e3),p()}catch(e){w({tone:"error",title:"Generierung fehlgeschlagen",detail:j(e)})}finally{N=!1,p()}}},k=null,we=e=>{let n=e.output??{},o=Array.isArray(n.steps)?n.steps.filter(m=>typeof m=="string"):[],r=typeof n.stdout=="string"?n.stdout:"",a=typeof n.stderr=="string"?n.stderr:"",i=typeof n.code=="number"?n.code:0,f=[o.join(" \xB7 "),r.trim()?ye(r,240):""];return(a.trim()||i!==0)&&f.push(`stderr: ${ye(a)}`),f.filter(Boolean).join(`
`)||void 0},on=async()=>{if(!k){k="activate",p();try{let e=await $("POST","/activate",{body:{projectDir:h}});v={kind:"ready",state:te(e)},de(),w({tone:"success",title:"Pack aktiviert",detail:we(e)},1e4),p()}catch(e){w({tone:"error",title:"Aktivierung fehlgeschlagen",detail:j(e)})}finally{k=null,p()}}},se=async e=>{if(!k){k=e==="release"?"update-release":"update-bundled",p();try{let n=await $("POST","/update-pack",{body:{projectDir:h,source:e}});v={kind:"ready",state:te(n)},de();let o=n.output??{},r=o.source==="release",a=typeof o.fetchedFiles=="number"?o.fetchedFiles:null;w({tone:"success",title:r?`Release gepullt${a!==null?` (${a} Dateien, sha256-gepr\xFCft)`:""}`:"Pack aktualisiert (geb\xFCndelt)",detail:we(n)},12e3),p()}catch(n){w({tone:"error",title:"Aktualisierung fehlgeschlagen",detail:j(n)})}finally{k=null,p()}}},rn=async()=>{if(!k){k="fresh-install",p();try{let e=await $("POST","/fresh-install",{body:{projectDir:h}});v={kind:"ready",state:te(e)},de(),w({tone:"success",title:"Fresh-Install abgeschlossen",detail:we(e)},12e3),p()}catch(e){w({tone:"error",title:"Fresh-Install fehlgeschlagen",detail:j(e)})}finally{k=null,p()}}},T=(e,n,o)=>{let r=t("span",`omoc-badge${e==="neutral"?"":` is-${e}`}`,n);return o&&(r.title=o),r},an=e=>{let n=t("div",`omoc-banner is-${e.tone}`);n.setAttribute("role","status"),n.append(t("span","omoc-glyph",e.tone==="success"?"\u2713":e.tone==="error"?"\xD7":e.tone==="warning"?"!":"i"));let o=t("div","omoc-banner-body");if(o.append(t("div","omoc-banner-title",e.title)),e.detail){let a=t("div","omoc-banner-text",e.detail);o.append(a)}if(n.append(o),e.action){let a=t("button","omoc-banner-action",e.action.label);a.type="button",a.addEventListener("click",e.action.onClick),n.append(a)}let r=t("button","omoc-banner-close","\xD7");return r.type="button",r.setAttribute("aria-label","Hinweis schlie\xDFen"),r.addEventListener("click",je),n.append(r),n},sn=e=>{let n=t("div","omoc-pack-ok");return e.codegraph.cli?e.codegraph.indexed?(n.append(T("success","codegraph"),t("span","","bereit (CLI + Projektindex)")),n):(n.append(T("info","codegraph"),t("span","","Projekt hat noch keinen .codegraph/-Index \u2014 die Skill findet nichts zum Abfragen.")),n.title="Die CLI ist installiert; der Projektordner enth\xE4lt aber noch kein .codegraph/-Verzeichnis.",n):(n.append(T("warning","codegraph"),t("span","","CodeGraph-CLI nicht im PATH gefunden \u2014 die codegraph-Skill des Seeker-Agents ben\xF6tigt sie.")),n.title="Die Skill startet `codegraph` aus dem PATH; ohne CLI ist sie f\xFCr den Seeker-Agent nicht nutzbar.",n)},cn=e=>{let n=e.bundledPackVersion;if(!e.installedPackVersion){let r=t("div","omoc-banner is-info");r.setAttribute("role","status"),r.append(t("span","omoc-glyph","i"));let a=t("div","omoc-banner-body");a.append(t("div","omoc-banner-title","Pack nicht installiert")),a.append(t("div","omoc-banner-text",`In ${e.projectDir||h} ist oh-my-openchamber nicht installiert. Die Extension bringt das Pack mit (v${n??"?"}).`));let i=t("button",`omoc-banner-action is-primary${k==="activate"?" is-busy":""}`,"Pack aktivieren");return i.type="button",i.disabled=k!==null||!h.trim(),i.addEventListener("click",()=>void on()),a.append(i),r.append(a),r}if(e.releaseNewer&&e.latestRelease){let r=e.latestRelease,a=t("div","omoc-banner is-info");a.setAttribute("role","status"),a.append(t("span","omoc-glyph","i"));let i=t("div","omoc-banner-body");i.append(t("div","omoc-banner-title",`Neues Pack-Release ${r.version} verf\xFCgbar`)),i.append(t("div","omoc-banner-text","Vom Pack-Repository (GitHub, manifest- und sha256-gepr\xFCft). Agentendateien behalten Modell und <!-- custom:begin -->-Bl\xF6cke; chains.json bleibt unangetastet."));let f=t("button",`omoc-banner-action is-primary${k==="update-release"?" is-busy":""}`,"Aus GitHub aktualisieren");f.type="button",f.disabled=k!==null||!h.trim(),f.addEventListener("click",()=>void se("release")),i.append(f);let m=t("button",`omoc-banner-action${k==="update-bundled"?" is-busy":""}`,"Alternativ: geb\xFCndelt aktualisieren");return m.type="button",m.title="Offline-Pfad: die bei Build geb\xFCndelte Pack-Version (ohne GitHub-API).",m.disabled=k!==null||!h.trim(),m.addEventListener("click",()=>void se("bundled")),i.append(m),a.append(i),a}if(e.packOutdated){let r=t("div","omoc-banner is-warning");r.setAttribute("role","status"),r.append(t("span","omoc-glyph","!"));let a=t("div","omoc-banner-body");a.append(t("div","omoc-banner-title",`Pack veraltet (installiert ${e.installedPackVersion} \u2192 verf\xFCgbar ${n??"?"})`)),a.append(t("div","omoc-banner-text","Aktualisieren \xFCberschreibt Pack-Ressourcen und frischt die Agent-Doctrine auf \u2014 Modelle, chains.json und <!-- custom:begin -->-Bl\xF6cke bleiben erhalten."));let i=t("button",`omoc-banner-action is-primary${k==="update-bundled"?" is-busy":""}`,"Pack aktualisieren");return i.type="button",i.disabled=k!==null||!h.trim(),i.addEventListener("click",()=>void se("bundled")),a.append(i),r.append(a),r}let o=t("div","omoc-pack-ok");return o.append(t("span","omoc-glyph is-success","\u2713"),t("span","",`oh-my-openchamber v${n??"?"} aktuell`)),o},dn=e=>{let n=t("div","omoc-chain-group");e.label&&n.append(t("span","omoc-chain-label",e.label));let o=t("span","omoc-rungs");return e.rungs.length===0&&o.append(t("span","omoc-rung is-empty","keine Rungs")),e.rungs.forEach((r,a)=>{a>0&&o.append(t("span","omoc-arrow","\u2192"));let i=r.variant?`${r.model}#${r.variant}`:r.model,f=t("span",a===0?"omoc-rung is-primary":"omoc-rung is-fallback",Ze(i));f.title=i,o.append(f)}),n.append(o),n},ln=(e,n,o)=>{let r=n.agents.find(u=>u.id===e)??null,a=o.has(e),i=e==="conductor",f=a&&!r,m=!a&&!i,l=t("div","omoc-card"),y=t("div","omoc-card-head"),b=t("span","omoc-agent-name");b.append(document.createTextNode(e)),r?.file&&b.append(t("span","omoc-agent-file",` ${r.file}`)),y.append(b);let x=t("span","omoc-card-badges");f?x.append(T("info","noch nicht erzeugt","Erwarteter Persona-Agent aus chains.json \u2014 die Datei existiert noch nicht.")):m&&x.append(T("info","custom","Nicht aus chains.json ableitbar \u2014 eigener Agent.")),r&&!i&&!r.inReference&&x.append(T("info","nicht dokumentiert","Modell ist in chains.json nicht dokumentiert (nur Referenz-Info).")),r?.customized&&x.append(T("neutral","angepasst","Datei nach der Pack-Installation ge\xE4ndert (mtime-Vergleich mit chains.json \u2014 Approximation).")),r?.stale&&x.append(T("warning","veraltet",`Agent-Version ${r.agentPackVersion??"?"} \u2260 Pack ${n.bundledPackVersion??"?"} \u2014 Doctrine-Inhalte via \u201EAgents aktualisieren\u201C auffrischen (Modell bleibt erhalten).`)),i&&x.append(T("neutral","Host","conductor.md wird vom Host verwaltet.")),x.childElementCount>0&&y.append(x),l.append(y);let H=t("div","omoc-card-body"),_=t("div","omoc-model-row");if(f){_.append(t("span","omoc-model-label","Modell (Referenz)"));let u=o.get(e)??"",d=t("span","omoc-model-value is-missing",u||"\u2014");d.title=`Erster Rung der Kette in chains.json: ${u}`,_.append(d),_.append(t("span","omoc-model-hint","Agentendatei fehlt \u2014 entsteht beim \u201EFehlende Agents erzeugen\u201C."))}else if(R&&R.id===e){let u=t("div","omoc-model-edit"),d=t("input","omoc-input omoc-code");d.type="text",d.value=R.value,d.spellcheck=!1,d.placeholder="provider/model[#variant]",d.setAttribute("aria-label",`Modell f\xFCr ${e}`),d.disabled=R.busy;let s=t("button",`omoc-btn${R.busy?" is-busy":""}`,"Speichern");s.type="button",s.disabled=R.busy;let c=t("button","omoc-btn-ghost","Abbrechen");c.type="button",c.disabled=R.busy,s.addEventListener("click",()=>void Se(e,d.value)),d.addEventListener("keydown",g=>{g.key==="Enter"?(g.preventDefault(),Se(e,d.value)):g.key==="Escape"&&(g.preventDefault(),R=null,p())}),c.addEventListener("click",()=>{R=null,p()}),u.append(d,s,c),_.append(u)}else if(r){_.append(t("span","omoc-model-label","Modell"));let u=r.model,d=t("span",`omoc-model-value${u?"":" is-missing"}`,u||"kein Modell gesetzt");u&&(d.title=u),_.append(d);let s=t("button","omoc-pencil","\u270E Modell");s.type="button",s.setAttribute("aria-label",`Modell von ${e} bearbeiten`),s.addEventListener("click",()=>{R={id:e,value:u??"",busy:!1},p()}),_.append(s),!r.inReference&&!i&&_.append(t("span","omoc-model-hint","Modell steht nicht in chains.json \u2014 erlaubt, nur ein Hinweis."))}if(H.append(_),r){let u=t("details","omoc-details");ie.has(e)&&(u.open=!0);let d=t("summary","",`Prompt bearbeiten \xB7 ${C(r.bodyLength)} Zeichen`);u.append(d);let s=t("div","omoc-body-editor"),c=t("textarea","omoc-textarea omoc-code");c.spellcheck=!1,c.maxLength=U,c.setAttribute("aria-label",`Prompt von ${e}`);let g=Q.has(e),L=ne.has(e)&&!z.has(e);c.value=q.get(e)??z.get(e)??"",L&&(c.placeholder="Lade Prompt \u2026"),c.disabled=g,c.addEventListener("input",()=>{q.set(e,c.value),G.textContent=`${C(c.value.length)} / ${C(U)} Zeichen`});let V=t("div","omoc-body-actions"),E=t("button",`omoc-btn${g?" is-busy":""}`,"Prompt speichern");E.type="button",E.disabled=g;let S=t("button","omoc-btn-ghost","Verwerfen");S.type="button",S.disabled=g;let G=t("span","omoc-charcount",`${C(c.value.length)} / ${C(U)} Zeichen`);E.addEventListener("click",()=>void nn(e,c.value)),S.addEventListener("click",()=>{let W=z.get(e)??"";q.delete(e),c.value=W,G.textContent=`${C(W.length)} / ${C(U)} Zeichen`}),V.append(E,S,G),s.append(c,V),u.append(s),u.addEventListener("toggle",()=>{u.open?(ie.add(e),z.has(e)||en(e)):(ie.delete(e),q.delete(e))}),H.append(u)}return l.append(H),l},pn=e=>{let n=t("div","omoc-tabpane"),o=t("div","omoc-toolbar"),r=t("button",`omoc-btn${N?" is-busy":""}`,"Fehlende Agents erzeugen");r.type="button",r.disabled=N||!h.trim(),r.addEventListener("click",()=>{tn()}),o.append(r);let a=t("button",`omoc-btn-ghost${k==="update-bundled"?" is-busy":""}`,"Agents aktualisieren");a.type="button",a.disabled=k!==null||N||!h.trim(),a.title="Agent-Doctrine auffrischen (Pack aktualisieren, geb\xFCndelt): Modelle und <!-- custom:begin -->-Bl\xF6cke bleiben erhalten.",a.addEventListener("click",()=>{se("bundled")}),o.append(a);let i=t("button",`omoc-btn-ghost${k==="fresh-install"?" is-busy":""}`,"Fresh-Install (Pack zur\xFCcksetzen)");i.type="button",i.disabled=k!==null||!h.trim(),i.title="Destruktiv: l\xF6scht das Pack-Verzeichnis, die pack-eigenen Skills und ALLE Agentendateien (inkl. conductor.md, Modelle und custom-Bl\xF6cke). Danach Neuinstallation aus dem geb\xFCndelten Pack.";let f=!1,m=()=>{f=!1,i.textContent="Fresh-Install (Pack zur\xFCcksetzen)",i.classList.remove("is-danger")};i.addEventListener("click",()=>{if(!f){f=!0,i.textContent="Wirklich? Alles zur\xFCcksetzen",i.classList.add("is-danger"),i.focus();return}m(),rn()}),i.addEventListener("blur",m),o.append(i);let l=t("button","omoc-btn-ghost","Zustand neu laden");l.type="button",l.disabled=N,l.addEventListener("click",()=>{oe()}),o.append(l);let y=e.reference.filter(d=>d.kind==="missing-agent").length;if(o.append(t("span","omoc-hint",`${e.agents.length} Agenten \xB7 ${y} fehlen`)),n.append(o),n.append(t("div","omoc-hint","Existierende Agentendateien werden nie ver\xE4ndert \u2014 es werden nur fehlende Dateien neu angelegt. \u201EAgents aktualisieren\u201C frischt die Doctrine-Inhalte auf und beh\xE4lt Modell und <!-- custom:begin -->-Bl\xF6cke.")),!e.packInstalled&&e.installedPackVersion){let d=t("div","omoc-banner is-warning");d.setAttribute("role","status"),d.append(t("span","omoc-glyph","!"));let s=t("div","omoc-banner-body");s.append(t("div","omoc-banner-title","Pack unvollst\xE4ndig")),s.append(t("div","omoc-banner-text",`In ${e.projectDir||h} fehlt oder ist unlesbar: .opencode/oh-my-openchamber/chains.json. \u201EPack aktivieren\u201C repariert die Installation.`)),d.append(s),n.append(d)}let b=new Map;for(let d of Ue(e.chains))b.set(d.id,d.model);let x=[...b.keys()],H=e.agents.filter(d=>!b.has(d.id)),_=[...x,...H.map(d=>d.id)],u=t("div","omoc-cards");u.style.display="flex",u.style.flexDirection="column",u.style.gap="8px";for(let d of _)u.append(ln(d,e,b));if(e.chains.length===0&&e.agents.length===0){let d=t("div","omoc-card"),s=t("div","omoc-card-body");s.append(t("span","omoc-hint","Keine Personas in chains.json gefunden.")),d.append(s),u.append(d)}if(n.append(u),e.chains.length>0){let d=t("details","omoc-details");d.append(t("summary","","chains.json \u2013 Referenz (nur Dokumentation)"));let s=t("div","omoc-doc");s.style.display="flex",s.style.flexDirection="column",s.style.gap="8px";for(let c of e.chains){let g=t("div","omoc-ref-chain");g.append(t("span","omoc-ref-persona",c.persona));for(let L of Je(c))g.append(dn(L));s.append(g)}if(d.append(s),e.chainsDoc?.trim()){let c=t("pre","omoc-doc omoc-code",e.chainsDoc);d.append(c)}n.append(d)}return n},un=()=>{let e=t("div","omoc-tabpane"),n=t("div","omoc-toolbar"),o=t("button","omoc-btn-ghost","Report neu laden");if(o.type="button",o.disabled=P.kind==="loading",o.addEventListener("click",()=>{ve()}),n.append(o),e.append(n),P.kind==="unloaded"||P.kind==="loading"){let s=t("div","omoc-skeleton");P.kind==="unloaded"&&ve();for(let c=0;c<3;c+=1)s.append(t("div","omoc-skeleton-item"));return e.append(s),e}if(P.kind==="failed"){let s=t("div","omoc-banner is-error");s.setAttribute("role","status"),s.append(t("span","omoc-glyph","\xD7"));let c=t("div","omoc-banner-body");return c.append(t("div","omoc-banner-title","Report konnte nicht geladen werden")),c.append(t("div","omoc-banner-text",P.detail)),s.append(c),e.append(s),e}if(P.kind==="none"){let s=t("div","omoc-banner is-info");s.setAttribute("role","status"),s.append(t("span","omoc-glyph","i"));let c=t("div","omoc-banner-body");c.append(t("div","omoc-banner-title","Harness noch nicht gelaufen")),c.append(t("div","omoc-banner-text",`Kein Report im Pack-Verzeichnis (${Y}). Starte den Routing-Harness mit:`));let g=t("code","omoc-command omoc-code",`node ${Y}/evals/run.mjs --project ${h} --suite routing`);return c.append(g),s.append(c),e.append(s),e}let r=P.report,a=r.summary??{},i=a.byCategory??{},f=a.weighted??{},m=t("div","omoc-stats"),l=(s,c)=>{let g=t("div","omoc-stat");return g.append(t("div","omoc-stat-value",s)),g.append(t("div","omoc-stat-label",c)),g};m.append(l(Le(a.passRate),"Pass-Rate")),m.append(l(Le(a.consistencyPassCubed),"Konsistenz (pass\xB3)"));let y=Object.entries(f).filter(([,s])=>typeof s=="number"),b=y.reduce((s,[,c])=>s+c,0),x=y.length>0?y.map(([s,c])=>`${s} ${Math.round(c/(b||1)*100)}%`).join(" \xB7 "):"\u2013",H=l(x,"Gewichtung (Komposit)");H.classList.add("omoc-weight-stat"),m.append(H),e.append(m);let _=t("div","omoc-chips"),u=Object.entries(i);for(let[s,c]of u){let g=typeof c.n=="number"?c.n:0,L=typeof c.passed=="number"?c.passed:0,V=L===g&&g>0?"success":L===0?"error":"warning";_.append(T(V,`${s} ${L}/${g}`,`${L} von ${g} bestanden`))}u.length===0&&_.append(t("span","omoc-hint","Keine Kategorien im Report.")),e.append(_);let d=r.cases??[];if(d.length>0){let s=t("div","omoc-table-wrap"),c=t("table","omoc-table"),g=t("thead"),L=t("tr");for(let E of["Case","Kategorie","Ergebnis","Fehlgepr\xFCft","Judge"])L.append(t("th","",E));g.append(L),c.append(g);let V=t("tbody");for(let E of d){let S=t("tr");S.append(t("td","omoc-id",E.id??"\u2013")),S.append(t("td","omoc-cat",E.category??"\u2013"));let G=t("td");G.append(T(E.pass===!0?"success":"error",E.pass===!0?"Pass":"Fail")),S.append(G);let W=t("td"),Ae=[...new Set((E.checks??[]).filter(M=>M?.pass===!1).map(M=>M.type??"unbekannt"))],le=t("span","omoc-mini");if(Ae.length===0)le.append(t("span","omoc-judge","\u2013"));else for(let M of Ae)le.append(T("warning",M));W.append(le),S.append(W);let A=E.judge,pe=t("td");if(A&&(A.routingAccuracy!==void 0||A.briefingAdequacy!==void 0||A.failureClass!==void 0)){let M=[];A.routingAccuracy!==void 0&&M.push(`RA ${A.routingAccuracy}`),A.briefingAdequacy!==void 0&&M.push(`BA ${A.briefingAdequacy}`),A.failureClass&&M.push(A.failureClass);let Te=t("span","omoc-judge",M.join(" \xB7 "));A.notes&&(Te.title=A.notes),pe.append(Te)}else pe.append(t("span","omoc-judge","\u2013"));S.append(pe),V.append(S)}c.append(V),s.append(c),e.append(s)}else e.append(t("span","omoc-hint","Der Report enth\xE4lt keine Cases."));return e},D=t("input","omoc-input omoc-code");D.type="text";D.value=h;D.spellcheck=!1;D.placeholder=ke;D.setAttribute("aria-label","Projekt-Verzeichnis");var B=t("input","omoc-input omoc-code");B.type="text";B.value=Y;B.spellcheck=!1;B.placeholder=xe;B.setAttribute("aria-label","Pack-Repository");var ae=null,Oe=()=>{fe=!0,ae&&clearTimeout(ae),ae=setTimeout(()=>{ae=null,fe&&(fe=!1,Xe())},450)};D.addEventListener("input",Oe);B.addEventListener("input",Oe);var F=t("button","omoc-tab","Agents & Modelle");F.type="button";var J=t("button","omoc-tab","Harness-Report");J.type="button";var X=t("div","omoc-pane"),Be=e=>{K=e,p()};F.addEventListener("click",()=>Be("agents"));J.addEventListener("click",()=>Be("report"));var _e=t("div","omoc-head");_e.append(t("h1","omoc-title","oMoC Pack Manager"));var Ve=t("div","omoc-fields"),Re=t("div","omoc-field");Re.append(t("span","","Projekt-Verzeichnis"));Re.append(D);var Ee=t("div","omoc-field");Ee.append(t("span","","Pack-Repository"));Ee.append(B);Ve.append(Re,Ee);_e.append(Ve);var Ie=t("div","omoc-bannerhost"),Ne=t("div","omoc-packbanner"),Pe=t("div","omoc-tabs");Pe.setAttribute("role","tablist");Pe.append(F,J);var qe=t("div","omoc");qe.append(_e,Ne,Ie,Pe,X);var Fe=document.createElement("style");Fe.textContent=Ye;document.head.append(Fe);$e.replaceChildren(qe);var p=()=>{Ie.replaceChildren(...O?[an(O)]:[]);let e=[];if(v.kind==="ready"&&K==="agents"){let n=cn(v.state);n&&e.push(n),e.push(sn(v.state))}Ne.replaceChildren(...e),F.setAttribute("aria-selected",String(K==="agents")),J.setAttribute("aria-selected",String(K==="report")),F.classList.toggle("is-active",K==="agents"),K==="agents"?(F.textContent="Agents & Modelle",J.textContent="Harness-Report",v.kind==="connecting"||v.kind==="loading"?X.replaceChildren(mn("Verbinde mit Dienst \u2026")):v.kind==="failed"?X.replaceChildren(fn(v.title,v.detail)):X.replaceChildren(pn(v.state))):(F.textContent="Agents & Modelle",J.textContent="Harness-Report",X.replaceChildren(un()))},mn=e=>{let n=t("div","omoc-skeleton");for(let o=0;o<3;o+=1)n.append(t("div","omoc-skeleton-item"));return n.append(t("span","omoc-hint",e)),n},fn=(e,n)=>{let o=t("div","omoc-banner is-error");o.setAttribute("role","status"),o.append(t("span","omoc-glyph","\xD7"));let r=t("div","omoc-banner-body");r.append(t("div","omoc-banner-title",e)),r.append(t("div","omoc-banner-text",n));let a=t("button","omoc-banner-action","Erneut versuchen");return a.type="button",a.addEventListener("click",()=>{oe()}),r.append(a),o.append(r),o};(async()=>{p();let e=await Ce.whenReady;e.directory&&!Z.get(ce)&&(h=e.directory,D.value=h,Z.set(ce,h)),v={kind:"loading"},p(),oe()})();})();
