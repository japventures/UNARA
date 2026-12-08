const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const keys=['v','owner','id','projectId','templateId','templateRevision','expectedRevision','state','startOn','ackRevision'];
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const id=v=>typeof v==='string'&&UUID.test(v);
const positive=v=>Number.isSafeInteger(v)&&v>=1&&v<2147483647;
const date=v=>v===null||typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
function valid(v,owner){return object(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k))&&v.v===1&&v.owner===owner&&id(v.owner)&&id(v.id)&&id(v.projectId)&&id(v.templateId)&&positive(v.templateRevision)&&Number.isSafeInteger(v.expectedRevision)&&v.expectedRevision>=0&&v.expectedRevision<2147483646&&['active','contracted','undecided'].includes(v.state)&&date(v.startOn)&&(v.ackRevision===null||positive(v.ackRevision)&&v.ackRevision>v.expectedRevision);}
const key=owner=>'unara-service-write:'+owner;
// Aborting a transport never proves that a database transaction was rolled back.
function deadline(work,ms,abort){let timer;return Promise.race([Promise.resolve().then(work),new Promise((_,reject)=>{timer=setTimeout(()=>{abort();const e=Error('No se pudo confirmar el resultado dentro del plazo.');e.unknown=true;reject(e);},ms);})]).finally(()=>clearTimeout(timer));}
function inspect(p,data){
 const service=data?.services?.find(s=>s.id===p.id),instance=data?.instances?.find(s=>s.service_id===p.id);
 if(!service||!positive(service.revision)||service.revision<=p.expectedRevision)return 'unknown';
 const target=service.project_id===p.projectId&&service.template_id===p.templateId&&instance?.template_id===p.templateId;
 const payload=target&&service.active===(p.state==='active')&&instance.state===p.state&&instance.template_revision===p.templateRevision&&(service.start_on??null)===p.startOn;
 const baseline=p.ackRevision??p.expectedRevision+1;
 if(service.revision>baseline)return 'later';
 if(service.revision<baseline)return 'unknown';
 if(!payload)return 'unknown';
 if(p.state==='active'){
  if(instance.materialized!==true||!Array.isArray(instance.snapshot?.stages)||instance.snapshot.stages.length===0)return 'unknown';
  for(const stage of instance.snapshot.stages){const matches=(data.stages||[]).filter(s=>s.service_id===p.id&&s.template_key===stage.key);if(matches.length!==1||!Array.isArray(stage.tasks)||stage.tasks.length===0)return 'unknown';for(const task of stage.tasks)if((data.tasks||[]).filter(t=>t.stage_id===matches[0].id&&t.template_key===task.key).length!==1)return 'unknown';}
 }
 return 'confirmed';
}
export function createServiceWriteGuard({storage,getContext,write,refresh,getSnapshot,onChange,onBusy}={}){
 if(typeof getContext!=='function'||typeof write!=='function'||typeof refresh!=='function'||typeof getSnapshot!=='function')throw TypeError('Falta el contexto de servicios.');
 let owner=null,pending=null,fault=false,active=null,generation=0,message='';
 const context=()=>getContext()||{};
 const allowed=c=>c.allowed===true&&id(c.owner)&&Number.isSafeInteger(c.epoch);
 const notify=()=>{try{onChange?.();}catch{/* A rendering failure cannot retain the write lock. */}};
 function restore(){
  const c=context();if(!allowed(c))return false;if(owner===c.owner)return true;
  interrupt();owner=c.owner;pending=null;fault=false;message='';
  try{if(!storage?.getItem||!storage?.setItem||!storage?.removeItem)throw Error();const raw=storage.getItem(key(owner));if(raw!==null){if(raw.length>3000)throw Error();const p=JSON.parse(raw);if(!valid(p,owner))throw Error();pending=Object.freeze(p);message='Hay un servicio pendiente de confirmar. Consulta su resultado antes de guardar otro.';}}
  catch{fault=true;message='No se pudo recuperar el intento de esta pestaña. La edición de servicios está bloqueada.';}
  return true;
 }
 function persist(value){if(fault||!valid(value,owner))throw Error('No se pudo preparar el intento de servicio.');const raw=JSON.stringify(value);storage.setItem(key(owner),raw);if(storage.getItem(key(owner))!==raw)throw Error('No se pudo conservar el intento de servicio.');pending=Object.freeze(value);}
 function retire(){storage.removeItem(key(owner));if(storage.getItem(key(owner))!==null)throw Error('Falta confirmar el resultado en esta pestaña.');pending=null;fault=false;}
 function interrupt(){++generation;if(active){const old=active;active=null;old.open=false;old.abort.abort();try{onBusy?.(false,old);}catch{/* The former host may already be disposed. */}}owner=null;pending=null;fault=false;message='';}
 async function run(mutate){
  const c=context();if(!restore()||active||c.busy||fault||!pending)return false;
  const captured=pending,token={owner:c.owner,epoch:c.epoch,generation:++generation,abort:new AbortController(),open:true};active=token;
  const live=()=>active===token&&token.open&&token.generation===generation&&allowed(context())&&context().owner===token.owner&&context().epoch===token.epoch;
  const stop=()=>{token.open=false;token.abort.abort();};
  let attempted=false,acknowledged=false;
  try{
   onBusy?.(true,token);message=mutate?'Enviando servicio…':'Consultando resultado del servicio…';notify();
   if(mutate){
    attempted=true;const dto=await deadline(()=>{if(!live())throw Error('El contexto cambió antes del envío.');return write(captured,token.abort.signal,live);},45000,stop);if(!live())return false;
    const s=dto?.service,i=dto?.instance;
    if(!s||!i||s.id!==captured.id||s.project_id!==captured.projectId||s.template_id!==captured.templateId||!positive(s.revision)||s.revision<=captured.expectedRevision||s.active!==(captured.state==='active')||i.service_id!==captured.id||i.template_id!==captured.templateId||i.template_revision!==captured.templateRevision||i.state!==captured.state)throw Error('El servicio pudo guardarse, pero su respuesta no quedó confirmada.');
    acknowledged=true;persist({...captured,ackRevision:s.revision});message='Confirmando el servicio guardado…';notify();
   }
   const loaded=await deadline(()=>{if(!live())throw Error('El contexto cambió antes de la consulta.');return refresh({gate:live,signal:token.abort.signal});},30000,stop);if(!live())return false;
   if(loaded!==true)throw Error('No se pudo completar la consulta del servicio.');
   const outcome=inspect(pending,getSnapshot());
   if(outcome==='unknown'){message='El resultado sigue sin confirmarse. Consulta de nuevo antes de guardar otro servicio.';return false;}
   retire();message=outcome==='confirmed'?'Servicio confirmado.':'El servicio tiene una revisión posterior. Se muestran los datos actuales; no se repetirá el guardado.';return true;
  }catch(error){
   if(active===token&&owner===token.owner){
    if(mutate&&attempted&&!acknowledged&&!error.unknown&&error.confirmedRejection===true){try{retire();}catch{fault=true;}}
    message=pending?'No se pudo confirmar el resultado. El intento original se conservó; consulta antes de guardar otro servicio.':error.message||'No se guardó el servicio.';
   }
   return false;
  }finally{
   stop();if(active===token){active=null;try{onBusy?.(false,token);}catch{/* Release this guard even if the host has been disposed. */}const now=context();if(now.owner===token.owner&&now.epoch===token.epoch&&now.allowed===true)notify();}
  }
 }
 function start({id:serviceId,projectId,template,selection,expectedRevision=0}){
  if(!restore()||active||pending||fault||context().busy)return false;
  const p={v:1,owner,id:serviceId,projectId,templateId:template?.id,templateRevision:template?.revision,expectedRevision,state:selection?.state,startOn:selection?.start_on||null,ackRevision:null};
  try{persist(p);}catch(error){fault=true;message=error.message||'No se pudo conservar el intento. No se envió el guardado.';notify();return false;}
  void run(true);return true;
 }
 return Object.freeze({restore,start,query:()=>run(false),interrupt,getState:()=>({busy:Boolean(active),blocked:Boolean(pending)||fault,pending:pending?{...pending}:null,message})});
}
