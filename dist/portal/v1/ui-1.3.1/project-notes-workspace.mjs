import {createProjectNotesHost} from './project-notes-controller.mjs?v=1.3.10';
const FIRMS=Object.freeze({vision_accounts:'Vision Accounts',legalkey:'LegalKey',northreach:'Northreach',amplify:'Amplify',umber:'Umber',smartketing:'Smartketing'});
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** Aggregate already-scoped internal threads; "Todas" never creates a broader note scope. */
export function createProjectNotesWorkspace({client,storage,getContext,onChange,onConvertTask,waitForAuthorization}={}){
 const records=new Map();let entry=null,selected='all',disposed=false,queued=false;
 const context=()=>{let c;try{c=getContext()||{};}catch{c={};}const firms=Object.keys(FIRMS).filter(k=>Array.isArray(c.firmKeys)&&c.firmKeys.includes(k));const valid=c.allowed===true&&UUID.test(c.owner||'')&&UUID.test(c.projectId||'')&&Number.isSafeInteger(c.epoch)&&(!c.activeFirm||firms.includes(c.activeFirm));return {...c,firms,key:valid?JSON.stringify([c.owner,c.epoch,c.projectId,c.accessRevisionKey||'',firms]):null};};
 const current=captured=>!disposed&&captured===entry&&entry!==null&&context().key===entry.key;
 const notify=()=>{if(disposed||queued)return;queued=true;queueMicrotask(()=>{queued=false;if(!disposed)onChange?.();});};
 function reset(){for(const r of records.values())r.host.dispose();records.clear();entry=null;selected='all';}
 function sync(){const c=context();if(c.key!==(entry?.key??null)){reset();if(c.key)entry={key:c.key,owner:c.owner,epoch:c.epoch,projectId:c.projectId,firms:c.firms};}return c;}
 function record(firm){sync();if(!entry||!entry.firms.includes(firm))return null;if(records.has(firm))return records.get(firm);const captured=entry,r={host:null,scheduled:false,entry:captured,firm};records.set(firm,r);
 r.host=createProjectNotesHost({client,storage,waitForAuthorization,getContext:()=>{const c=context();return {allowed:current(captured)&&records.get(firm)===r,owner:captured.owner,epoch:captured.epoch,firmKey:firm,projectId:captured.projectId,busy:c.busy===true,blocked:c.blocked===true};},onChange:notify,onDenied:notify,onConvertTask:value=>{if(current(captured)&&value?.projectId===captured.projectId&&value?.firmKey===firm)onConvertTask?.(value);}});return r;}
 function journalCleared(){try{return typeof storage?.getItem==='function'&&storage.getItem('unara-project-notes:v1:'+entry?.owner)===null;}catch{return false;}}
 function loadable(r){const s=r.host.getState();return s.phase==='idle'||s.phase==='pending_other'&&journalCleared();}
 function ensureLoaded(){sync();if(!entry)return false;for(const firm of entry.firms){const r=record(firm);if(!context().busy&&!r.scheduled&&loadable(r)){r.scheduled=true;queueMicrotask(()=>{r.scheduled=false;if(current(r.entry)&&loadable(r)&&!context().busy)void r.host.load();});}}return true;}
 async function refresh(){sync();if(!entry||context().busy)return false;const captured=entry,all=await Promise.allSettled(entry.firms.map(f=>record(f).host.load()));return current(captured)&&all.every(r=>r.status==='fulfilled'&&r.value!==false);}
 function getState(){sync();const states={};if(entry)for(const firm of entry.firms)states[firm]=record(firm).host.getState();return {projectId:entry?.projectId||null,busy:context().busy===true||Object.values(states).some(s=>s.busy),pending:Object.values(states).some(s=>s.pending),states};}
 function render({document,legacyNotes=[]}={}){
  const c=sync();ensureLoaded();const el=(tag,props={},...children)=>{const n=document.createElement(tag);for(const[k,v]of Object.entries(props)){if(k==='text')n.textContent=String(v??'');else if(k==='class')n.className=v;else if(k in n)n[k]=v;else n.setAttribute(k,String(v));}for(const child of children.flat())if(child!=null)n.append(child.nodeType?child:document.createTextNode(String(child)));return n;};
  const root=el('section',{class:'project-notes-workspace','aria-label':'Notas internas del proyecto'}),captured=entry;
  root.append(el('header',{class:'pnw-heading'},el('div',{},el('h2',{text:'Notas internas'}),el('p',{text:'Conversaciones y acuerdos del equipo. Este contenido no se muestra en el portal del cliente.'}))));
  if(!entry){root.append(el('p',{role:'status',text:'No se confirmó el acceso a las notas de este proyecto.'}));return root;}
  const activeFirm=c.activeFirm&&entry.firms.includes(c.activeFirm)?c.activeFirm:null;const choice=activeFirm||selected;
  const nav=el('nav',{class:'pnw-tabs','aria-label':'Notas por empresa'});
  for(const [firm,label]of [['all','Todas las empresas'],...Object.entries(FIRMS)]){const b=el('button',{type:'button',text:label,disabled:c.busy===true||Boolean(activeFirm&&firm!==activeFirm)||firm!=='all'&&!entry.firms.includes(firm),'aria-pressed':String(choice===firm),'data-focus-key':'notes:'+entry.projectId+':folder:'+firm});b.onclick=()=>{if(root.isConnected&&current(captured)&&!b.disabled){selected=firm;notify();}};nav.append(b);}root.append(nav);
  const show=choice==='all'?entry.firms:[choice];
  if(!show.length)root.append(el('p',{role:'status',text:'Confirma el ámbito del proyecto para consultar sus notas.'}));
  for(const firm of show){const r=record(firm);if(!r)continue;root.append(el('section',{class:'pnw-company'},el('h3',{text:FIRMS[firm]}),r.host.render({document})));}
  if(choice==='all'&&legacyNotes.length){const old=el('section',{class:'pnw-legacy'},el('h3',{text:'Notas anteriores'}));for(const note of legacyNotes){if(note.project_id!==entry.projectId||typeof note.body!=='string')continue;old.append(el('article',{},el('p',{text:note.body}),el('small',{text:typeof note.created_at==='string'&&Number.isFinite(Date.parse(note.created_at))?new Intl.DateTimeFormat('es-MX',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Mexico_City'}).format(new Date(note.created_at)):''})));}root.append(old);}
  return root;
 }
 return Object.freeze({ensureLoaded,refresh,load:refresh,render,getState,reset,dispose(){if(disposed)return;reset();disposed=true;}});
}
