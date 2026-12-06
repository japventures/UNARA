import {createAmplifyDailyLogsData} from './am-daily-logs-data.mjs';
import {renderAmplifyDailyLogs} from './am-daily-logs.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const id=value=>typeof value==='string'&&UUID.test(value);
const nowDate=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const freshView=()=>({mode:'list',query:'',includeArchived:false,archiveId:null,draft:null});
export function createAmplifyDailyLogsController({client,storage,getContext,onChange,beginMutation,onFiles}={}){
 const api=createAmplifyDailyLogsData(client),views=new Map();let pane=null,read=0,disposed=false;
 const key=(c,serviceId)=>c.owner+':'+c.project.id+':'+serviceId;
 const storageKey=(c,serviceId)=>'unara-am-daily-pending-v1:'+key(c,serviceId);
 const get=()=>{const c=getContext();return c?.allowed&&id(c.owner)&&id(c.project?.id)?c:null;};
 const pending=(c,serviceId)=>{try{const raw=storage?.getItem(storageKey(c,serviceId));if(!raw||raw.length>500)return null;const value=JSON.parse(raw);return id(value.id)&&Number.isSafeInteger(value.expectedRevision)&&value.expectedRevision>=0&&['save','archive'].includes(value.action)?value:null;}catch{return null;}};
 function savePending(c,serviceId,value){if(!storage)throw Error('No se pudo conservar la referencia del reporte.');const raw=JSON.stringify(value);storage.setItem(storageKey(c,serviceId),raw);if(storage.getItem(storageKey(c,serviceId))!==raw)throw Error('No se pudo conservar la referencia del reporte.');}
 function clearPending(c,serviceId){try{storage?.removeItem(storageKey(c,serviceId));}catch{}}
 function notify(){if(!disposed)try{onChange?.();}catch{}}
 function sync(){
  const c=get();if(!c)return null;const services=(c.services||[]).filter(s=>s.project_id===c.project.id&&s.firm_key==='amplify'&&s.active===true);
  if(!pane||pane.owner!==c.owner||pane.epoch!==c.epoch||pane.context!==c.context||pane.projectId!==c.project.id){++read;pane={owner:c.owner,epoch:c.epoch,context:c.context,projectId:c.project.id,serviceId:services.length===1?services[0].id:null,status:'idle',snapshot:null,message:'',scheduled:false};}
  if(pane.serviceId&&!services.some(s=>s.id===pane.serviceId)){++read;pane.serviceId=null;pane.status='idle';pane.snapshot=null;}
  return {...c,services};
 }
 function current(c,serviceId,ticket){const next=get();return !disposed&&ticket===read&&pane?.serviceId===serviceId&&next?.owner===c.owner&&next.epoch===c.epoch&&next.context===c.context&&next.project.id===c.project.id&&next.services.some(s=>s.id===serviceId&&s.project_id===c.project.id&&s.firm_key==='amplify'&&s.active===true);}
 function view(c,serviceId){const k=key(c,serviceId);if(!views.has(k))views.set(k,freshView());return views.get(k);}
 async function load(){
  const c=sync(),serviceId=pane?.serviceId;if(!c||!serviceId||c.busy||pane.status==='loading')return;
  const ticket=++read,isCurrent=()=>current(c,serviceId,ticket),v=view(c,serviceId),intent=pending(c,serviceId),include=v.includeArchived===true;
  pane={...pane,status:'loading',snapshot:null,scheduled:false};notify();
  try{
   let snapshot=await api.load(c.project.id,serviceId,{includeArchived:include||intent?.action==='archive',limit:intent?500:(v.limit||100),isCurrent});
   if(!isCurrent())return;
   if(intent){const row=snapshot.logs.find(row=>row.id===intent.id);if(row&&row.revision>intent.expectedRevision&&(intent.action!=='archive'||row.archived)){
    clearPending(c,serviceId);const input=v.draft?.input,matching=!input||row.log_date===input.log_date&&row.work_completed===input.work_completed&&row.crew_hours===input.crew_hours&&(row.blockers??null)===(input.blockers??null)&&(row.next_steps??null)===(input.next_steps??null)&&JSON.stringify([...row.attachment_ids].sort())===JSON.stringify([...(input.attachment_ids||[])].sort());
    const keepDraft=intent.action==='save'&&intent.expectedRevision>0&&input&&!matching;
    views.set(key(c,serviceId),keepDraft?{...v,archiveId:null}:{...v,mode:'list',archiveId:null,draft:null});pane.message=keepDraft?'El reporte cambió. Se conserva tu borrador para revisión.':'La lectura actual del reporte está confirmada.';
    snapshot=await api.load(c.project.id,serviceId,{includeArchived:include,limit:v.limit||100,isCurrent});if(!isCurrent())return;
   }else pane.message='Todavía no se confirmó la operación anterior. Conserva la referencia y actualiza antes de guardar otra vez.';}
   pane={...pane,status:'ready',snapshot};
  }catch(error){if(isCurrent())pane={...pane,status:'error',snapshot:null,message:error.message||'No se pudo consultar la bitácora.'};}
  finally{if(isCurrent())notify();}
 }
 function setView(next){const c=sync();if(!c||!pane.serviceId||c.busy)return;views.set(key(c,pane.serviceId),structuredClone(next));}
 async function write(input,archive=false){
  const c=sync(),serviceId=pane?.serviceId;if(!c||!serviceId||c.busy||pane.status!=='ready'||pending(c,serviceId))return;
  if(input.projectId!==c.project.id||input.serviceId!==serviceId)return;
  const old=view(c,serviceId),logId=input.id||globalThis.crypto.randomUUID(),expected=input.expectedRevision;
  if(!id(logId)||!Number.isSafeInteger(expected)||expected<0)return;
  const intent={id:logId,expectedRevision:expected,action:archive?'archive':'save'},ticket=read,isCurrent=()=>current(c,serviceId,ticket);let release;
  try{
   savePending(c,serviceId,intent);
   if(!archive)views.set(key(c,serviceId),{...old,draft:{...old.draft,id:logId,input:structuredClone(input.input)}});
   release=beginMutation(c);if(typeof release!=='function'){clearPending(c,serviceId);return;}
   pane.message=archive?'Archivando el reporte…':'Guardando el reporte…';notify();
   if(archive)await api.archive({id:logId,projectId:c.project.id,serviceId,expectedRevision:expected},isCurrent);
   else await api.save({id:logId,projectId:c.project.id,serviceId,expectedRevision:expected,input:input.input},isCurrent);
   if(!isCurrent())return;pane.message='El servidor recibió la operación; confirmando la lectura…';
  }catch(error){if(!isCurrent())return;if(error.confirmedRejection)clearPending(c,serviceId);pane.message=error.message||'No se pudo confirmar el resultado. Actualiza la bitácora.';}
  finally{try{release?.();}catch{}if(isCurrent()){pane.status='idle';notify();queueMicrotask(()=>{if(isCurrent())void load();});}}
 }
 function render(document){
  const c=sync();if(!c)return renderAmplifyDailyLogs({document,project:null,services:[],status:'idle',canEdit:false});
  const serviceId=pane.serviceId,v=serviceId?view(c,serviceId):freshView(),blocked=Boolean(serviceId&&pending(c,serviceId));
  const setMode=next=>{if(c.busy||blocked)return;views.set(key(c,serviceId),next);notify();};
  const element=renderAmplifyDailyLogs({document,project:c.project,services:c.services,serviceId,snapshot:pane.snapshot,status:pane.status,message:pane.message,busy:c.busy,saveBlocked:blocked,canEdit:c.canEdit===true,view:v,
   onViewChange:setView,
   onServiceSelect:value=>{if(c.busy||blocked)return;++read;pane={...pane,serviceId:value,status:'idle',snapshot:null,message:'',scheduled:false};notify();},
   onNew:()=>setMode({...v,mode:'edit',draft:{id:null,projectId:c.project.id,serviceId,expectedRevision:0,input:{log_date:nowDate(),work_completed:'',crew_hours:null,blockers:null,next_steps:null,attachment_ids:[]}}}),
   onEdit:row=>setMode({...v,mode:'edit',draft:{id:row.id,projectId:c.project.id,serviceId,expectedRevision:row.revision,input:{log_date:row.log_date,work_completed:row.work_completed,crew_hours:row.crew_hours,blockers:row.blockers,next_steps:row.next_steps,attachment_ids:[...row.attachment_ids]},attachments:row.attachments}}),
   onSave:input=>write(input,false),onArchive:row=>write({id:row.id,projectId:c.project.id,serviceId,expectedRevision:row.revision},true),
   onReload:()=>{if(c.busy)return;pane.status='idle';void load();},
   onCancel:()=>setMode({...v,mode:'list',draft:null}),onDiscard:()=>setMode({...v,mode:'list',draft:null}),
   onFilterChange:filter=>{if(c.busy||blocked)return;views.set(key(c,serviceId),{...v,includeArchived:filter.includeArchived===true,limit:filter.limit||100});pane.status='idle';void load();},
   onOpenFiles:()=>{if(!c.busy)onFiles?.(c.project.id);}
  });
  if(serviceId&&pane.status==='idle'&&!pane.scheduled){pane.scheduled=true;queueMicrotask(()=>{if(!disposed&&pane?.serviceId===serviceId){pane.scheduled=false;void load();}});}
  return element;
 }
 return Object.freeze({render,reset(clearViews=false){++read;pane=null;if(clearViews)views.clear();},dispose(){disposed=true;++read;pane=null;views.clear();}});
}
