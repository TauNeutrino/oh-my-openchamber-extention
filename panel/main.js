"use strict";(()=>{var pe="openchamber.sdk";var q=class extends Error{code;constructor(n,o){super(o),this.name="BridgeError",this.code=n}},Ge=()=>{if(window.parent===window)return{whenReady:Promise.resolve({directory:null,standalone:!0}),serviceRequest:async l=>{let d=new URL(l.path,window.location.href);for(let[y,w]of Object.entries(l.query??{}))d.searchParams.set(y,w);let x;try{x=await fetch(d.toString(),{method:l.method,headers:l.body===void 0?void 0:{"content-type":"application/json"},body:l.body})}catch(y){throw new q("NETWORK",y instanceof Error?y.message:String(y))}return{status:x.status,body:await x.text()}}};let n=window.parent,o=new Map,r={value:0},a=null,i=new Promise(l=>{a=l}),g=l=>{if(l.source!==n)return;let d=l.data;if(!d||typeof d!="object"||d.channel!==pe||d.v!==1)return;if(d.type==="ready"){a?.({directory:typeof d.payload?.directory=="string"?d.payload.directory:null,standalone:!1}),a=null;return}if(d.type==="directory"&&a||d.type!=="result")return;let x=o.get(String(d.id));if(x){if(o.delete(String(d.id)),clearTimeout(x.timer),d.ok===!0){let y=d.payload;if(!y||typeof y!="object"||!Number.isInteger(y.status)||typeof y.body!="string"){x.reject(new q("HOST_REJECTED","Host service request result was malformed."));return}x.resolve(y);return}x.reject(new q(typeof d.code=="string"&&d.code?d.code:"HOST_ERROR",typeof d.error=="string"?d.error:"Host request failed."))}};return window.addEventListener("message",g),n.postMessage({channel:pe,v:1,type:"hello"},"*"),{whenReady:i,serviceRequest:l=>new Promise((d,x)=>{let y=`oc-${r.value+=1}`,w=setTimeout(()=>{o.delete(y),x(new q("HOST_TIMEOUT","Der Dienst hat nicht rechtzeitig geantwortet."))},45e3);o.set(y,{resolve:d,reject:x,timer:w}),n.postMessage({channel:pe,v:1,type:"service-request",id:y,payload:l},"*")})}},ue=e=>{if(typeof e!="string"||!e.trim())return null;let n=e.indexOf("#");return n>0?{model:e.slice(0,n),variant:e.slice(n+1)}:{model:e,variant:null}},Ke=e=>{try{return JSON.parse(e)}catch{return null}},O=e=>e instanceof q?`${e.code}: ${e.message}`:e instanceof Error?e.message:String(e),Ue=e=>{let n=[];for(let o of e){let r=o.tiers&&typeof o.tiers=="object"?o.tiers:null,a=o.overlays&&typeof o.overlays=="object"?o.overlays:null;if(r)for(let i of Object.keys(r)){let g=(r[i]??[])[0];typeof g=="string"&&n.push({id:`${o.persona}-${i}`,model:g})}else if(a)for(let i of Object.keys(a)){let g=(a[i]??[])[0];typeof g=="string"&&n.push({id:`${o.persona}-${i}`,model:g})}else if(o.default?.length){let i=o.default[0];typeof i=="string"&&n.push({id:o.persona,model:i})}}return n},Je=e=>{let n=[];if(e.default?.length&&n.push({label:null,rungs:e.default.map(ue).filter(o=>o!==null)}),e.tiers)for(let[o,r]of Object.entries(e.tiers))n.push({label:o,rungs:(r??[]).map(ue).filter(a=>a!==null)});if(e.overlays)for(let[o,r]of Object.entries(e.overlays))n.push({label:o,rungs:(r??[]).map(ue).filter(a=>a!==null)});return n},t=(e,n="",o="")=>{let r=document.createElement(e);return n&&(r.className=n),o&&(r.textContent=o),r},Te=e=>{let n=typeof e=="number"&&Number.isFinite(e)?e:null;return n===null?"\u2013":`${Math.round(n*100)} %`},Ze=e=>{let n=e.lastIndexOf("/");return n>0?e.slice(n+1):e},he=(e,n=400)=>{let o=e.trim();return o.length>n?`\u2026${o.slice(-n)}`:o},L=e=>e.toLocaleString("de-DE"),Ye=`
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
`,se="omoc.projectDir",$e="omoc.packDir",ve="/home/dev/coding/omoc-testing",xe="/home/dev/coding/openchamber-orchestration",U=1e5,Me=document.querySelector("#app");if(!Me)throw new Error("missing #app");var Le=Ge(),Z=(()=>{let e=new Map,n=!1;try{let o="__omoc_probe";window.localStorage.setItem(o,"1"),window.localStorage.removeItem(o),n=!0}catch{n=!1}return{get(o){if(n)try{return window.localStorage.getItem(o)}catch{}return e.get(o)??null},set(o,r){if(n)try{window.localStorage.setItem(o,r);return}catch{}e.set(o,r)}}})(),h=Z.get(se)??ve,Y=Z.get($e)??xe,k={kind:"connecting"},A={kind:"unloaded"},K="agents",H=null,ee=null,N=!1,me=!1,R=null,ae=new Set,I=new Map,z=new Map,ne=new Set,W=new Set,oe=0,fe=!1,ge=!1,be=0,Ce=()=>{ee&&(clearTimeout(ee),ee=null)},E=(e,n=0)=>{Ce(),H=e,p(),!e.sticky&&n>0&&(ee=setTimeout(()=>{ee=null,H===e&&(H=null,p())},n))},ze=()=>{Ce(),H=null,p()},we=()=>{I.clear(),z.clear(),ne.clear()},j=async(e,n,o={})=>{let r=await Le.serviceRequest({method:e,path:n,query:o.query,body:o.body===void 0?void 0:JSON.stringify(o.body)}),a=Ke(r.body);if(r.status>=400)throw new Error(typeof a?.error=="string"&&a.error||`Dienst antwortete mit HTTP ${r.status}`);if(!a||a.ok!==!0)throw new Error(typeof a?.error=="string"&&a.error?a.error:"Ung\xFCltige Antwort des Dienstes.");return a},je=e=>{if(!e||typeof e!="object")return null;let n=e;return typeof n.id!="string"||typeof n.file!="string"?null:{id:n.id,file:n.file,model:typeof n.model=="string"&&n.model?n.model:null,inReference:n.inReference===!0,bodyLength:typeof n.bodyLength=="number"&&Number.isFinite(n.bodyLength)?n.bodyLength:0,customized:n.customized===!0,agentPackVersion:typeof n.agentPackVersion=="string"&&n.agentPackVersion?n.agentPackVersion:null,stale:n.stale===!0}},ce=e=>({projectDir:typeof e.projectDir=="string"?e.projectDir:h,packInstalled:e.packInstalled===!0,generator:typeof e.generator=="string"?e.generator:null,chainsDoc:typeof e.chainsDoc=="string"?e.chainsDoc:null,chains:Array.isArray(e.chains)?e.chains:[],agents:(Array.isArray(e.agents)?e.agents:[]).map(je).filter(n=>n!==null),reference:(Array.isArray(e.reference)?e.reference:[]).filter(n=>n&&typeof n.kind=="string"&&typeof n.agentId=="string"),bundledPackVersion:typeof e.bundledPackVersion=="string"&&e.bundledPackVersion?e.bundledPackVersion:null,installedPackVersion:typeof e.installedPackVersion=="string"&&e.installedPackVersion?e.installedPackVersion:null,packOutdated:e.packOutdated===!0,latestRelease:(()=>{if(!e.latestRelease||typeof e.latestRelease!="object")return null;let n=e.latestRelease;return typeof n.tag=="string"&&typeof n.version=="string"?{tag:n.tag,version:n.version,url:typeof n.url=="string"?n.url:"",checkedAt:""}:null})(),releaseNewer:e.releaseNewer===!0}),Qe=async()=>ce(await j("GET","/state",{query:{projectDir:h}})),We=async()=>{try{return await j("GET","/health"),!0}catch{return!1}},te=async()=>{if(fe){ge=!0;return}fe=!0;let e=++oe;try{let n=await Qe();if(e!==oe)return;k={kind:"ready",state:n},H&&H.sticky&&ze(),p()}catch(n){if(e!==oe)return;let o=await We();if(e!==oe)return;k={kind:"failed",title:o?"Zustand konnte nicht geladen werden":"Dienst nicht erreichbar",detail:O(n)},p()}finally{fe=!1,ge&&(ge=!1,te())}},ye=async()=>{let e=++be;A={kind:"loading"},p();try{let n=await j("GET","/report",{query:{projectDir:h,packDir:Y}});if(e!==be)return;if(n.found===!0){let o=n.report;if(!o||typeof o!="object")throw new Error("Report enth\xE4lt keine verwertbaren Daten.");A={kind:"ready",report:o}}else A={kind:"none"};p()}catch(n){if(e!==be)return;A={kind:"failed",detail:O(n)},p()}},Xe=()=>{h=D.value.trim()||ve,Y=B.value.trim()||xe,Z.set(se,h),Z.set($e,Y),R=null,ae.clear(),we(),te(),A.kind!=="unloaded"&&ye()},De=e=>{if(k.kind!=="ready")return;let n=k.state.agents,o=n.findIndex(r=>r.id===e.id);o===-1?n.push(e):n[o]=e},en=async e=>{if(!(z.has(e)||ne.has(e))){ne.add(e),p();try{let n=await j("GET","/agent-body",{query:{projectDir:h,agentId:e}});typeof n.body=="string"&&z.set(e,n.body)}catch(n){z.set(e,""),E({tone:"error",title:`Prompt von ${e} konnte nicht geladen werden`,detail:O(n)}),p();return}finally{ne.delete(e)}p()}},nn=async(e,n)=>{if(!W.has(e)){if(n.trim().length===0){E({tone:"error",title:"Prompt ist leer",detail:"Der Prompt-Text darf nicht leer sein."});return}if(n.length>U){E({tone:"error",title:"Prompt zu lang",detail:`${L(n.length)} Zeichen \u2014 erlaubt sind ${L(U)}.`});return}W.add(e),I.set(e,n),p();try{let o=await j("POST","/set-agent-body",{body:{projectDir:h,agentId:e,body:n}});W.delete(e),z.set(e,n),I.delete(e);let r=k.kind==="ready"?k.state.agents.find(a=>a.id===e):void 0;r&&De({...r,bodyLength:typeof o.bodyLength=="number"?o.bodyLength:n.length,customized:!0}),E({tone:"success",title:`Prompt von ${e} gespeichert`},4e3),p()}catch(o){W.delete(e),E({tone:"error",title:`Prompt von ${e} konnte nicht gespeichert werden`,detail:O(o)}),p()}}},Se=async(e,n)=>{if(R?.busy)return;let o=n.trim();if(!/^[\w.-]+\/[\w.-]+(#\w+)?$/.test(o)){E({tone:"error",title:"Ung\xFCltiges Modell",detail:"Format: provider/model[#variant], z. B. opencode-go/glm-5.3-flash#high"});return}R={id:e,value:o,busy:!0},p();try{let a=await j("POST","/set-agent-model",{body:{projectDir:h,agentId:e,model:o}}),i=je(a.agent);if(!i)throw new Error("Der Dienst lieferte keinen aktualisierten Agenten.");De(i),R=null,E({tone:"success",title:`Modell von ${e} gespeichert`,detail:o},4e3),p()}catch(a){R=null,E({tone:"error",title:`Modell von ${e} konnte nicht gespeichert werden`,detail:O(a)}),p()}},tn=async()=>{if(!N){N=!0,p();try{let e=await j("POST","/regenerate",{body:{projectDir:h}}),n=e.output??{},o=typeof n.stderr=="string"?n.stderr:"",r=typeof n.code=="number"?n.code:0;k={kind:"ready",state:ce(e)};let a=k.state,i=r!==0||o.trim().length>0;E({tone:i?"warning":"success",title:i?"Generierung beendet, mit Ausgabe":"Fehlende Agents erzeugt",detail:[`${a.agents.length} Agenten \xB7 ${a.reference.length} Referenz-Hinweis${a.reference.length===1?"":"e"}`,o.trim()?`stderr: ${he(o)}`:""].filter(Boolean).join(`
`)||void 0},12e3),p()}catch(e){E({tone:"error",title:"Generierung fehlgeschlagen",detail:O(e)})}finally{N=!1,p()}}},_=null,He=e=>{let n=e.output??{},o=Array.isArray(n.steps)?n.steps.filter(l=>typeof l=="string"):[],r=typeof n.stdout=="string"?n.stdout:"",a=typeof n.stderr=="string"?n.stderr:"",i=typeof n.code=="number"?n.code:0,g=[o.join(" \xB7 "),r.trim()?he(r,240):""];return(a.trim()||i!==0)&&g.push(`stderr: ${he(a)}`),g.filter(Boolean).join(`
`)||void 0},on=async()=>{if(!_){_="activate",p();try{let e=await j("POST","/activate",{body:{projectDir:h}});k={kind:"ready",state:ce(e)},we(),E({tone:"success",title:"Pack aktiviert",detail:He(e)},1e4),p()}catch(e){E({tone:"error",title:"Aktivierung fehlgeschlagen",detail:O(e)})}finally{_=null,p()}}},ie=async e=>{if(!_){_=e==="release"?"update-release":"update-bundled",p();try{let n=await j("POST","/update-pack",{body:{projectDir:h,source:e}});k={kind:"ready",state:ce(n)},we();let o=n.output??{},r=o.source==="release",a=typeof o.fetchedFiles=="number"?o.fetchedFiles:null;E({tone:"success",title:r?`Release gepullt${a!==null?` (${a} Dateien, sha256-gepr\xFCft)`:""}`:"Pack aktualisiert (geb\xFCndelt)",detail:He(n)},12e3),p()}catch(n){E({tone:"error",title:"Aktualisierung fehlgeschlagen",detail:O(n)})}finally{_=null,p()}}},C=(e,n,o)=>{let r=t("span",`omoc-badge${e==="neutral"?"":` is-${e}`}`,n);return o&&(r.title=o),r},rn=e=>{let n=t("div",`omoc-banner is-${e.tone}`);n.setAttribute("role","status"),n.append(t("span","omoc-glyph",e.tone==="success"?"\u2713":e.tone==="error"?"\xD7":e.tone==="warning"?"!":"i"));let o=t("div","omoc-banner-body");if(o.append(t("div","omoc-banner-title",e.title)),e.detail){let a=t("div","omoc-banner-text",e.detail);o.append(a)}if(n.append(o),e.action){let a=t("button","omoc-banner-action",e.action.label);a.type="button",a.addEventListener("click",e.action.onClick),n.append(a)}let r=t("button","omoc-banner-close","\xD7");return r.type="button",r.setAttribute("aria-label","Hinweis schlie\xDFen"),r.addEventListener("click",ze),n.append(r),n},an=e=>{let n=e.bundledPackVersion;if(!e.installedPackVersion){let r=t("div","omoc-banner is-info");r.setAttribute("role","status"),r.append(t("span","omoc-glyph","i"));let a=t("div","omoc-banner-body");a.append(t("div","omoc-banner-title","Pack nicht installiert")),a.append(t("div","omoc-banner-text",`In ${e.projectDir||h} ist oh-my-openchamber nicht installiert. Die Extension bringt das Pack mit (v${n??"?"}).`));let i=t("button",`omoc-banner-action is-primary${_==="activate"?" is-busy":""}`,"Pack aktivieren");return i.type="button",i.disabled=_!==null||!h.trim(),i.addEventListener("click",()=>void on()),a.append(i),r.append(a),r}if(e.releaseNewer&&e.latestRelease){let r=e.latestRelease,a=t("div","omoc-banner is-info");a.setAttribute("role","status"),a.append(t("span","omoc-glyph","i"));let i=t("div","omoc-banner-body");i.append(t("div","omoc-banner-title",`Neues Pack-Release ${r.version} verf\xFCgbar`)),i.append(t("div","omoc-banner-text","Vom Pack-Repository (GitHub, manifest- und sha256-gepr\xFCft). Agentendateien behalten Modell und <!-- custom:begin -->-Bl\xF6cke; chains.json bleibt unangetastet."));let g=t("button",`omoc-banner-action is-primary${_==="update-release"?" is-busy":""}`,"Aus GitHub aktualisieren");g.type="button",g.disabled=_!==null||!h.trim(),g.addEventListener("click",()=>void ie("release")),i.append(g);let l=t("button",`omoc-banner-action${_==="update-bundled"?" is-busy":""}`,"Alternativ: geb\xFCndelt aktualisieren");return l.type="button",l.title="Offline-Pfad: die bei Build geb\xFCndelte Pack-Version (ohne GitHub-API).",l.disabled=_!==null||!h.trim(),l.addEventListener("click",()=>void ie("bundled")),i.append(l),a.append(i),a}if(e.packOutdated){let r=t("div","omoc-banner is-warning");r.setAttribute("role","status"),r.append(t("span","omoc-glyph","!"));let a=t("div","omoc-banner-body");a.append(t("div","omoc-banner-title",`Pack veraltet (installiert ${e.installedPackVersion} \u2192 verf\xFCgbar ${n??"?"})`)),a.append(t("div","omoc-banner-text","Aktualisieren \xFCberschreibt Pack-Ressourcen und frischt die Agent-Doctrine auf \u2014 Modelle, chains.json und <!-- custom:begin -->-Bl\xF6cke bleiben erhalten."));let i=t("button",`omoc-banner-action is-primary${_==="update-bundled"?" is-busy":""}`,"Pack aktualisieren");return i.type="button",i.disabled=_!==null||!h.trim(),i.addEventListener("click",()=>void ie("bundled")),a.append(i),r.append(a),r}let o=t("div","omoc-pack-ok");return o.append(t("span","omoc-glyph is-success","\u2713"),t("span","",`oh-my-openchamber v${n??"?"} aktuell`)),o},sn=e=>{let n=t("div","omoc-chain-group");e.label&&n.append(t("span","omoc-chain-label",e.label));let o=t("span","omoc-rungs");return e.rungs.length===0&&o.append(t("span","omoc-rung is-empty","keine Rungs")),e.rungs.forEach((r,a)=>{a>0&&o.append(t("span","omoc-arrow","\u2192"));let i=r.variant?`${r.model}#${r.variant}`:r.model,g=t("span",a===0?"omoc-rung is-primary":"omoc-rung is-fallback",Ze(i));g.title=i,o.append(g)}),n.append(o),n},cn=(e,n,o)=>{let r=n.agents.find(m=>m.id===e)??null,a=o.has(e),i=e==="conductor",g=a&&!r,l=!a&&!i,d=t("div","omoc-card"),x=t("div","omoc-card-head"),y=t("span","omoc-agent-name");y.append(document.createTextNode(e)),r?.file&&y.append(t("span","omoc-agent-file",` ${r.file}`)),x.append(y);let w=t("span","omoc-card-badges");g?w.append(C("info","noch nicht erzeugt","Erwarteter Persona-Agent aus chains.json \u2014 die Datei existiert noch nicht.")):l&&w.append(C("info","custom","Nicht aus chains.json ableitbar \u2014 eigener Agent.")),r&&!i&&!r.inReference&&w.append(C("info","nicht dokumentiert","Modell ist in chains.json nicht dokumentiert (nur Referenz-Info).")),r?.customized&&w.append(C("neutral","angepasst","Datei nach der Pack-Installation ge\xE4ndert (mtime-Vergleich mit chains.json \u2014 Approximation).")),r?.stale&&w.append(C("warning","veraltet",`Agent-Version ${r.agentPackVersion??"?"} \u2260 Pack ${n.bundledPackVersion??"?"} \u2014 Doctrine-Inhalte via \u201EAgents aktualisieren\u201C auffrischen (Modell bleibt erhalten).`)),i&&w.append(C("neutral","Host","conductor.md wird vom Host verwaltet.")),w.childElementCount>0&&x.append(w),d.append(x);let u=t("div","omoc-card-body"),f=t("div","omoc-model-row");if(g){f.append(t("span","omoc-model-label","Modell (Referenz)"));let m=o.get(e)??"",b=t("span","omoc-model-value is-missing",m||"\u2014");b.title=`Erster Rung der Kette in chains.json: ${m}`,f.append(b),f.append(t("span","omoc-model-hint","Agentendatei fehlt \u2014 entsteht beim \u201EFehlende Agents erzeugen\u201C."))}else if(R&&R.id===e){let m=t("div","omoc-model-edit"),b=t("input","omoc-input omoc-code");b.type="text",b.value=R.value,b.spellcheck=!1,b.placeholder="provider/model[#variant]",b.setAttribute("aria-label",`Modell f\xFCr ${e}`),b.disabled=R.busy;let c=t("button",`omoc-btn${R.busy?" is-busy":""}`,"Speichern");c.type="button",c.disabled=R.busy;let s=t("button","omoc-btn-ghost","Abbrechen");s.type="button",s.disabled=R.busy,c.addEventListener("click",()=>void Se(e,b.value)),b.addEventListener("keydown",v=>{v.key==="Enter"?(v.preventDefault(),Se(e,b.value)):v.key==="Escape"&&(v.preventDefault(),R=null,p())}),s.addEventListener("click",()=>{R=null,p()}),m.append(b,c,s),f.append(m)}else if(r){f.append(t("span","omoc-model-label","Modell"));let m=r.model,b=t("span",`omoc-model-value${m?"":" is-missing"}`,m||"kein Modell gesetzt");m&&(b.title=m),f.append(b);let c=t("button","omoc-pencil","\u270E Modell");c.type="button",c.setAttribute("aria-label",`Modell von ${e} bearbeiten`),c.addEventListener("click",()=>{R={id:e,value:m??"",busy:!1},p()}),f.append(c),!r.inReference&&!i&&f.append(t("span","omoc-model-hint","Modell steht nicht in chains.json \u2014 erlaubt, nur ein Hinweis."))}if(u.append(f),r){let m=t("details","omoc-details");ae.has(e)&&(m.open=!0);let b=t("summary","",`Prompt bearbeiten \xB7 ${L(r.bodyLength)} Zeichen`);m.append(b);let c=t("div","omoc-body-editor"),s=t("textarea","omoc-textarea omoc-code");s.spellcheck=!1,s.maxLength=U,s.setAttribute("aria-label",`Prompt von ${e}`);let v=W.has(e),M=ne.has(e)&&!z.has(e);s.value=I.get(e)??z.get(e)??"",M&&(s.placeholder="Lade Prompt \u2026"),s.disabled=v,s.addEventListener("input",()=>{I.set(e,s.value),G.textContent=`${L(s.value.length)} / ${L(U)} Zeichen`});let V=t("div","omoc-body-actions"),P=t("button",`omoc-btn${v?" is-busy":""}`,"Prompt speichern");P.type="button",P.disabled=v;let S=t("button","omoc-btn-ghost","Verwerfen");S.type="button",S.disabled=v;let G=t("span","omoc-charcount",`${L(s.value.length)} / ${L(U)} Zeichen`);P.addEventListener("click",()=>void nn(e,s.value)),S.addEventListener("click",()=>{let Q=z.get(e)??"";I.delete(e),s.value=Q,G.textContent=`${L(Q.length)} / ${L(U)} Zeichen`}),V.append(P,S,G),c.append(s,V),m.append(c),m.addEventListener("toggle",()=>{m.open?(ae.add(e),z.has(e)||en(e)):(ae.delete(e),I.delete(e))}),u.append(m)}return d.append(u),d},dn=e=>{let n=t("div","omoc-tabpane"),o=t("div","omoc-toolbar"),r=t("button",`omoc-btn${N?" is-busy":""}`,"Fehlende Agents erzeugen");r.type="button",r.disabled=N||!h.trim(),r.addEventListener("click",()=>{tn()}),o.append(r);let a=t("button",`omoc-btn-ghost${_==="update-bundled"?" is-busy":""}`,"Agents aktualisieren");a.type="button",a.disabled=_!==null||N||!h.trim(),a.title="Agent-Doctrine auffrischen (Pack aktualisieren, geb\xFCndelt): Modelle und <!-- custom:begin -->-Bl\xF6cke bleiben erhalten.",a.addEventListener("click",()=>{ie("bundled")}),o.append(a);let i=t("button","omoc-btn-ghost","Zustand neu laden");i.type="button",i.disabled=N,i.addEventListener("click",()=>{te()}),o.append(i);let g=e.reference.filter(u=>u.kind==="missing-agent").length;if(o.append(t("span","omoc-hint",`${e.agents.length} Agenten \xB7 ${g} fehlen`)),n.append(o),n.append(t("div","omoc-hint","Existierende Agentendateien werden nie ver\xE4ndert \u2014 es werden nur fehlende Dateien neu angelegt. \u201EAgents aktualisieren\u201C frischt die Doctrine-Inhalte auf und beh\xE4lt Modell und <!-- custom:begin -->-Bl\xF6cke.")),!e.packInstalled&&e.installedPackVersion){let u=t("div","omoc-banner is-warning");u.setAttribute("role","status"),u.append(t("span","omoc-glyph","!"));let f=t("div","omoc-banner-body");f.append(t("div","omoc-banner-title","Pack unvollst\xE4ndig")),f.append(t("div","omoc-banner-text",`In ${e.projectDir||h} fehlt oder ist unlesbar: .opencode/oh-my-openchamber/chains.json. \u201EPack aktivieren\u201C repariert die Installation.`)),u.append(f),n.append(u)}let l=new Map;for(let u of Ue(e.chains))l.set(u.id,u.model);let d=[...l.keys()],x=e.agents.filter(u=>!l.has(u.id)),y=[...d,...x.map(u=>u.id)],w=t("div","omoc-cards");w.style.display="flex",w.style.flexDirection="column",w.style.gap="8px";for(let u of y)w.append(cn(u,e,l));if(e.chains.length===0&&e.agents.length===0){let u=t("div","omoc-card"),f=t("div","omoc-card-body");f.append(t("span","omoc-hint","Keine Personas in chains.json gefunden.")),u.append(f),w.append(u)}if(n.append(w),e.chains.length>0){let u=t("details","omoc-details");u.append(t("summary","","chains.json \u2013 Referenz (nur Dokumentation)"));let f=t("div","omoc-doc");f.style.display="flex",f.style.flexDirection="column",f.style.gap="8px";for(let m of e.chains){let b=t("div","omoc-ref-chain");b.append(t("span","omoc-ref-persona",m.persona));for(let c of Je(m))b.append(sn(c));f.append(b)}if(u.append(f),e.chainsDoc?.trim()){let m=t("pre","omoc-doc omoc-code",e.chainsDoc);u.append(m)}n.append(u)}return n},ln=()=>{let e=t("div","omoc-tabpane"),n=t("div","omoc-toolbar"),o=t("button","omoc-btn-ghost","Report neu laden");if(o.type="button",o.disabled=A.kind==="loading",o.addEventListener("click",()=>{ye()}),n.append(o),e.append(n),A.kind==="unloaded"||A.kind==="loading"){let c=t("div","omoc-skeleton");A.kind==="unloaded"&&ye();for(let s=0;s<3;s+=1)c.append(t("div","omoc-skeleton-item"));return e.append(c),e}if(A.kind==="failed"){let c=t("div","omoc-banner is-error");c.setAttribute("role","status"),c.append(t("span","omoc-glyph","\xD7"));let s=t("div","omoc-banner-body");return s.append(t("div","omoc-banner-title","Report konnte nicht geladen werden")),s.append(t("div","omoc-banner-text",A.detail)),c.append(s),e.append(c),e}if(A.kind==="none"){let c=t("div","omoc-banner is-info");c.setAttribute("role","status"),c.append(t("span","omoc-glyph","i"));let s=t("div","omoc-banner-body");s.append(t("div","omoc-banner-title","Harness noch nicht gelaufen")),s.append(t("div","omoc-banner-text",`Kein Report im Pack-Verzeichnis (${Y}). Starte den Routing-Harness mit:`));let v=t("code","omoc-command omoc-code",`node ${Y}/evals/run.mjs --project ${h} --suite routing`);return s.append(v),c.append(s),e.append(c),e}let r=A.report,a=r.summary??{},i=a.byCategory??{},g=a.weighted??{},l=t("div","omoc-stats"),d=(c,s)=>{let v=t("div","omoc-stat");return v.append(t("div","omoc-stat-value",c)),v.append(t("div","omoc-stat-label",s)),v};l.append(d(Te(a.passRate),"Pass-Rate")),l.append(d(Te(a.consistencyPassCubed),"Konsistenz (pass\xB3)"));let x=Object.entries(g).filter(([,c])=>typeof c=="number"),y=x.reduce((c,[,s])=>c+s,0),w=x.length>0?x.map(([c,s])=>`${c} ${Math.round(s/(y||1)*100)}%`).join(" \xB7 "):"\u2013",u=d(w,"Gewichtung (Komposit)");u.classList.add("omoc-weight-stat"),l.append(u),e.append(l);let f=t("div","omoc-chips"),m=Object.entries(i);for(let[c,s]of m){let v=typeof s.n=="number"?s.n:0,M=typeof s.passed=="number"?s.passed:0,V=M===v&&v>0?"success":M===0?"error":"warning";f.append(C(V,`${c} ${M}/${v}`,`${M} von ${v} bestanden`))}m.length===0&&f.append(t("span","omoc-hint","Keine Kategorien im Report.")),e.append(f);let b=r.cases??[];if(b.length>0){let c=t("div","omoc-table-wrap"),s=t("table","omoc-table"),v=t("thead"),M=t("tr");for(let P of["Case","Kategorie","Ergebnis","Fehlgepr\xFCft","Judge"])M.append(t("th","",P));v.append(M),s.append(v);let V=t("tbody");for(let P of b){let S=t("tr");S.append(t("td","omoc-id",P.id??"\u2013")),S.append(t("td","omoc-cat",P.category??"\u2013"));let G=t("td");G.append(C(P.pass===!0?"success":"error",P.pass===!0?"Pass":"Fail")),S.append(G);let Q=t("td"),Pe=[...new Set((P.checks??[]).filter($=>$?.pass===!1).map($=>$.type??"unbekannt"))],de=t("span","omoc-mini");if(Pe.length===0)de.append(t("span","omoc-judge","\u2013"));else for(let $ of Pe)de.append(C("warning",$));Q.append(de),S.append(Q);let T=P.judge,le=t("td");if(T&&(T.routingAccuracy!==void 0||T.briefingAdequacy!==void 0||T.failureClass!==void 0)){let $=[];T.routingAccuracy!==void 0&&$.push(`RA ${T.routingAccuracy}`),T.briefingAdequacy!==void 0&&$.push(`BA ${T.briefingAdequacy}`),T.failureClass&&$.push(T.failureClass);let Ae=t("span","omoc-judge",$.join(" \xB7 "));T.notes&&(Ae.title=T.notes),le.append(Ae)}else le.append(t("span","omoc-judge","\u2013"));S.append(le),V.append(S)}s.append(V),c.append(s),e.append(c)}else e.append(t("span","omoc-hint","Der Report enth\xE4lt keine Cases."));return e},D=t("input","omoc-input omoc-code");D.type="text";D.value=h;D.spellcheck=!1;D.placeholder=ve;D.setAttribute("aria-label","Projekt-Verzeichnis");var B=t("input","omoc-input omoc-code");B.type="text";B.value=Y;B.spellcheck=!1;B.placeholder=xe;B.setAttribute("aria-label","Pack-Repository");var re=null,Oe=()=>{me=!0,re&&clearTimeout(re),re=setTimeout(()=>{re=null,me&&(me=!1,Xe())},450)};D.addEventListener("input",Oe);B.addEventListener("input",Oe);var F=t("button","omoc-tab","Agents & Modelle");F.type="button";var J=t("button","omoc-tab","Harness-Report");J.type="button";var X=t("div","omoc-pane"),Be=e=>{K=e,p()};F.addEventListener("click",()=>Be("agents"));J.addEventListener("click",()=>Be("report"));var ke=t("div","omoc-head");ke.append(t("h1","omoc-title","oMoC Pack Manager"));var Ve=t("div","omoc-fields"),_e=t("div","omoc-field");_e.append(t("span","","Projekt-Verzeichnis"));_e.append(D);var Re=t("div","omoc-field");Re.append(t("span","","Pack-Repository"));Re.append(B);Ve.append(_e,Re);ke.append(Ve);var qe=t("div","omoc-bannerhost"),Ne=t("div","omoc-packbanner"),Ee=t("div","omoc-tabs");Ee.setAttribute("role","tablist");Ee.append(F,J);var Ie=t("div","omoc");Ie.append(ke,Ne,qe,Ee,X);var Fe=document.createElement("style");Fe.textContent=Ye;document.head.append(Fe);Me.replaceChildren(Ie);var p=()=>{qe.replaceChildren(...H?[rn(H)]:[]);let e=k.kind==="ready"&&K==="agents"?an(k.state):null;Ne.replaceChildren(...e?[e]:[]),F.setAttribute("aria-selected",String(K==="agents")),J.setAttribute("aria-selected",String(K==="report")),F.classList.toggle("is-active",K==="agents"),K==="agents"?(F.textContent="Agents & Modelle",J.textContent="Harness-Report",k.kind==="connecting"||k.kind==="loading"?X.replaceChildren(pn("Verbinde mit Dienst \u2026")):k.kind==="failed"?X.replaceChildren(un(k.title,k.detail)):X.replaceChildren(dn(k.state))):(F.textContent="Agents & Modelle",J.textContent="Harness-Report",X.replaceChildren(ln()))},pn=e=>{let n=t("div","omoc-skeleton");for(let o=0;o<3;o+=1)n.append(t("div","omoc-skeleton-item"));return n.append(t("span","omoc-hint",e)),n},un=(e,n)=>{let o=t("div","omoc-banner is-error");o.setAttribute("role","status"),o.append(t("span","omoc-glyph","\xD7"));let r=t("div","omoc-banner-body");r.append(t("div","omoc-banner-title",e)),r.append(t("div","omoc-banner-text",n));let a=t("button","omoc-banner-action","Erneut versuchen");return a.type="button",a.addEventListener("click",()=>{te()}),r.append(a),o.append(r),o};(async()=>{p();let e=await Le.whenReady;e.directory&&!Z.get(se)&&(h=e.directory,D.value=h,Z.set(se,h)),k={kind:"loading"},p(),te()})();})();
