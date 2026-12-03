"use strict";(()=>{var me="openchamber.sdk";var I=class extends Error{code;constructor(t,o){super(o),this.name="BridgeError",this.code=t}},Ge=()=>{if(window.parent===window)return{whenReady:Promise.resolve({directory:null,standalone:!0}),serviceRequest:async u=>{let d=new URL(u.path,window.location.href);for(let[y,w]of Object.entries(u.query??{}))d.searchParams.set(y,w);let h;try{h=await fetch(d.toString(),{method:u.method,headers:u.body===void 0?void 0:{"content-type":"application/json"},body:u.body})}catch(y){throw new I("NETWORK",y instanceof Error?y.message:String(y))}return{status:h.status,body:await h.text()}}};let t=window.parent,o=new Map,r={value:0},a=null,i=new Promise(u=>{a=u}),f=u=>{if(u.source!==t)return;let d=u.data;if(!d||typeof d!="object"||d.channel!==me||d.v!==1)return;if(d.type==="ready"){a?.({directory:typeof d.payload?.directory=="string"?d.payload.directory:null,standalone:!1}),a=null;return}if(d.type==="directory"&&a||d.type!=="result")return;let h=o.get(String(d.id));if(h){if(o.delete(String(d.id)),clearTimeout(h.timer),d.ok===!0){let y=d.payload;if(!y||typeof y!="object"||!Number.isInteger(y.status)||typeof y.body!="string"){h.reject(new I("HOST_REJECTED","Host service request result was malformed."));return}h.resolve(y);return}h.reject(new I(typeof d.code=="string"&&d.code?d.code:"HOST_ERROR",typeof d.error=="string"?d.error:"Host request failed."))}};return window.addEventListener("message",f),t.postMessage({channel:me,v:1,type:"hello"},"*"),{whenReady:i,serviceRequest:u=>new Promise((d,h)=>{let y=`oc-${r.value+=1}`,w=setTimeout(()=>{o.delete(y),h(new I("HOST_TIMEOUT","Der Dienst hat nicht rechtzeitig geantwortet."))},45e3);o.set(y,{resolve:d,reject:h,timer:w}),t.postMessage({channel:me,v:1,type:"service-request",id:y,payload:u},"*")})}},fe=e=>{if(typeof e!="string"||!e.trim())return null;let t=e.indexOf("#");return t>0?{model:e.slice(0,t),variant:e.slice(t+1)}:{model:e,variant:null}},Ke=e=>{try{return JSON.parse(e)}catch{return null}},z=e=>e instanceof I?`${e.code}: ${e.message}`:e instanceof Error?e.message:String(e),Ue=e=>{let t=[];for(let o of e){let r=o.tiers&&typeof o.tiers=="object"?o.tiers:null,a=o.overlays&&typeof o.overlays=="object"?o.overlays:null;if(r)for(let i of Object.keys(r)){let f=(r[i]??[])[0];typeof f=="string"&&t.push({id:`${o.persona}-${i}`,model:f})}else if(a)for(let i of Object.keys(a)){let f=(a[i]??[])[0];typeof f=="string"&&t.push({id:`${o.persona}-${i}`,model:f})}else if(o.default?.length){let i=o.default[0];typeof i=="string"&&t.push({id:o.persona,model:i})}}return t},Je=e=>{let t=[];if(e.default?.length&&t.push({label:null,rungs:e.default.map(fe).filter(o=>o!==null)}),e.tiers)for(let[o,r]of Object.entries(e.tiers))t.push({label:o,rungs:(r??[]).map(fe).filter(a=>a!==null)});if(e.overlays)for(let[o,r]of Object.entries(e.overlays))t.push({label:o,rungs:(r??[]).map(fe).filter(a=>a!==null)});return t},n=(e,t="",o="")=>{let r=document.createElement(e);return t&&(r.className=t),o&&(r.textContent=o),r},Le=e=>{let t=typeof e=="number"&&Number.isFinite(e)?e:null;return t===null?"\u2013":`${Math.round(t*100)} %`},Ze=e=>{let t=e.lastIndexOf("/");return t>0?e.slice(t+1):e},ve=(e,t=400)=>{let o=e.trim();return o.length>t?`\u2026${o.slice(-t)}`:o},D=e=>e.toLocaleString("de-DE"),We=`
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
`,de="omoc.projectDir",Me="omoc.packDir",xe="/home/dev/coding/omoc-testing",we="/home/dev/coding/openchamber-orchestration",U=1e5,$e=document.querySelector("#app");if(!$e)throw new Error("missing #app");var Ce=Ge(),Z=(()=>{let e=new Map,t=!1;try{let o="__omoc_probe";window.localStorage.setItem(o,"1"),window.localStorage.removeItem(o),t=!0}catch{t=!1}return{get(o){if(t)try{return window.localStorage.getItem(o)}catch{}return e.get(o)??null},set(o,r){if(t)try{window.localStorage.setItem(o,r);return}catch{}e.set(o,r)}}})(),m=Z.get(de)??xe,W=Z.get(Me)??we,x={kind:"connecting"},T={kind:"unloaded"},K="agents",O=null,te=null,N=!1,ge=!1,P=null,se=new Set,q=new Map,j=new Map,ne=new Set,X=new Set,ae=0,be=!1,he=!1,ye=0,ze=()=>{te&&(clearTimeout(te),te=null)},E=(e,t=0)=>{ze(),O=e,p(),!e.sticky&&t>0&&(te=setTimeout(()=>{te=null,O===e&&(O=null,p())},t))},De=()=>{ze(),O=null,p()},oe=()=>{q.clear(),j.clear(),ne.clear()},$=async(e,t,o={})=>{let r=await Ce.serviceRequest({method:e,path:t,query:o.query,body:o.body===void 0?void 0:JSON.stringify(o.body)}),a=Ke(r.body);if(r.status>=400)throw new Error(typeof a?.error=="string"&&a.error||`Dienst antwortete mit HTTP ${r.status}`);if(!a||a.ok!==!0)throw new Error(typeof a?.error=="string"&&a.error?a.error:"Ung\xFCltige Antwort des Dienstes.");return a},je=e=>{if(!e||typeof e!="object")return null;let t=e;return typeof t.id!="string"||typeof t.file!="string"?null:{id:t.id,file:t.file,model:typeof t.model=="string"&&t.model?t.model:null,inReference:t.inReference===!0,bodyLength:typeof t.bodyLength=="number"&&Number.isFinite(t.bodyLength)?t.bodyLength:0,customized:t.customized===!0,agentPackVersion:typeof t.agentPackVersion=="string"&&t.agentPackVersion?t.agentPackVersion:null,stale:t.stale===!0}},Y=e=>({projectDir:typeof e.projectDir=="string"?e.projectDir:m,packInstalled:e.packInstalled===!0,generator:typeof e.generator=="string"?e.generator:null,chainsDoc:typeof e.chainsDoc=="string"?e.chainsDoc:null,chains:Array.isArray(e.chains)?e.chains:[],agents:(Array.isArray(e.agents)?e.agents:[]).map(je).filter(t=>t!==null),reference:(Array.isArray(e.reference)?e.reference:[]).filter(t=>t&&typeof t.kind=="string"&&typeof t.agentId=="string"),bundledPackVersion:typeof e.bundledPackVersion=="string"&&e.bundledPackVersion?e.bundledPackVersion:null,installedPackVersion:typeof e.installedPackVersion=="string"&&e.installedPackVersion?e.installedPackVersion:null,packOutdated:e.packOutdated===!0,latestRelease:(()=>{if(!e.latestRelease||typeof e.latestRelease!="object")return null;let t=e.latestRelease;return typeof t.tag=="string"&&typeof t.version=="string"?{tag:t.tag,version:t.version,url:typeof t.url=="string"?t.url:"",checkedAt:""}:null})(),releaseNewer:e.releaseNewer===!0,codegraph:(()=>{let t=e.codegraph&&typeof e.codegraph=="object"?e.codegraph:{};return{cli:t.cli===!0,indexed:t.indexed===!0}})()}),Ye=async()=>Y(await $("GET","/state",{query:{projectDir:m}})),Qe=async()=>{try{return await $("GET","/health"),!0}catch{return!1}},re=async()=>{if(be){he=!0;return}be=!0;let e=++ae;try{let t=await Ye();if(e!==ae)return;x={kind:"ready",state:t},O&&O.sticky&&De(),p()}catch(t){if(e!==ae)return;let o=await Qe();if(e!==ae)return;x={kind:"failed",title:o?"Zustand konnte nicht geladen werden":"Dienst nicht erreichbar",detail:z(t)},p()}finally{be=!1,he&&(he=!1,re())}},ke=async()=>{let e=++ye;T={kind:"loading"},p();try{let t=await $("GET","/report",{query:{projectDir:m,packDir:W}});if(e!==ye)return;if(t.found===!0){let o=t.report;if(!o||typeof o!="object")throw new Error("Report enth\xE4lt keine verwertbaren Daten.");T={kind:"ready",report:o}}else T={kind:"none"};p()}catch(t){if(e!==ye)return;T={kind:"failed",detail:z(t)},p()}},Xe=()=>{m=H.value.trim()||xe,W=V.value.trim()||we,Z.set(de,m),Z.set(Me,W),P=null,se.clear(),oe(),re(),T.kind!=="unloaded"&&ke()},He=e=>{if(x.kind!=="ready")return;let t=x.state.agents,o=t.findIndex(r=>r.id===e.id);o===-1?t.push(e):t[o]=e},et=async e=>{if(!(j.has(e)||ne.has(e))){ne.add(e),p();try{let t=await $("GET","/agent-body",{query:{projectDir:m,agentId:e}});typeof t.body=="string"&&j.set(e,t.body)}catch(t){j.set(e,""),E({tone:"error",title:`Prompt von ${e} konnte nicht geladen werden`,detail:z(t)}),p();return}finally{ne.delete(e)}p()}},tt=async(e,t)=>{if(!X.has(e)){if(t.trim().length===0){E({tone:"error",title:"Prompt ist leer",detail:"Der Prompt-Text darf nicht leer sein."});return}if(t.length>U){E({tone:"error",title:"Prompt zu lang",detail:`${D(t.length)} Zeichen \u2014 erlaubt sind ${D(U)}.`});return}X.add(e),q.set(e,t),p();try{let o=await $("POST","/set-agent-body",{body:{projectDir:m,agentId:e,body:t}});X.delete(e),j.set(e,t),q.delete(e);let r=x.kind==="ready"?x.state.agents.find(a=>a.id===e):void 0;r&&He({...r,bodyLength:typeof o.bodyLength=="number"?o.bodyLength:t.length,customized:!0}),E({tone:"success",title:`Prompt von ${e} gespeichert`},4e3),p()}catch(o){X.delete(e),E({tone:"error",title:`Prompt von ${e} konnte nicht gespeichert werden`,detail:z(o)}),p()}}},Se=async(e,t)=>{if(P?.busy)return;let o=t.trim();if(!/^[\w.-]+\/[\w.-]+(#\w+)?$/.test(o)){E({tone:"error",title:"Ung\xFCltiges Modell",detail:"Format: provider/model[#variant], z. B. opencode-go/glm-5.3-flash#high"});return}P={id:e,value:o,busy:!0},p();try{let a=await $("POST","/set-agent-model",{body:{projectDir:m,agentId:e,model:o}}),i=je(a.agent);if(!i)throw new Error("Der Dienst lieferte keinen aktualisierten Agenten.");He(i),P=null,E({tone:"success",title:`Modell von ${e} gespeichert`,detail:o},4e3),p()}catch(a){P=null,E({tone:"error",title:`Modell von ${e} konnte nicht gespeichert werden`,detail:z(a)}),p()}},nt=async()=>{if(!N){N=!0,p();try{let e=await $("POST","/regenerate",{body:{projectDir:m}}),t=e.output??{},o=typeof t.stderr=="string"?t.stderr:"",r=typeof t.code=="number"?t.code:0;x={kind:"ready",state:Y(e)};let a=x.state,i=r!==0||o.trim().length>0;E({tone:i?"warning":"success",title:i?"Generierung beendet, mit Ausgabe":"Fehlende Agents erzeugt",detail:[`${a.agents.length} Agenten \xB7 ${a.reference.length} Referenz-Hinweis${a.reference.length===1?"":"e"}`,o.trim()?`stderr: ${ve(o)}`:""].filter(Boolean).join(`
`)||void 0},12e3),p()}catch(e){E({tone:"error",title:"Generierung fehlgeschlagen",detail:z(e)})}finally{N=!1,p()}}},b=null,le=e=>{let t=e.output??{},o=Array.isArray(t.steps)?t.steps.filter(u=>typeof u=="string"):[],r=typeof t.stdout=="string"?t.stdout:"",a=typeof t.stderr=="string"?t.stderr:"",i=typeof t.code=="number"?t.code:0,f=[o.join(" \xB7 "),r.trim()?ve(r,240):""];return(a.trim()||i!==0)&&f.push(`stderr: ${ve(a)}`),f.filter(Boolean).join(`
`)||void 0},ot=async()=>{if(!b){b="activate",p();try{let e=await $("POST","/activate",{body:{projectDir:m}});x={kind:"ready",state:Y(e)},oe(),E({tone:"success",title:"Pack aktiviert",detail:le(e)},1e4),p()}catch(e){E({tone:"error",title:"Aktivierung fehlgeschlagen",detail:z(e)})}finally{b=null,p()}}},ce=async e=>{if(!b){b=e==="release"?"update-release":"update-bundled",p();try{let t=await $("POST","/update-pack",{body:{projectDir:m,source:e}});x={kind:"ready",state:Y(t)},oe();let o=t.output??{},r=o.source==="release",a=typeof o.fetchedFiles=="number"?o.fetchedFiles:null;E({tone:"success",title:r?`Release gepullt${a!==null?` (${a} Dateien, sha256-gepr\xFCft)`:""}`:"Pack aktualisiert (geb\xFCndelt)",detail:le(t)},12e3),p()}catch(t){E({tone:"error",title:"Aktualisierung fehlgeschlagen",detail:z(t)})}finally{b=null,p()}}},rt=async()=>{if(!b){b="fresh-install",p();try{let e=await $("POST","/fresh-install",{body:{projectDir:m}});x={kind:"ready",state:Y(e)},oe(),E({tone:"success",title:"Fresh-Install abgeschlossen",detail:le(e)},12e3),p()}catch(e){E({tone:"error",title:"Fresh-Install fehlgeschlagen",detail:z(e)})}finally{b=null,p()}}},at=async()=>{if(!b){b="deactivate",p();try{let e=await $("POST","/deactivate",{body:{projectDir:m}});x={kind:"ready",state:Y(e)},oe(),E({tone:"success",title:"Pack deaktiviert",detail:le(e)},12e3),p()}catch(e){E({tone:"error",title:"Deaktivierung fehlgeschlagen",detail:z(e)})}finally{b=null,p()}}},M=(e,t,o)=>{let r=n("span",`omoc-badge${e==="neutral"?"":` is-${e}`}`,t);return o&&(r.title=o),r},it=e=>{let t=n("div",`omoc-banner is-${e.tone}`);t.setAttribute("role","status"),t.append(n("span","omoc-glyph",e.tone==="success"?"\u2713":e.tone==="error"?"\xD7":e.tone==="warning"?"!":"i"));let o=n("div","omoc-banner-body");if(o.append(n("div","omoc-banner-title",e.title)),e.detail){let a=n("div","omoc-banner-text",e.detail);o.append(a)}if(t.append(o),e.action){let a=n("button","omoc-banner-action",e.action.label);a.type="button",a.addEventListener("click",e.action.onClick),t.append(a)}let r=n("button","omoc-banner-close","\xD7");return r.type="button",r.setAttribute("aria-label","Hinweis schlie\xDFen"),r.addEventListener("click",De),t.append(r),t},st=e=>{let t=n("div","omoc-pack-ok");return e.codegraph.cli?e.codegraph.indexed?(t.append(M("success","codegraph"),n("span","","bereit (CLI + Projektindex)")),t):(t.append(M("info","codegraph"),n("span","","Projekt hat noch keinen .codegraph/-Index \u2014 die Skill findet nichts zum Abfragen.")),t.title="Die CLI ist installiert; der Projektordner enth\xE4lt aber noch kein .codegraph/-Verzeichnis.",t):(t.append(M("warning","codegraph"),n("span","","CodeGraph-CLI nicht im PATH gefunden \u2014 die codegraph-Skill des Seeker-Agents ben\xF6tigt sie.")),t.title="Die Skill startet `codegraph` aus dem PATH; ohne CLI ist sie f\xFCr den Seeker-Agent nicht nutzbar.",t)},ct=e=>{let t=e.bundledPackVersion;if(!e.installedPackVersion){let r=n("div","omoc-banner is-info");r.setAttribute("role","status"),r.append(n("span","omoc-glyph","i"));let a=n("div","omoc-banner-body");a.append(n("div","omoc-banner-title","Pack nicht installiert")),a.append(n("div","omoc-banner-text",`In ${e.projectDir||m} ist oh-my-openchamber nicht installiert. Die Extension bringt das Pack mit (v${t??"?"}).`));let i=n("button",`omoc-banner-action is-primary${b==="activate"?" is-busy":""}`,"Pack aktivieren");return i.type="button",i.disabled=b!==null||!m.trim(),i.addEventListener("click",()=>void ot()),a.append(i),r.append(a),r}if(e.releaseNewer&&e.latestRelease){let r=e.latestRelease,a=n("div","omoc-banner is-info");a.setAttribute("role","status"),a.append(n("span","omoc-glyph","i"));let i=n("div","omoc-banner-body");i.append(n("div","omoc-banner-title",`Neues Pack-Release ${r.version} verf\xFCgbar`)),i.append(n("div","omoc-banner-text","Vom Pack-Repository (GitHub, manifest- und sha256-gepr\xFCft). Agentendateien behalten Modell und <!-- custom:begin -->-Bl\xF6cke; chains.json bleibt unangetastet."));let f=n("button",`omoc-banner-action is-primary${b==="update-release"?" is-busy":""}`,"Aus GitHub aktualisieren");f.type="button",f.disabled=b!==null||!m.trim(),f.addEventListener("click",()=>void ce("release")),i.append(f);let u=n("button",`omoc-banner-action${b==="update-bundled"?" is-busy":""}`,"Alternativ: geb\xFCndelt aktualisieren");return u.type="button",u.title="Offline-Pfad: die bei Build geb\xFCndelte Pack-Version (ohne GitHub-API).",u.disabled=b!==null||!m.trim(),u.addEventListener("click",()=>void ce("bundled")),i.append(u),a.append(i),a}if(e.packOutdated){let r=n("div","omoc-banner is-warning");r.setAttribute("role","status"),r.append(n("span","omoc-glyph","!"));let a=n("div","omoc-banner-body");a.append(n("div","omoc-banner-title",`Pack veraltet (installiert ${e.installedPackVersion} \u2192 verf\xFCgbar ${t??"?"})`)),a.append(n("div","omoc-banner-text","Aktualisieren \xFCberschreibt Pack-Ressourcen und frischt die Agent-Doctrine auf \u2014 Modelle, chains.json und <!-- custom:begin -->-Bl\xF6cke bleiben erhalten."));let i=n("button",`omoc-banner-action is-primary${b==="update-bundled"?" is-busy":""}`,"Pack aktualisieren");return i.type="button",i.disabled=b!==null||!m.trim(),i.addEventListener("click",()=>void ce("bundled")),a.append(i),r.append(a),r}let o=n("div","omoc-pack-ok");return o.append(n("span","omoc-glyph is-success","\u2713"),n("span","",`oh-my-openchamber v${t??"?"} aktuell`)),o},dt=e=>{let t=n("div","omoc-chain-group");e.label&&t.append(n("span","omoc-chain-label",e.label));let o=n("span","omoc-rungs");return e.rungs.length===0&&o.append(n("span","omoc-rung is-empty","keine Rungs")),e.rungs.forEach((r,a)=>{a>0&&o.append(n("span","omoc-arrow","\u2192"));let i=r.variant?`${r.model}#${r.variant}`:r.model,f=n("span",a===0?"omoc-rung is-primary":"omoc-rung is-fallback",Ze(i));f.title=i,o.append(f)}),t.append(o),t},lt=(e,t,o)=>{let r=t.agents.find(g=>g.id===e)??null,a=o.has(e),i=e==="conductor",f=a&&!r,u=!a&&!i,d=n("div","omoc-card"),h=n("div","omoc-card-head"),y=n("span","omoc-agent-name");y.append(document.createTextNode(e)),r?.file&&y.append(n("span","omoc-agent-file",` ${r.file}`)),h.append(y);let w=n("span","omoc-card-badges");f?w.append(M("info","noch nicht erzeugt","Erwarteter Persona-Agent aus chains.json \u2014 die Datei existiert noch nicht.")):u&&w.append(M("info","custom","Nicht aus chains.json ableitbar \u2014 eigener Agent.")),r&&!i&&!r.inReference&&w.append(M("info","nicht dokumentiert","Modell ist in chains.json nicht dokumentiert (nur Referenz-Info).")),r?.customized&&w.append(M("neutral","angepasst","Datei nach der Pack-Installation ge\xE4ndert (mtime-Vergleich mit chains.json \u2014 Approximation).")),r?.stale&&w.append(M("warning","veraltet",`Agent-Version ${r.agentPackVersion??"?"} \u2260 Pack ${t.bundledPackVersion??"?"} \u2014 Doctrine-Inhalte via \u201EAgents aktualisieren\u201C auffrischen (Modell bleibt erhalten).`)),i&&w.append(M("neutral","Host","conductor.md wird vom Host verwaltet.")),w.childElementCount>0&&h.append(w),d.append(h);let B=n("div","omoc-card-body"),_=n("div","omoc-model-row");if(f){_.append(n("span","omoc-model-label","Modell (Referenz)"));let g=o.get(e)??"",v=n("span","omoc-model-value is-missing",g||"\u2014");v.title=`Erster Rung der Kette in chains.json: ${g}`,_.append(v),_.append(n("span","omoc-model-hint","Agentendatei fehlt \u2014 entsteht beim \u201EFehlende Agents erzeugen\u201C."))}else if(P&&P.id===e){let g=n("div","omoc-model-edit"),v=n("input","omoc-input omoc-code");v.type="text",v.value=P.value,v.spellcheck=!1,v.placeholder="provider/model[#variant]",v.setAttribute("aria-label",`Modell f\xFCr ${e}`),v.disabled=P.busy;let l=n("button",`omoc-btn${P.busy?" is-busy":""}`,"Speichern");l.type="button",l.disabled=P.busy;let s=n("button","omoc-btn-ghost","Abbrechen");s.type="button",s.disabled=P.busy,l.addEventListener("click",()=>void Se(e,v.value)),v.addEventListener("keydown",c=>{c.key==="Enter"?(c.preventDefault(),Se(e,v.value)):c.key==="Escape"&&(c.preventDefault(),P=null,p())}),s.addEventListener("click",()=>{P=null,p()}),g.append(v,l,s),_.append(g)}else if(r){_.append(n("span","omoc-model-label","Modell"));let g=r.model,v=n("span",`omoc-model-value${g?"":" is-missing"}`,g||"kein Modell gesetzt");g&&(v.title=g),_.append(v);let l=n("button","omoc-pencil","\u270E Modell");l.type="button",l.setAttribute("aria-label",`Modell von ${e} bearbeiten`),l.addEventListener("click",()=>{P={id:e,value:g??"",busy:!1},p()}),_.append(l),!r.inReference&&!i&&_.append(n("span","omoc-model-hint","Modell steht nicht in chains.json \u2014 erlaubt, nur ein Hinweis."))}if(B.append(_),r){let g=n("details","omoc-details");se.has(e)&&(g.open=!0);let v=n("summary","",`Prompt bearbeiten \xB7 ${D(r.bodyLength)} Zeichen`);g.append(v);let l=n("div","omoc-body-editor"),s=n("textarea","omoc-textarea omoc-code");s.spellcheck=!1,s.maxLength=U,s.setAttribute("aria-label",`Prompt von ${e}`);let c=X.has(e),k=ne.has(e)&&!j.has(e);s.value=q.get(e)??j.get(e)??"",k&&(s.placeholder="Lade Prompt \u2026"),s.disabled=c,s.addEventListener("input",()=>{q.set(e,s.value),G.textContent=`${D(s.value.length)} / ${D(U)} Zeichen`});let L=n("div","omoc-body-actions"),R=n("button",`omoc-btn${c?" is-busy":""}`,"Prompt speichern");R.type="button",R.disabled=c;let A=n("button","omoc-btn-ghost","Verwerfen");A.type="button",A.disabled=c;let G=n("span","omoc-charcount",`${D(s.value.length)} / ${D(U)} Zeichen`);R.addEventListener("click",()=>void tt(e,s.value)),A.addEventListener("click",()=>{let Q=j.get(e)??"";q.delete(e),s.value=Q,G.textContent=`${D(Q.length)} / ${D(U)} Zeichen`}),L.append(R,A,G),l.append(s,L),g.append(l),g.addEventListener("toggle",()=>{g.open?(se.add(e),j.has(e)||et(e)):(se.delete(e),q.delete(e))}),B.append(g)}return d.append(B),d},pt=e=>{let t=n("div","omoc-tabpane"),o=n("div","omoc-toolbar"),r=n("button",`omoc-btn${N?" is-busy":""}`,"Fehlende Agents erzeugen");r.type="button",r.disabled=N||!m.trim(),r.addEventListener("click",()=>{nt()}),o.append(r);let a=n("button",`omoc-btn-ghost${b==="update-bundled"?" is-busy":""}`,"Agents aktualisieren");a.type="button",a.disabled=b!==null||N||!m.trim(),a.title="Agent-Doctrine auffrischen (Pack aktualisieren, geb\xFCndelt): Modelle und <!-- custom:begin -->-Bl\xF6cke bleiben erhalten.",a.addEventListener("click",()=>{ce("bundled")}),o.append(a);let i=n("button",`omoc-btn-ghost${b==="fresh-install"?" is-busy":""}`,"Fresh-Install (Pack zur\xFCcksetzen)");i.type="button",i.disabled=b!==null||!m.trim(),i.title="Destruktiv: l\xF6scht das Pack-Verzeichnis, die pack-eigenen Skills und ALLE Agentendateien (inkl. conductor.md, Modelle und custom-Bl\xF6cke). Danach Neuinstallation aus dem geb\xFCndelten Pack.";let f=!1,u=()=>{f=!1,i.textContent="Fresh-Install (Pack zur\xFCcksetzen)",i.classList.remove("is-danger")};i.addEventListener("click",()=>{if(!f){f=!0,i.textContent="Wirklich? Alles zur\xFCcksetzen",i.classList.add("is-danger"),i.focus();return}u(),rt()}),i.addEventListener("blur",u),o.append(i);let d=n("button",`omoc-btn-ghost${b==="deactivate"?" is-busy":""}`,"Pack deaktivieren");d.type="button",d.disabled=b!==null||!m.trim(),d.title="Destruktiv: entfernt Pack-Verzeichnis, pack-eigene Skills und ALLE Agentendateien (inkl. conductor.md, Modelle und custom-Bl\xF6cke). Es wird nichts neu installiert; eigene User-Skills bleiben.";let h=!1,y=()=>{h=!1,d.textContent="Pack deaktivieren",d.classList.remove("is-danger")};d.addEventListener("click",()=>{if(!h){h=!0,d.textContent="Wirklich deaktivieren? Nichts wird neu installiert",d.classList.add("is-danger"),d.focus();return}y(),at()}),d.addEventListener("blur",y),o.append(d);let w=n("button","omoc-btn-ghost","Zustand neu laden");w.type="button",w.disabled=N,w.addEventListener("click",()=>{re()}),o.append(w);let B=e.reference.filter(c=>c.kind==="missing-agent").length;if(o.append(n("span","omoc-hint",`${e.agents.length} Agenten \xB7 ${B} fehlen`)),t.append(o),t.append(n("div","omoc-hint","Existierende Agentendateien werden nie ver\xE4ndert \u2014 es werden nur fehlende Dateien neu angelegt. \u201EAgents aktualisieren\u201C frischt die Doctrine-Inhalte auf und beh\xE4lt Modell und <!-- custom:begin -->-Bl\xF6cke.")),!e.packInstalled&&e.installedPackVersion){let c=n("div","omoc-banner is-warning");c.setAttribute("role","status"),c.append(n("span","omoc-glyph","!"));let k=n("div","omoc-banner-body");k.append(n("div","omoc-banner-title","Pack unvollst\xE4ndig")),k.append(n("div","omoc-banner-text",`In ${e.projectDir||m} fehlt oder ist unlesbar: .opencode/oh-my-openchamber/chains.json. \u201EPack aktivieren\u201C repariert die Installation.`)),c.append(k),t.append(c)}let _=new Map;for(let c of Ue(e.chains))_.set(c.id,c.model);let g=[..._.keys()],v=e.agents.filter(c=>!_.has(c.id)),l=[...g,...v.map(c=>c.id)],s=n("div","omoc-cards");s.style.display="flex",s.style.flexDirection="column",s.style.gap="8px";for(let c of l)s.append(lt(c,e,_));if(e.chains.length===0&&e.agents.length===0){let c=n("div","omoc-card"),k=n("div","omoc-card-body");k.append(n("span","omoc-hint","Keine Personas in chains.json gefunden.")),c.append(k),s.append(c)}if(t.append(s),e.chains.length>0){let c=n("details","omoc-details");c.append(n("summary","","chains.json \u2013 Referenz (nur Dokumentation)"));let k=n("div","omoc-doc");k.style.display="flex",k.style.flexDirection="column",k.style.gap="8px";for(let L of e.chains){let R=n("div","omoc-ref-chain");R.append(n("span","omoc-ref-persona",L.persona));for(let A of Je(L))R.append(dt(A));k.append(R)}if(c.append(k),e.chainsDoc?.trim()){let L=n("pre","omoc-doc omoc-code",e.chainsDoc);c.append(L)}t.append(c)}return t},ut=()=>{let e=n("div","omoc-tabpane"),t=n("div","omoc-toolbar"),o=n("button","omoc-btn-ghost","Report neu laden");if(o.type="button",o.disabled=T.kind==="loading",o.addEventListener("click",()=>{ke()}),t.append(o),e.append(t),T.kind==="unloaded"||T.kind==="loading"){let l=n("div","omoc-skeleton");T.kind==="unloaded"&&ke();for(let s=0;s<3;s+=1)l.append(n("div","omoc-skeleton-item"));return e.append(l),e}if(T.kind==="failed"){let l=n("div","omoc-banner is-error");l.setAttribute("role","status"),l.append(n("span","omoc-glyph","\xD7"));let s=n("div","omoc-banner-body");return s.append(n("div","omoc-banner-title","Report konnte nicht geladen werden")),s.append(n("div","omoc-banner-text",T.detail)),l.append(s),e.append(l),e}if(T.kind==="none"){let l=n("div","omoc-banner is-info");l.setAttribute("role","status"),l.append(n("span","omoc-glyph","i"));let s=n("div","omoc-banner-body");s.append(n("div","omoc-banner-title","Harness noch nicht gelaufen")),s.append(n("div","omoc-banner-text",`Kein Report im Pack-Verzeichnis (${W}). Starte den Routing-Harness mit:`));let c=n("code","omoc-command omoc-code",`node ${W}/evals/run.mjs --project ${m} --suite routing`);return s.append(c),l.append(s),e.append(l),e}let r=T.report,a=r.summary??{},i=a.byCategory??{},f=a.weighted??{},u=n("div","omoc-stats"),d=(l,s)=>{let c=n("div","omoc-stat");return c.append(n("div","omoc-stat-value",l)),c.append(n("div","omoc-stat-label",s)),c};u.append(d(Le(a.passRate),"Pass-Rate")),u.append(d(Le(a.consistencyPassCubed),"Konsistenz (pass\xB3)"));let h=Object.entries(f).filter(([,l])=>typeof l=="number"),y=h.reduce((l,[,s])=>l+s,0),w=h.length>0?h.map(([l,s])=>`${l} ${Math.round(s/(y||1)*100)}%`).join(" \xB7 "):"\u2013",B=d(w,"Gewichtung (Komposit)");B.classList.add("omoc-weight-stat"),u.append(B),e.append(u);let _=n("div","omoc-chips"),g=Object.entries(i);for(let[l,s]of g){let c=typeof s.n=="number"?s.n:0,k=typeof s.passed=="number"?s.passed:0,L=k===c&&c>0?"success":k===0?"error":"warning";_.append(M(L,`${l} ${k}/${c}`,`${k} von ${c} bestanden`))}g.length===0&&_.append(n("span","omoc-hint","Keine Kategorien im Report.")),e.append(_);let v=r.cases??[];if(v.length>0){let l=n("div","omoc-table-wrap"),s=n("table","omoc-table"),c=n("thead"),k=n("tr");for(let R of["Case","Kategorie","Ergebnis","Fehlgepr\xFCft","Judge"])k.append(n("th","",R));c.append(k),s.append(c);let L=n("tbody");for(let R of v){let A=n("tr");A.append(n("td","omoc-id",R.id??"\u2013")),A.append(n("td","omoc-cat",R.category??"\u2013"));let G=n("td");G.append(M(R.pass===!0?"success":"error",R.pass===!0?"Pass":"Fail")),A.append(G);let Q=n("td"),Ae=[...new Set((R.checks??[]).filter(C=>C?.pass===!1).map(C=>C.type??"unbekannt"))],pe=n("span","omoc-mini");if(Ae.length===0)pe.append(n("span","omoc-judge","\u2013"));else for(let C of Ae)pe.append(M("warning",C));Q.append(pe),A.append(Q);let S=R.judge,ue=n("td");if(S&&(S.routingAccuracy!==void 0||S.briefingAdequacy!==void 0||S.failureClass!==void 0)){let C=[];S.routingAccuracy!==void 0&&C.push(`RA ${S.routingAccuracy}`),S.briefingAdequacy!==void 0&&C.push(`BA ${S.briefingAdequacy}`),S.failureClass&&C.push(S.failureClass);let Te=n("span","omoc-judge",C.join(" \xB7 "));S.notes&&(Te.title=S.notes),ue.append(Te)}else ue.append(n("span","omoc-judge","\u2013"));A.append(ue),L.append(A)}s.append(L),l.append(s),e.append(l)}else e.append(n("span","omoc-hint","Der Report enth\xE4lt keine Cases."));return e},H=n("input","omoc-input omoc-code");H.type="text";H.value=m;H.spellcheck=!1;H.placeholder=xe;H.setAttribute("aria-label","Projekt-Verzeichnis");var V=n("input","omoc-input omoc-code");V.type="text";V.value=W;V.spellcheck=!1;V.placeholder=we;V.setAttribute("aria-label","Pack-Repository");var ie=null,Be=()=>{ge=!0,ie&&clearTimeout(ie),ie=setTimeout(()=>{ie=null,ge&&(ge=!1,Xe())},450)};H.addEventListener("input",Be);V.addEventListener("input",Be);var F=n("button","omoc-tab","Agents & Modelle");F.type="button";var J=n("button","omoc-tab","Harness-Report");J.type="button";var ee=n("div","omoc-pane"),Oe=e=>{K=e,p()};F.addEventListener("click",()=>Oe("agents"));J.addEventListener("click",()=>Oe("report"));var _e=n("div","omoc-head");_e.append(n("h1","omoc-title","oMoC Pack Manager"));var Ve=n("div","omoc-fields"),Ee=n("div","omoc-field");Ee.append(n("span","","Projekt-Verzeichnis"));Ee.append(H);var Re=n("div","omoc-field");Re.append(n("span","","Pack-Repository"));Re.append(V);Ve.append(Ee,Re);_e.append(Ve);var Ie=n("div","omoc-bannerhost"),Ne=n("div","omoc-packbanner"),Pe=n("div","omoc-tabs");Pe.setAttribute("role","tablist");Pe.append(F,J);var qe=n("div","omoc");qe.append(_e,Ne,Ie,Pe,ee);var Fe=document.createElement("style");Fe.textContent=We;document.head.append(Fe);$e.replaceChildren(qe);var p=()=>{Ie.replaceChildren(...O?[it(O)]:[]);let e=[];if(x.kind==="ready"&&K==="agents"){let t=ct(x.state);t&&e.push(t),e.push(st(x.state))}Ne.replaceChildren(...e),F.setAttribute("aria-selected",String(K==="agents")),J.setAttribute("aria-selected",String(K==="report")),F.classList.toggle("is-active",K==="agents"),K==="agents"?(F.textContent="Agents & Modelle",J.textContent="Harness-Report",x.kind==="connecting"||x.kind==="loading"?ee.replaceChildren(mt("Verbinde mit Dienst \u2026")):x.kind==="failed"?ee.replaceChildren(ft(x.title,x.detail)):ee.replaceChildren(pt(x.state))):(F.textContent="Agents & Modelle",J.textContent="Harness-Report",ee.replaceChildren(ut()))},mt=e=>{let t=n("div","omoc-skeleton");for(let o=0;o<3;o+=1)t.append(n("div","omoc-skeleton-item"));return t.append(n("span","omoc-hint",e)),t},ft=(e,t)=>{let o=n("div","omoc-banner is-error");o.setAttribute("role","status"),o.append(n("span","omoc-glyph","\xD7"));let r=n("div","omoc-banner-body");r.append(n("div","omoc-banner-title",e)),r.append(n("div","omoc-banner-text",t));let a=n("button","omoc-banner-action","Erneut versuchen");return a.type="button",a.addEventListener("click",()=>{re()}),r.append(a),o.append(r),o};(async()=>{p();let e=await Ce.whenReady;e.directory&&!Z.get(de)&&(m=e.directory,H.value=m,Z.set(de,m)),x={kind:"loading"},p(),re()})();})();
