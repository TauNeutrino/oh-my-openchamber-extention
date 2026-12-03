"use strict";(()=>{var ke="openchamber.sdk";var K=class extends Error{code;constructor(n,t){super(t),this.name="BridgeError",this.code=n}},en=()=>{if(window.parent===window)return{whenReady:Promise.resolve({directory:null,standalone:!0}),serviceRequest:async u=>{let l=new URL(u.path,window.location.href);for(let[g,R]of Object.entries(u.query??{}))l.searchParams.set(g,R);let b;try{b=await fetch(l.toString(),{method:u.method,headers:u.body===void 0?void 0:{"content-type":"application/json"},body:u.body})}catch(g){throw new K("NETWORK",g instanceof Error?g.message:String(g))}return{status:b.status,body:await b.text()}}};let n=window.parent,t=new Map,r={value:0},a=null,i=new Promise(u=>{a=u}),f=u=>{if(u.source!==n)return;let l=u.data;if(!l||typeof l!="object"||l.channel!==ke||l.v!==1)return;if(l.type==="ready"){a?.({directory:typeof l.payload?.directory=="string"?l.payload.directory:null,standalone:!1}),a=null;return}if(l.type==="directory"&&a||l.type!=="result")return;let b=t.get(String(l.id));if(b){if(t.delete(String(l.id)),clearTimeout(b.timer),l.ok===!0){let g=l.payload;if(!g||typeof g!="object"||!Number.isInteger(g.status)||typeof g.body!="string"){b.reject(new K("HOST_REJECTED","Host service request result was malformed."));return}b.resolve(g);return}b.reject(new K(typeof l.code=="string"&&l.code?l.code:"HOST_ERROR",typeof l.error=="string"?l.error:"Host request failed."))}};return window.addEventListener("message",f),n.postMessage({channel:ke,v:1,type:"hello"},"*"),{whenReady:i,serviceRequest:u=>new Promise((l,b)=>{let g=`oc-${r.value+=1}`,R=setTimeout(()=>{t.delete(g),b(new K("HOST_TIMEOUT","Der Dienst hat nicht rechtzeitig geantwortet."))},45e3);t.set(g,{resolve:l,reject:b,timer:R}),n.postMessage({channel:ke,v:1,type:"service-request",id:g,payload:u},"*")})}},nn=e=>{if(!e||typeof e!="object")return null;let n=e;if(typeof n.ref!="string"||!n.ref.trim())return null;let t=n.ref.indexOf("#");return{model:t>0?n.ref.slice(0,t):n.ref,variant:t>0?n.ref.slice(t+1):null,available:n.available===!0?!0:n.available===!1?!1:null}},on=e=>{try{return JSON.parse(e)}catch{return null}},H=e=>e instanceof K?`${e.code}: ${e.message}`:e instanceof Error?e.message:String(e),tn=e=>{let n=[];for(let t of e){let r=t.tiers&&typeof t.tiers=="object"?t.tiers:null,a=t.overlays&&typeof t.overlays=="object"?t.overlays:null;if(r)for(let i of Object.keys(r)){let f=(r[i]??[])[0];f&&typeof f.ref=="string"&&n.push({id:`${t.persona}-${i}`,model:f.ref})}else if(a)for(let i of Object.keys(a)){let f=(a[i]??[])[0];f&&typeof f.ref=="string"&&n.push({id:`${t.persona}-${i}`,model:f.ref})}else if(t.default?.length){let i=t.default[0];i&&typeof i.ref=="string"&&n.push({id:t.persona,model:i.ref})}}return n},rn=e=>{let n=[],t=r=>(Array.isArray(r)?r:[]).map(nn).filter(a=>a!==null);if(e.default?.length&&n.push({label:null,rungs:t(e.default)}),e.tiers)for(let[r,a]of Object.entries(e.tiers))n.push({label:r,rungs:t(a)});if(e.overlays)for(let[r,a]of Object.entries(e.overlays))n.push({label:r,rungs:t(a)});return n},o=(e,n="",t="")=>{let r=document.createElement(e);return n&&(r.className=n),t&&(r.textContent=t),r},He=e=>{let n=typeof e=="number"&&Number.isFinite(e)?e:null;return n===null?"\u2013":`${Math.round(n*100)} %`},an=e=>{let n=e.lastIndexOf("/");return n>0?e.slice(n+1):e},Ee=(e,n=400)=>{let t=e.trim();return t.length>n?`\u2026${t.slice(-n)}`:t},V=e=>e.toLocaleString("de-DE"),sn=`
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
.omoc-rung.is-unavailable { color:var(--_f-destructive); text-decoration:line-through; }
.omoc-rung-flag {
  font-size:9px; color:var(--_f-destructive); border:1px solid var(--_f-destructive);
  border-radius:4px; padding:0 3px; margin-left:1px;
}

.omoc-model-picker {
  flex:1 1 100%; display:flex; flex-direction:column; gap:6px; min-width:0;
  border:1px solid var(--_f-border); border-radius:var(--_f-radius);
  padding:8px; background:var(--_f-card);
}
.omoc-model-picker-head { display:flex; align-items:center; justify-content:space-between; gap:8px; }
.omoc-model-picker-title { font-size:11px; font-weight:600; overflow-wrap:anywhere; }
.omoc-model-picker-close {
  flex:none; border:0; background:transparent; color:var(--_f-muted);
  cursor:pointer; font-size:14px; line-height:1; padding:0 2px;
}
.omoc-model-picker-close:hover { color:var(--_f-fg); }
.omoc-model-list {
  display:flex; flex-direction:column; gap:7px; max-height:280px; overflow:auto;
  border-top:1px solid var(--_f-border); border-bottom:1px solid var(--_f-border);
  padding:6px 0;
}
.omoc-model-list [hidden] { display:none !important; }
.omoc-model-group { display:flex; flex-direction:column; gap:3px; }
.omoc-model-group-label {
  font-size:9.5px; text-transform:uppercase; letter-spacing:.06em; color:var(--_f-muted);
  padding:2px 3px;
}
.omoc-model-option {
  display:flex; flex-direction:column; gap:3px; border-radius:6px; padding:2px 3px;
}
.omoc-model-option.is-current { background:var(--_f-hover); }
.omoc-model-option.is-unavailable { opacity:.55; }
.omoc-model-option-main {
  display:flex; flex-wrap:wrap; align-items:baseline; gap:6px; width:100%;
  appearance:none; border:0; background:transparent; color:var(--_f-fg);
  text-align:left; cursor:pointer; padding:3px 4px; border-radius:5px;
}
.omoc-model-option-main:hover:not(:disabled) { background:var(--_f-hover); }
.omoc-model-option-main:disabled { cursor:default; }
.omoc-model-option-name { font-size:11.5px; font-weight:600; overflow-wrap:anywhere; }
.omoc-model-option-id { font-family:var(--_f-mono); font-size:10px; color:var(--_f-muted); overflow-wrap:anywhere; }
.omoc-model-option-flag { font-size:9.5px; color:var(--_f-destructive); border:1px solid var(--_f-destructive); border-radius:4px; padding:0 3px; }
.omoc-model-option-current { font-size:9.5px; color:var(--_f-primary); padding-left:4px; }
.omoc-variant-chips { display:flex; flex-wrap:wrap; gap:4px; padding:0 4px 4px; }
.omoc-variant-chip {
  appearance:none; cursor:pointer; font-size:10px; padding:1px 7px;
  border:1px solid var(--_f-border); border-radius:999px;
  background:transparent; color:var(--_f-muted);
}
.omoc-variant-chip:hover:not(:disabled) { color:var(--_f-fg); background:var(--_f-hover); }
.omoc-variant-chip.is-current { color:var(--_f-primary-foreground); background:var(--_f-primary); border-color:transparent; font-weight:600; }
.omoc-variant-chip:disabled { opacity:.55; cursor:default; }
.omoc-model-manual { font-size:10.5px; color:var(--_f-muted); }
.omoc-model-manual > summary { cursor:pointer; user-select:none; }
.omoc-model-manual > summary:hover { color:var(--_f-fg); }
.omoc-model-manual-body { display:flex; gap:6px; align-items:center; flex-wrap:wrap; margin-top:5px; }
.omoc-model-manual-body .omoc-input { flex:1 1 180px; font-family:var(--_f-mono); }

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
`,ye="omoc.projectDir",Ie="omoc.packDir",Pe="/home/dev/coding/omoc-testing",Ce="/home/dev/coding/openchamber-orchestration",Y=1e5,Be=document.querySelector("#app");if(!Be)throw new Error("missing #app");var Oe=en(),X=(()=>{let e=new Map,n=!1;try{let t="__omoc_probe";window.localStorage.setItem(t,"1"),window.localStorage.removeItem(t),n=!0}catch{n=!1}return{get(t){if(n)try{return window.localStorage.getItem(t)}catch{}return e.get(t)??null},set(t,r){if(n)try{window.localStorage.setItem(t,r);return}catch{}e.set(t,r)}}})(),h=X.get(ye)??Pe,ee=X.get(Ie)??Ce,_={kind:"connecting"},D={kind:"unloaded"},W="agents",F=null,ie=null,U=!1,we=!1,C=null,se=null,te=null,de=null,he=new Set,J=new Map,q=new Map,le=new Set,re=new Set,me=0,_e=!1,Re=!1,Ae=0,Ve=()=>{ie&&(clearTimeout(ie),ie=null)},P=(e,n=0)=>{Ve(),F=e,p(),!e.sticky&&n>0&&(ie=setTimeout(()=>{ie=null,F===e&&(F=null,p())},n))},qe=()=>{Ve(),F=null,p()},ce=()=>{J.clear(),q.clear(),le.clear()},j=async(e,n,t={})=>{let r=await Oe.serviceRequest({method:e,path:n,query:t.query,body:t.body===void 0?void 0:JSON.stringify(t.body)}),a=on(r.body);if(r.status>=400)throw new Error(typeof a?.error=="string"&&a.error||`Dienst antwortete mit HTTP ${r.status}`);if(!a||a.ok!==!0)throw new Error(typeof a?.error=="string"&&a.error?a.error:"Ung\xFCltige Antwort des Dienstes.");return a},ln=e=>{if(!e||typeof e!="object")return null;let n=e;return typeof n.providerID!="string"||typeof n.modelID!="string"?null:{providerID:n.providerID,modelID:n.modelID,name:typeof n.name=="string"&&n.name?n.name:n.modelID,variants:(Array.isArray(n.variants)?n.variants:[]).filter(t=>typeof t=="string")}},Ne=async()=>{if(!se)return te||(te=(async()=>{try{let e=await j("GET","/models",{query:{projectDir:h}});se={source:e.source==="opencode"?"opencode":"none",fetchedAt:typeof e.fetchedAt=="string"?e.fetchedAt:"",models:(Array.isArray(e.models)?e.models:[]).map(ln).filter(n=>n!==null),chainsModels:(Array.isArray(e.chainsModels)?e.chainsModels:[]).flatMap(n=>{if(!n||typeof n!="object")return[];let t=n;return typeof t.providerID=="string"&&typeof t.modelID=="string"?[{providerID:t.providerID,modelID:t.modelID}]:[]})},de=null}catch(e){se={source:"none",fetchedAt:"",models:[],chainsModels:[]},de=H(e)}finally{te=null}})(),te)},Fe=e=>{if(!e||typeof e!="object")return null;let n=e;return typeof n.id!="string"||typeof n.file!="string"?null:{id:n.id,file:n.file,model:typeof n.model=="string"&&n.model?n.model:null,modelAvailable:n.modelAvailable===!0?!0:n.modelAvailable===!1?!1:null,inReference:n.inReference===!0,bodyLength:typeof n.bodyLength=="number"&&Number.isFinite(n.bodyLength)?n.bodyLength:0,customized:n.customized===!0,agentPackVersion:typeof n.agentPackVersion=="string"&&n.agentPackVersion?n.agentPackVersion:null,stale:n.stale===!0}},dn=e=>{if(!e||typeof e!="object")return null;let n=e;return typeof n.ref!="string"||!n.ref.trim()?null:{ref:n.ref,available:n.available===!0?!0:n.available===!1?!1:null}},cn=e=>{if(!e||typeof e!="object")return null;let n=e;if(typeof n.persona!="string")return null;let t=a=>(Array.isArray(a)?a:[]).map(dn).filter(i=>i!==null),r=a=>!a||typeof a!="object"?null:Object.fromEntries(Object.entries(a).map(([i,f])=>[i,t(f)]));return{persona:n.persona,default:Array.isArray(n.default)?t(n.default):null,tiers:r(n.tiers),overlays:r(n.overlays)}},ne=e=>({projectDir:typeof e.projectDir=="string"?e.projectDir:h,packInstalled:e.packInstalled===!0,generator:typeof e.generator=="string"?e.generator:null,chainsDoc:typeof e.chainsDoc=="string"?e.chainsDoc:null,chains:(Array.isArray(e.chains)?e.chains:[]).map(cn).filter(n=>n!==null),agents:(Array.isArray(e.agents)?e.agents:[]).map(Fe).filter(n=>n!==null),reference:(Array.isArray(e.reference)?e.reference:[]).filter(n=>n&&typeof n.kind=="string"&&typeof n.agentId=="string"),bundledPackVersion:typeof e.bundledPackVersion=="string"&&e.bundledPackVersion?e.bundledPackVersion:null,installedPackVersion:typeof e.installedPackVersion=="string"&&e.installedPackVersion?e.installedPackVersion:null,packOutdated:e.packOutdated===!0,latestRelease:(()=>{if(!e.latestRelease||typeof e.latestRelease!="object")return null;let n=e.latestRelease;return typeof n.tag=="string"&&typeof n.version=="string"?{tag:n.tag,version:n.version,url:typeof n.url=="string"?n.url:"",checkedAt:""}:null})(),releaseNewer:e.releaseNewer===!0,codegraph:(()=>{let n=e.codegraph&&typeof e.codegraph=="object"?e.codegraph:{};return{cli:n.cli===!0,indexed:n.indexed===!0}})(),modelAvailability:(()=>{let n=e.modelAvailability&&typeof e.modelAvailability=="object"?e.modelAvailability:{};return{source:n.source==="opencode"?"opencode":"none",fetchedAt:typeof n.fetchedAt=="string"?n.fetchedAt:null,unavailableConfiguredCount:typeof n.unavailableConfiguredCount=="number"&&Number.isFinite(n.unavailableConfiguredCount)?n.unavailableConfiguredCount:null,unavailableConfiguredRefs:(Array.isArray(n.unavailableConfiguredRefs)?n.unavailableConfiguredRefs:[]).filter(t=>typeof t=="string")}})()}),pn=async()=>ne(await j("GET","/state",{query:{projectDir:h}})),un=async()=>{try{return await j("GET","/health"),!0}catch{return!1}},pe=async()=>{if(_e){Re=!0;return}_e=!0;let e=++me;try{let n=await pn();if(e!==me)return;_={kind:"ready",state:n},F&&F.sticky&&qe(),p(),Ne().then(()=>{C&&p()})}catch(n){if(e!==me)return;let t=await un();if(e!==me)return;_={kind:"failed",title:t?"Zustand konnte nicht geladen werden":"Dienst nicht erreichbar",detail:H(n)},p()}finally{_e=!1,Re&&(Re=!1,pe())}},Me=async()=>{let e=++Ae;D={kind:"loading"},p();try{let n=await j("GET","/report",{query:{projectDir:h,packDir:ee}});if(e!==Ae)return;if(n.found===!0){let t=n.report;if(!t||typeof t!="object")throw new Error("Report enth\xE4lt keine verwertbaren Daten.");D={kind:"ready",report:t}}else D={kind:"none"};p()}catch(n){if(e!==Ae)return;D={kind:"failed",detail:H(n)},p()}},fn=()=>{h=N.value.trim()||Pe,ee=G.value.trim()||Ce,X.set(ye,h),X.set(Ie,ee),C=null,se=null,de=null,he.clear(),ce(),pe(),D.kind!=="unloaded"&&Me()},Ge=e=>{if(_.kind!=="ready")return;let n=_.state.agents,t=n.findIndex(r=>r.id===e.id);t===-1?n.push(e):n[t]=e},mn=async e=>{if(!(q.has(e)||le.has(e))){le.add(e),p();try{let n=await j("GET","/agent-body",{query:{projectDir:h,agentId:e}});typeof n.body=="string"&&q.set(e,n.body)}catch(n){q.set(e,""),P({tone:"error",title:`Prompt von ${e} konnte nicht geladen werden`,detail:H(n)}),p();return}finally{le.delete(e)}p()}},gn=async(e,n)=>{if(!re.has(e)){if(n.trim().length===0){P({tone:"error",title:"Prompt ist leer",detail:"Der Prompt-Text darf nicht leer sein."});return}if(n.length>Y){P({tone:"error",title:"Prompt zu lang",detail:`${V(n.length)} Zeichen \u2014 erlaubt sind ${V(Y)}.`});return}re.add(e),J.set(e,n),p();try{let t=await j("POST","/set-agent-body",{body:{projectDir:h,agentId:e,body:n}});re.delete(e),q.set(e,n),J.delete(e);let r=_.kind==="ready"?_.state.agents.find(a=>a.id===e):void 0;r&&Ge({...r,bodyLength:typeof t.bodyLength=="number"?t.bodyLength:n.length,customized:!0}),P({tone:"success",title:`Prompt von ${e} gespeichert`},4e3),p()}catch(t){re.delete(e),P({tone:"error",title:`Prompt von ${e} konnte nicht gespeichert werden`,detail:H(t)}),p()}}},ge=async(e,n)=>{if(C?.busy)return;let t=n.trim();if(!/^[\w.-]+\/[\w.-]+(#\w+)?$/.test(t)){P({tone:"error",title:"Ung\xFCltiges Modell",detail:"Format: provider/model[#variant], z. B. opencode-go/glm-5.3-flash#high"});return}C={id:e,query:C?.query??"",expanded:C?.expanded??null,busy:!0},p();try{let a=await j("POST","/set-agent-model",{body:{projectDir:h,agentId:e,model:t}}),i=Fe(a.agent);if(!i)throw new Error("Der Dienst lieferte keinen aktualisierten Agenten.");Ge(i),C=null,P({tone:"success",title:`Modell von ${e} gespeichert`,detail:t},4e3),p()}catch(a){C=null,P({tone:"error",title:`Modell von ${e} konnte nicht gespeichert werden`,detail:H(a)}),p()}},bn=async()=>{if(!U){U=!0,p();try{let e=await j("POST","/regenerate",{body:{projectDir:h}}),n=e.output??{},t=typeof n.stderr=="string"?n.stderr:"",r=typeof n.code=="number"?n.code:0;_={kind:"ready",state:ne(e)};let a=_.state,i=r!==0||t.trim().length>0;P({tone:i?"warning":"success",title:i?"Generierung beendet, mit Ausgabe":"Fehlende Agents erzeugt",detail:[`${a.agents.length} Agenten \xB7 ${a.reference.length} Referenz-Hinweis${a.reference.length===1?"":"e"}`,t.trim()?`stderr: ${Ee(t)}`:""].filter(Boolean).join(`
`)||void 0},12e3),p()}catch(e){P({tone:"error",title:"Generierung fehlgeschlagen",detail:H(e)})}finally{U=!1,p()}}},x=null,xe=e=>{let n=e.output??{},t=Array.isArray(n.steps)?n.steps.filter(u=>typeof u=="string"):[],r=typeof n.stdout=="string"?n.stdout:"",a=typeof n.stderr=="string"?n.stderr:"",i=typeof n.code=="number"?n.code:0,f=[t.join(" \xB7 "),r.trim()?Ee(r,240):""];return(a.trim()||i!==0)&&f.push(`stderr: ${Ee(a)}`),f.filter(Boolean).join(`
`)||void 0},hn=async()=>{if(!x){x="activate",p();try{let e=await j("POST","/activate",{body:{projectDir:h}});_={kind:"ready",state:ne(e)},ce(),P({tone:"success",title:"Pack aktiviert",detail:xe(e)},1e4),p()}catch(e){P({tone:"error",title:"Aktivierung fehlgeschlagen",detail:H(e)})}finally{x=null,p()}}},ve=async e=>{if(!x){x=e==="release"?"update-release":"update-bundled",p();try{let n=await j("POST","/update-pack",{body:{projectDir:h,source:e}});_={kind:"ready",state:ne(n)},ce();let t=n.output??{},r=t.source==="release",a=typeof t.fetchedFiles=="number"?t.fetchedFiles:null;P({tone:"success",title:r?`Release gepullt${a!==null?` (${a} Dateien, sha256-gepr\xFCft)`:""}`:"Pack aktualisiert (geb\xFCndelt)",detail:xe(n)},12e3),p()}catch(n){P({tone:"error",title:"Aktualisierung fehlgeschlagen",detail:H(n)})}finally{x=null,p()}}},vn=async()=>{if(!x){x="fresh-install",p();try{let e=await j("POST","/fresh-install",{body:{projectDir:h}});_={kind:"ready",state:ne(e)},ce(),P({tone:"success",title:"Fresh-Install abgeschlossen",detail:xe(e)},12e3),p()}catch(e){P({tone:"error",title:"Fresh-Install fehlgeschlagen",detail:H(e)})}finally{x=null,p()}}},yn=async()=>{if(!x){x="deactivate",p();try{let e=await j("POST","/deactivate",{body:{projectDir:h}});_={kind:"ready",state:ne(e)},ce(),P({tone:"success",title:"Pack deaktiviert",detail:xe(e)},12e3),p()}catch(e){P({tone:"error",title:"Deaktivierung fehlgeschlagen",detail:H(e)})}finally{x=null,p()}}},L=(e,n,t)=>{let r=o("span",`omoc-badge${e==="neutral"?"":` is-${e}`}`,n);return t&&(r.title=t),r},xn=e=>{let n=o("div",`omoc-banner is-${e.tone}`);n.setAttribute("role","status"),n.append(o("span","omoc-glyph",e.tone==="success"?"\u2713":e.tone==="error"?"\xD7":e.tone==="warning"?"!":"i"));let t=o("div","omoc-banner-body");if(t.append(o("div","omoc-banner-title",e.title)),e.detail){let a=o("div","omoc-banner-text",e.detail);t.append(a)}if(n.append(t),e.action){let a=o("button","omoc-banner-action",e.action.label);a.type="button",a.addEventListener("click",e.action.onClick),n.append(a)}let r=o("button","omoc-banner-close","\xD7");return r.type="button",r.setAttribute("aria-label","Hinweis schlie\xDFen"),r.addEventListener("click",qe),n.append(r),n},kn=e=>{let n=o("div","omoc-pack-ok");return e.codegraph.cli?e.codegraph.indexed?(n.append(L("success","codegraph"),o("span","","bereit (CLI + Projektindex)")),n):(n.append(L("info","codegraph"),o("span","","Projekt hat noch keinen .codegraph/-Index \u2014 die Skill findet nichts zum Abfragen.")),n.title="Die CLI ist installiert; der Projektordner enth\xE4lt aber noch kein .codegraph/-Verzeichnis.",n):(n.append(L("warning","codegraph"),o("span","","CodeGraph-CLI nicht im PATH gefunden \u2014 die codegraph-Skill des Seeker-Agents ben\xF6tigt sie.")),n.title="Die Skill startet `codegraph` aus dem PATH; ohne CLI ist sie f\xFCr den Seeker-Agent nicht nutzbar.",n)},wn=e=>{let n=e.modelAvailability,t=o("div","omoc-pack-ok");if(n.source!=="opencode")return t.append(L("info","modelle"),o("span","","Verf\xFCgbare Modelle konnten nicht geladen werden (opencode CLI).")),t.title="Die Modellliste (`opencode api get /api/model`) ist nicht erreichbar; Verf\xFCgbarkeits-Badges entfallen, die Modellauswahl bleibt manuell m\xF6glich.",t;let r=n.unavailableConfiguredCount??0;if(r<=0)return null;let a=n.unavailableConfiguredRefs,i=a.length>6?[...a.slice(0,6),"\u2026"]:a;return t.append(L("warning","modelle"),o("span","",`${r} konfigurierte Modelle sind nicht verf\xFCgbar: ${i.join(", ")}`)),t.title=a.join(`
`),t},_n=e=>{let n=e.bundledPackVersion;if(!e.installedPackVersion){let r=o("div","omoc-banner is-info");r.setAttribute("role","status"),r.append(o("span","omoc-glyph","i"));let a=o("div","omoc-banner-body");a.append(o("div","omoc-banner-title","Pack nicht installiert")),a.append(o("div","omoc-banner-text",`In ${e.projectDir||h} ist oh-my-openchamber nicht installiert. Die Extension bringt das Pack mit (v${n??"?"}).`));let i=o("button",`omoc-banner-action is-primary${x==="activate"?" is-busy":""}`,"Pack aktivieren");return i.type="button",i.disabled=x!==null||!h.trim(),i.addEventListener("click",()=>void hn()),a.append(i),r.append(a),r}if(e.releaseNewer&&e.latestRelease){let r=e.latestRelease,a=o("div","omoc-banner is-info");a.setAttribute("role","status"),a.append(o("span","omoc-glyph","i"));let i=o("div","omoc-banner-body");i.append(o("div","omoc-banner-title",`Neues Pack-Release ${r.version} verf\xFCgbar`)),i.append(o("div","omoc-banner-text","Vom Pack-Repository (GitHub, manifest- und sha256-gepr\xFCft). Agentendateien behalten Modell und <!-- custom:begin -->-Bl\xF6cke; chains.json bleibt unangetastet."));let f=o("button",`omoc-banner-action is-primary${x==="update-release"?" is-busy":""}`,"Aus GitHub aktualisieren");f.type="button",f.disabled=x!==null||!h.trim(),f.addEventListener("click",()=>void ve("release")),i.append(f);let u=o("button",`omoc-banner-action${x==="update-bundled"?" is-busy":""}`,"Alternativ: geb\xFCndelt aktualisieren");return u.type="button",u.title="Offline-Pfad: die bei Build geb\xFCndelte Pack-Version (ohne GitHub-API).",u.disabled=x!==null||!h.trim(),u.addEventListener("click",()=>void ve("bundled")),i.append(u),a.append(i),a}if(e.packOutdated){let r=o("div","omoc-banner is-warning");r.setAttribute("role","status"),r.append(o("span","omoc-glyph","!"));let a=o("div","omoc-banner-body");a.append(o("div","omoc-banner-title",`Pack veraltet (installiert ${e.installedPackVersion} \u2192 verf\xFCgbar ${n??"?"})`)),a.append(o("div","omoc-banner-text","Aktualisieren \xFCberschreibt Pack-Ressourcen und frischt die Agent-Doctrine auf \u2014 Modelle, chains.json und <!-- custom:begin -->-Bl\xF6cke bleiben erhalten."));let i=o("button",`omoc-banner-action is-primary${x==="update-bundled"?" is-busy":""}`,"Pack aktualisieren");return i.type="button",i.disabled=x!==null||!h.trim(),i.addEventListener("click",()=>void ve("bundled")),a.append(i),r.append(a),r}let t=o("div","omoc-pack-ok");return t.append(o("span","omoc-glyph is-success","\u2713"),o("span","",`oh-my-openchamber v${n??"?"} aktuell`)),t},Rn=e=>{let n=o("div","omoc-chain-group");e.label&&n.append(o("span","omoc-chain-label",e.label));let t=o("span","omoc-rungs");return e.rungs.length===0&&t.append(o("span","omoc-rung is-empty","keine Rungs")),e.rungs.forEach((r,a)=>{a>0&&t.append(o("span","omoc-arrow","\u2192"));let i=r.variant?`${r.model}#${r.variant}`:r.model,f=r.available===!1,u=o("span",`${a===0?"omoc-rung is-primary":"omoc-rung is-fallback"}${f?" is-unavailable":""}`,an(i));u.title=f?`${i} \u2014 nicht verf\xFCgbar (fehlt in der OpenCode-Modellliste)`:i,t.append(u),f&&t.append(o("span","omoc-rung-flag","nicht verf\xFCgbar"))}),n.append(t),n},An=e=>{if(!e)return{base:"",variant:null};let n=e.indexOf("#");return n>0?{base:e.slice(0,n),variant:e.slice(n+1)}:{base:e,variant:null}},En=(e,n)=>{let t=C;if(!t)return o("span");let{base:r,variant:a}=An(n),i=o("div","omoc-model-picker"),f=o("div","omoc-model-picker-head");f.append(o("span","omoc-model-picker-title",`Modell f\xFCr ${e}`));let u=o("button","omoc-model-picker-close","\xD7");u.type="button",u.setAttribute("aria-label","Modellauswahl schlie\xDFen"),u.addEventListener("click",()=>{C=null,p()}),f.append(u),i.append(f);let l=o("input","omoc-input");l.type="search",l.placeholder="Modell suchen (Name, provider/model) \u2026",l.value=t.query,l.spellcheck=!1,l.setAttribute("aria-label",`Modelle f\xFCr ${e} durchsuchen`),i.append(l);let b=o("div","omoc-model-list"),g=se,R=[];if(!g)b.append(o("span","omoc-hint",de?`Modellliste nicht verf\xFCgbar (${de}) \u2014 nutze \u201EEigenes Modell\u2026\u201C.`:"Modellliste wird geladen \u2026"));else{let s=new Set(g.models.map(m=>`${m.providerID}/${m.modelID}`)),d=g.chainsModels.filter(m=>!s.has(`${m.providerID}/${m.modelID}`)).map(m=>({...m,name:`${m.modelID} (chains.json)`,variants:[]})),v=[...g.models,...d],A=new Map;for(let m of v){let E=A.get(m.providerID)??[];E.push(m),A.set(m.providerID,E)}for(let[m,E]of[...A.entries()].sort(([S],[$])=>S.localeCompare($))){let S=o("div","omoc-model-group");S.append(o("div","omoc-model-group-label",m));for(let $ of E){let T=`${m}/${$.modelID}`,O=g.source==="opencode"?s.has(T):null,M=o("div",`omoc-model-option${O===!1?" is-unavailable":""}${r===T?" is-current":""}`);M.dataset.search=`${$.name} ${T}`.toLowerCase();let B=o("button","omoc-model-option-main");B.type="button",B.disabled=O===!1||t.busy;let z=o("span","omoc-model-option-name",$.name),ue=o("span","omoc-model-option-id",T);if(B.append(z,ue),O===!1&&B.append(o("span","omoc-model-option-flag","nicht verf\xFCgbar")),B.addEventListener("click",()=>{if(O!==!1){if($.variants.length===0){ge(e,T);return}C={...C,expanded:T},p()}}),M.append(B),O!==!1&&$.variants.length>0&&t.expanded===T){let De=o("div","omoc-variant-chips"),ze=(oe,je,Xe)=>{let fe=o("button",`omoc-variant-chip${Xe?" is-current":""}`,oe);fe.type="button",fe.disabled=t.busy,fe.addEventListener("click",()=>void ge(e,je?`${T}#${je}`:T)),De.append(fe)};ze("Standard",null,r===T&&!a);for(let oe of $.variants)ze(`#${oe}`,oe,r===T&&a===oe);M.append(De)}else r===T&&M.append(o("span","omoc-model-option-current","aktuell"));S.append(M)}b.append(S),R.push(S)}v.length===0&&b.append(o("span","omoc-hint","Keine Chat-Modelle in der Liste."))}i.append(b);let I=()=>{let s=l.value.trim().toLowerCase();for(let d of R){let v=0;for(let A of Array.from(d.querySelectorAll(".omoc-model-option"))){let m=s.length===0||(A.dataset.search??"").includes(s);A.hidden=!m,m&&(v+=1)}d.hidden=v===0}};l.addEventListener("input",I);let k=o("details","omoc-model-manual");k.append(o("summary","","Eigenes Modell\u2026"));let y=o("div","omoc-model-manual-body"),w=o("input","omoc-input omoc-code");w.type="text",w.spellcheck=!1,w.placeholder="provider/model[#variant]",w.value=n??"",w.disabled=t.busy,w.setAttribute("aria-label",`Eigenes Modell f\xFCr ${e}`);let c=o("button",`omoc-btn${t.busy?" is-busy":""}`,"\xDCbernehmen");return c.type="button",c.disabled=t.busy,c.addEventListener("click",()=>void ge(e,w.value)),w.addEventListener("keydown",s=>{s.key==="Enter"&&(s.preventDefault(),ge(e,w.value))}),y.append(w,c),k.append(y),i.append(k),i},Mn=(e,n,t)=>{let r=n.agents.find(y=>y.id===e)??null,a=t.has(e),i=e==="conductor",f=a&&!r,u=!a&&!i,l=o("div","omoc-card"),b=o("div","omoc-card-head"),g=o("span","omoc-agent-name");g.append(document.createTextNode(e)),r?.file&&g.append(o("span","omoc-agent-file",` ${r.file}`)),b.append(g);let R=o("span","omoc-card-badges");f?R.append(L("info","noch nicht erzeugt","Erwarteter Persona-Agent aus chains.json \u2014 die Datei existiert noch nicht.")):u&&R.append(L("info","custom","Nicht aus chains.json ableitbar \u2014 eigener Agent.")),r&&!i&&!r.inReference&&R.append(L("info","nicht dokumentiert","Modell ist in chains.json nicht dokumentiert (nur Referenz-Info).")),r?.customized&&R.append(L("neutral","angepasst","Datei nach der Pack-Installation ge\xE4ndert (mtime-Vergleich mit chains.json \u2014 Approximation).")),r?.stale&&R.append(L("warning","veraltet",`Agent-Version ${r.agentPackVersion??"?"} \u2260 Pack ${n.bundledPackVersion??"?"} \u2014 Doctrine-Inhalte via \u201EAgents aktualisieren\u201C auffrischen (Modell bleibt erhalten).`)),i&&R.append(L("neutral","Host","conductor.md wird vom Host verwaltet.")),R.childElementCount>0&&b.append(R),l.append(b);let I=o("div","omoc-card-body"),k=o("div","omoc-model-row");if(f){k.append(o("span","omoc-model-label","Modell (Referenz)"));let y=t.get(e)??"",w=o("span","omoc-model-value is-missing",y||"\u2014");w.title=`Erster Rung der Kette in chains.json: ${y}`,k.append(w),k.append(o("span","omoc-model-hint","Agentendatei fehlt \u2014 entsteht beim \u201EFehlende Agents erzeugen\u201C."))}else if(C&&C.id===e)k.append(En(e,r?.model??null));else if(r){k.append(o("span","omoc-model-label","Modell"));let y=r.model,w=o("span",`omoc-model-value${y?"":" is-missing"}`,y||"kein Modell gesetzt");y&&(w.title=y),k.append(w),y&&r.modelAvailable===!1&&k.append(L("warning","nicht verf\xFCgbar","Dieses Modell fehlt in der OpenCode-Modellliste (`opencode api get /api/model`) oder ist kein Chat-Modell."));let c=o("button","omoc-pencil","\u270E Modell");c.type="button",c.setAttribute("aria-label",`Modell von ${e} bearbeiten`),c.addEventListener("click",()=>{C={id:e,query:"",expanded:null,busy:!1},p(),Ne().then(()=>{C?.id===e&&p()})}),k.append(c),!r.inReference&&!i&&k.append(o("span","omoc-model-hint","Modell steht nicht in chains.json \u2014 erlaubt, nur ein Hinweis."))}if(I.append(k),r){let y=o("details","omoc-details");he.has(e)&&(y.open=!0);let w=o("summary","",`Prompt bearbeiten \xB7 ${V(r.bodyLength)} Zeichen`);y.append(w);let c=o("div","omoc-body-editor"),s=o("textarea","omoc-textarea omoc-code");s.spellcheck=!1,s.maxLength=Y,s.setAttribute("aria-label",`Prompt von ${e}`);let d=re.has(e),v=le.has(e)&&!q.has(e);s.value=J.get(e)??q.get(e)??"",v&&(s.placeholder="Lade Prompt \u2026"),s.disabled=d,s.addEventListener("input",()=>{J.set(e,s.value),S.textContent=`${V(s.value.length)} / ${V(Y)} Zeichen`});let A=o("div","omoc-body-actions"),m=o("button",`omoc-btn${d?" is-busy":""}`,"Prompt speichern");m.type="button",m.disabled=d;let E=o("button","omoc-btn-ghost","Verwerfen");E.type="button",E.disabled=d;let S=o("span","omoc-charcount",`${V(s.value.length)} / ${V(Y)} Zeichen`);m.addEventListener("click",()=>void gn(e,s.value)),E.addEventListener("click",()=>{let $=q.get(e)??"";J.delete(e),s.value=$,S.textContent=`${V($.length)} / ${V(Y)} Zeichen`}),A.append(m,E,S),c.append(s,A),y.append(c),y.addEventListener("toggle",()=>{y.open?(he.add(e),q.has(e)||mn(e)):(he.delete(e),J.delete(e))}),I.append(y)}return l.append(I),l},Pn=e=>{let n=o("div","omoc-tabpane"),t=o("div","omoc-toolbar"),r=o("button",`omoc-btn${U?" is-busy":""}`,"Fehlende Agents erzeugen");r.type="button",r.disabled=U||!h.trim(),r.addEventListener("click",()=>{bn()}),t.append(r);let a=o("button",`omoc-btn-ghost${x==="update-bundled"?" is-busy":""}`,"Agents aktualisieren");a.type="button",a.disabled=x!==null||U||!h.trim(),a.title="Agent-Doctrine auffrischen (Pack aktualisieren, geb\xFCndelt): Modelle und <!-- custom:begin -->-Bl\xF6cke bleiben erhalten.",a.addEventListener("click",()=>{ve("bundled")}),t.append(a);let i=o("button",`omoc-btn-ghost${x==="fresh-install"?" is-busy":""}`,"Fresh-Install (Pack zur\xFCcksetzen)");i.type="button",i.disabled=x!==null||!h.trim(),i.title="Destruktiv: l\xF6scht das Pack-Verzeichnis, die pack-eigenen Skills und ALLE Agentendateien (inkl. conductor.md, Modelle und custom-Bl\xF6cke). Danach Neuinstallation aus dem geb\xFCndelten Pack.";let f=!1,u=()=>{f=!1,i.textContent="Fresh-Install (Pack zur\xFCcksetzen)",i.classList.remove("is-danger")};i.addEventListener("click",()=>{if(!f){f=!0,i.textContent="Wirklich? Alles zur\xFCcksetzen",i.classList.add("is-danger"),i.focus();return}u(),vn()}),i.addEventListener("blur",u),t.append(i);let l=o("button",`omoc-btn-ghost${x==="deactivate"?" is-busy":""}`,"Pack deaktivieren");l.type="button",l.disabled=x!==null||!h.trim(),l.title="Destruktiv: entfernt Pack-Verzeichnis, pack-eigene Skills und ALLE Agentendateien (inkl. conductor.md, Modelle und custom-Bl\xF6cke). Es wird nichts neu installiert; eigene User-Skills bleiben.";let b=!1,g=()=>{b=!1,l.textContent="Pack deaktivieren",l.classList.remove("is-danger")};l.addEventListener("click",()=>{if(!b){b=!0,l.textContent="Wirklich deaktivieren? Nichts wird neu installiert",l.classList.add("is-danger"),l.focus();return}g(),yn()}),l.addEventListener("blur",g),t.append(l);let R=o("button","omoc-btn-ghost","Zustand neu laden");R.type="button",R.disabled=U,R.addEventListener("click",()=>{pe()}),t.append(R);let I=e.reference.filter(d=>d.kind==="missing-agent").length;if(t.append(o("span","omoc-hint",`${e.agents.length} Agenten \xB7 ${I} fehlen`)),n.append(t),n.append(o("div","omoc-hint","Existierende Agentendateien werden nie ver\xE4ndert \u2014 es werden nur fehlende Dateien neu angelegt. \u201EAgents aktualisieren\u201C frischt die Doctrine-Inhalte auf und beh\xE4lt Modell und <!-- custom:begin -->-Bl\xF6cke.")),!e.packInstalled&&e.installedPackVersion){let d=o("div","omoc-banner is-warning");d.setAttribute("role","status"),d.append(o("span","omoc-glyph","!"));let v=o("div","omoc-banner-body");v.append(o("div","omoc-banner-title","Pack unvollst\xE4ndig")),v.append(o("div","omoc-banner-text",`In ${e.projectDir||h} fehlt oder ist unlesbar: .opencode/oh-my-openchamber/chains.json. \u201EPack aktivieren\u201C repariert die Installation.`)),d.append(v),n.append(d)}let k=new Map;for(let d of tn(e.chains))k.set(d.id,d.model);let y=[...k.keys()],w=e.agents.filter(d=>!k.has(d.id)),c=[...y,...w.map(d=>d.id)],s=o("div","omoc-cards");s.style.display="flex",s.style.flexDirection="column",s.style.gap="8px";for(let d of c)s.append(Mn(d,e,k));if(e.chains.length===0&&e.agents.length===0){let d=o("div","omoc-card"),v=o("div","omoc-card-body");v.append(o("span","omoc-hint","Keine Personas in chains.json gefunden.")),d.append(v),s.append(d)}if(n.append(s),e.chains.length>0){let d=o("details","omoc-details");d.append(o("summary","","chains.json \u2013 Referenz (nur Dokumentation)"));let v=o("div","omoc-doc");v.style.display="flex",v.style.flexDirection="column",v.style.gap="8px";for(let A of e.chains){let m=o("div","omoc-ref-chain");m.append(o("span","omoc-ref-persona",A.persona));for(let E of rn(A))m.append(Rn(E));v.append(m)}if(d.append(v),e.chainsDoc?.trim()){let A=o("pre","omoc-doc omoc-code",e.chainsDoc);d.append(A)}n.append(d)}return n},Cn=()=>{let e=o("div","omoc-tabpane"),n=o("div","omoc-toolbar"),t=o("button","omoc-btn-ghost","Report neu laden");if(t.type="button",t.disabled=D.kind==="loading",t.addEventListener("click",()=>{Me()}),n.append(t),e.append(n),D.kind==="unloaded"||D.kind==="loading"){let c=o("div","omoc-skeleton");D.kind==="unloaded"&&Me();for(let s=0;s<3;s+=1)c.append(o("div","omoc-skeleton-item"));return e.append(c),e}if(D.kind==="failed"){let c=o("div","omoc-banner is-error");c.setAttribute("role","status"),c.append(o("span","omoc-glyph","\xD7"));let s=o("div","omoc-banner-body");return s.append(o("div","omoc-banner-title","Report konnte nicht geladen werden")),s.append(o("div","omoc-banner-text",D.detail)),c.append(s),e.append(c),e}if(D.kind==="none"){let c=o("div","omoc-banner is-info");c.setAttribute("role","status"),c.append(o("span","omoc-glyph","i"));let s=o("div","omoc-banner-body");s.append(o("div","omoc-banner-title","Harness noch nicht gelaufen")),s.append(o("div","omoc-banner-text",`Kein Report im Pack-Verzeichnis (${ee}). Starte den Routing-Harness mit:`));let d=o("code","omoc-command omoc-code",`node ${ee}/evals/run.mjs --project ${h} --suite routing`);return s.append(d),c.append(s),e.append(c),e}let r=D.report,a=r.summary??{},i=a.byCategory??{},f=a.weighted??{},u=o("div","omoc-stats"),l=(c,s)=>{let d=o("div","omoc-stat");return d.append(o("div","omoc-stat-value",c)),d.append(o("div","omoc-stat-label",s)),d};u.append(l(He(a.passRate),"Pass-Rate")),u.append(l(He(a.consistencyPassCubed),"Konsistenz (pass\xB3)"));let b=Object.entries(f).filter(([,c])=>typeof c=="number"),g=b.reduce((c,[,s])=>c+s,0),R=b.length>0?b.map(([c,s])=>`${c} ${Math.round(s/(g||1)*100)}%`).join(" \xB7 "):"\u2013",I=l(R,"Gewichtung (Komposit)");I.classList.add("omoc-weight-stat"),u.append(I),e.append(u);let k=o("div","omoc-chips"),y=Object.entries(i);for(let[c,s]of y){let d=typeof s.n=="number"?s.n:0,v=typeof s.passed=="number"?s.passed:0,A=v===d&&d>0?"success":v===0?"error":"warning";k.append(L(A,`${c} ${v}/${d}`,`${v} von ${d} bestanden`))}y.length===0&&k.append(o("span","omoc-hint","Keine Kategorien im Report.")),e.append(k);let w=r.cases??[];if(w.length>0){let c=o("div","omoc-table-wrap"),s=o("table","omoc-table"),d=o("thead"),v=o("tr");for(let m of["Case","Kategorie","Ergebnis","Fehlgepr\xFCft","Judge"])v.append(o("th","",m));d.append(v),s.append(d);let A=o("tbody");for(let m of w){let E=o("tr");E.append(o("td","omoc-id",m.id??"\u2013")),E.append(o("td","omoc-cat",m.category??"\u2013"));let S=o("td");S.append(L(m.pass===!0?"success":"error",m.pass===!0?"Pass":"Fail")),E.append(S);let $=o("td"),T=[...new Set((m.checks??[]).filter(z=>z?.pass===!1).map(z=>z.type??"unbekannt"))],O=o("span","omoc-mini");if(T.length===0)O.append(o("span","omoc-judge","\u2013"));else for(let z of T)O.append(L("warning",z));$.append(O),E.append($);let M=m.judge,B=o("td");if(M&&(M.routingAccuracy!==void 0||M.briefingAdequacy!==void 0||M.failureClass!==void 0)){let z=[];M.routingAccuracy!==void 0&&z.push(`RA ${M.routingAccuracy}`),M.briefingAdequacy!==void 0&&z.push(`BA ${M.briefingAdequacy}`),M.failureClass&&z.push(M.failureClass);let ue=o("span","omoc-judge",z.join(" \xB7 "));M.notes&&(ue.title=M.notes),B.append(ue)}else B.append(o("span","omoc-judge","\u2013"));E.append(B),A.append(E)}s.append(A),c.append(s),e.append(c)}else e.append(o("span","omoc-hint","Der Report enth\xE4lt keine Cases."));return e},N=o("input","omoc-input omoc-code");N.type="text";N.value=h;N.spellcheck=!1;N.placeholder=Pe;N.setAttribute("aria-label","Projekt-Verzeichnis");var G=o("input","omoc-input omoc-code");G.type="text";G.value=ee;G.spellcheck=!1;G.placeholder=Ce;G.setAttribute("aria-label","Pack-Repository");var be=null,Ke=()=>{we=!0,be&&clearTimeout(be),be=setTimeout(()=>{be=null,we&&(we=!1,fn())},450)};N.addEventListener("input",Ke);G.addEventListener("input",Ke);var Z=o("button","omoc-tab","Agents & Modelle");Z.type="button";var Q=o("button","omoc-tab","Harness-Report");Q.type="button";var ae=o("div","omoc-pane"),Ue=e=>{W=e,p()};Z.addEventListener("click",()=>Ue("agents"));Q.addEventListener("click",()=>Ue("report"));var Te=o("div","omoc-head");Te.append(o("h1","omoc-title","oMoC Pack Manager"));var Je=o("div","omoc-fields"),Le=o("div","omoc-field");Le.append(o("span","","Projekt-Verzeichnis"));Le.append(N);var $e=o("div","omoc-field");$e.append(o("span","","Pack-Repository"));$e.append(G);Je.append(Le,$e);Te.append(Je);var Ze=o("div","omoc-bannerhost"),We=o("div","omoc-packbanner"),Se=o("div","omoc-tabs");Se.setAttribute("role","tablist");Se.append(Z,Q);var Ye=o("div","omoc");Ye.append(Te,We,Ze,Se,ae);var Qe=document.createElement("style");Qe.textContent=sn;document.head.append(Qe);Be.replaceChildren(Ye);var p=()=>{Ze.replaceChildren(...F?[xn(F)]:[]);let e=[];if(_.kind==="ready"&&W==="agents"){let n=_n(_.state);n&&e.push(n),e.push(kn(_.state));let t=wn(_.state);t&&e.push(t)}We.replaceChildren(...e),Z.setAttribute("aria-selected",String(W==="agents")),Q.setAttribute("aria-selected",String(W==="report")),Z.classList.toggle("is-active",W==="agents"),W==="agents"?(Z.textContent="Agents & Modelle",Q.textContent="Harness-Report",_.kind==="connecting"||_.kind==="loading"?ae.replaceChildren(Tn("Verbinde mit Dienst \u2026")):_.kind==="failed"?ae.replaceChildren(Ln(_.title,_.detail)):ae.replaceChildren(Pn(_.state))):(Z.textContent="Agents & Modelle",Q.textContent="Harness-Report",ae.replaceChildren(Cn()))},Tn=e=>{let n=o("div","omoc-skeleton");for(let t=0;t<3;t+=1)n.append(o("div","omoc-skeleton-item"));return n.append(o("span","omoc-hint",e)),n},Ln=(e,n)=>{let t=o("div","omoc-banner is-error");t.setAttribute("role","status"),t.append(o("span","omoc-glyph","\xD7"));let r=o("div","omoc-banner-body");r.append(o("div","omoc-banner-title",e)),r.append(o("div","omoc-banner-text",n));let a=o("button","omoc-banner-action","Erneut versuchen");return a.type="button",a.addEventListener("click",()=>{pe()}),r.append(a),t.append(r),t};(async()=>{p();let e=await Oe.whenReady;e.directory&&!X.get(ye)&&(h=e.directory,N.value=h,X.set(ye,h)),_={kind:"loading"},p(),pe()})();})();
