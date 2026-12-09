import {createCompanyLifecycleData} from './company-lifecycle-data.mjs';
import {decodeArchiveReceipt} from './archive-data.mjs';
export function createCompanyArchiveWorkspace({client,storage,getContext,onChange=()=>{},onExit=()=>{},waitForAuthorization}={}){
 const data=createCompanyLifecycleData(client,{waitForAuthorization});let state=null,generation=0;
 const current=s=>state===s&&getContext().allowed===true&&getContext().adminCandidate===true&&getContext().owner===s.owner&&getContext().firmKey===s.firmKey&&getContext().epoch===s.epoch&&getContext().accessRevisionKey===s.accessRevisionKey;
 const key=s=>'company-archive:'+s.owner+':'+s.firmKey;
 const notify=()=>onChange();
 async function load(){const s=state;if(!s||!current(s)||s.busy)return;s.busy=true;s.message='';notify();try{const m=await data.manifest(s.firmKey,s.owner,()=>current(s));s.scope={owner:s.owner,firmKey:s.firmKey,fingerprint:m.permission_fingerprint};s.enabled=m.enabled===true;const d=await data.details(s.kind,s.id,s.scope,()=>current(s));if(!current(s))return;s.record=d.record;const saved=storage.getItem(key(s));if(saved){const p=JSON.parse(saved);if(p.owner!==s.owner||p.firmKey!==s.firmKey||p.id!==s.id||p.kind!==s.kind)throw Error('Hay una operación pendiente para otra ficha de esta empresa.');s.pending=p;}s.ready=true;}catch(e){if(current(s)){s.ready=false;s.message=e.message;}}finally{if(current(s)){s.busy=false;notify();}}}
 async function settle(s,result){
  const p=s.pending;decodeArchiveReceipt(result,p.intent);if(!current(s))return;const d=await data.details(s.kind,s.id,s.scope,()=>current(s));if(!current(s))return;
  if(d.record.canonical_revision<result.canonical_revision||d.record.archive_revision<result.archive_revision||d.record.archive_revision===result.archive_revision&&d.record.archived!==result.archived)throw Error('Falta confirmar la versión guardada.');
  if(storage.getItem(key(s))!==JSON.stringify(p))throw Error('La referencia pendiente cambió.');storage.removeItem(key(s));if(storage.getItem(key(s))!==null)throw Error('Falta retirar la referencia confirmada.');s.pending=null;s.record=d.record;s.message='Guardado confirmado.';
 }
 async function execute(consult=false){const s=state;if(!s||!current(s)||s.busy||!s.ready)return;s.busy=true;s.message='';let newReference=null,sent=false;notify();try{
  if(!navigator.locks?.request)throw Error('Este navegador no permite coordinar el guardado entre pestañas.');
  await navigator.locks.request(key(s),{mode:'exclusive',ifAvailable:true},async lock=>{if(!lock)throw Error('Otra pestaña está guardando.');if(!current(s))return;
   if(consult){if(!s.pending)throw Error('No hay una operación pendiente.');const r=await data.archiveStatus(s.pending.intent.requestId,s.scope,()=>current(s));if(!r.found){s.message='El servidor todavía no confirma esta operación. Conservamos su referencia.';return;}await settle(s,r.result);return;}
   if(storage.getItem(key(s))!==null)throw Error('Consulta primero la operación pendiente.');const r=s.record;if(!s.enabled||!(r.archived?r.can_restore:r.can_archive))throw Error(r.archive_blocked_reason==='open_tasks'?'No se puede archivar: hay tareas abiertas.':'Esta acción no está disponible con tu acceso.');
   const requestId=crypto.randomUUID(),intent={version:1,owner:s.owner,requestId,kind:s.kind,id:r.canonical_id,expectedCanonicalRevision:r.canonical_revision,expectedArchiveRevision:r.archive_revision,archived:!r.archived};
   s.pending={owner:s.owner,firmKey:s.firmKey,kind:s.kind,id:s.id,intent};const raw=JSON.stringify(s.pending);newReference=raw;storage.setItem(key(s),raw);if(storage.getItem(key(s))!==raw)throw Error('No se pudo conservar la referencia de guardado.');
   sent=true;const result=await data.archive({requestId,kind:s.kind,id:r.canonical_id,canonicalRevision:r.canonical_revision,archiveRevision:r.archive_revision,scopeDigest:r.scope_digest,archived:intent.archived},s.scope,()=>current(s));await settle(s,result);
  });
 }catch(e){if(current(s)){if(newReference&&(!sent||e.notAttempted===true||e.confirmedRejection===true)){try{const saved=storage.getItem(key(s));if(saved===newReference){storage.removeItem(key(s));if(storage.getItem(key(s))===null)s.pending=null;}else if(saved===null)s.pending=null;}catch{}}s.message=e.message+(s.pending?' Consulta el resultado antes de intentar otra operación.':'');}}finally{if(current(s)){s.busy=false;notify();}}}
 function render(document){const s=state,root=document.createElement('section');if(!s||!current(s))return root;const el=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n;};const button=(label,fn,disabled=false)=>{const n=el('button',label);n.type='button';n.disabled=s.busy||disabled;n.addEventListener('click',()=>{if(!n.disabled&&current(s))fn();});return n;};
  root.append(el('h3',s.record?.archived?'Restaurar registro':'Archivar registro'),el('p',s.message||'Se conservarán el historial y las relaciones del registro.'));
  if(s.record?.archive_blocked_reason==='open_tasks')root.append(el('p','No se puede archivar mientras existan tareas pendientes, en curso o bloqueadas.'));
  root.append(button('Volver',()=>onExit(),!!s.pending),button('Actualizar',load,!!s.pending));
  if(s.pending)root.append(button('Consultar resultado',()=>execute(true)));else root.append(button(s.record?.archived?'Confirmar restauración':'Confirmar archivo',()=>execute(false),!s.ready||!s.enabled||!(s.record?.archived?s.record?.can_restore:s.record?.can_archive)));return root;
 }
 return{open(kind,id){const c=getContext();state={...c,kind,id,busy:false,ready:false,pending:null};generation++;void load();},render,load,getState:()=>({busy:state?.busy===true,pending:!!state?.pending}),reset(){generation++;state=null;},dispose(){state=null;}};
}
