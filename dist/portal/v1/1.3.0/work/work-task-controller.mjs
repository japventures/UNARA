import { validateWorkTaskPatch } from './work-index.mjs';
import { STATUSES } from './model.mjs';

/** Controller for the existing authorized core. The host supplies the ordinary
 * atomic CAS adapter and its session/epoch guard; this module grants no access.
 * Keep the last confirmed canonical core, never a fabricated optimistic row.
 */
const collections=['projects','services','stages','tasks'];
const fields=['status','due_on','assignee_label'];
const empty=()=>({projects:[],services:[],stages:[],tasks:[]});
const messages={
 validation:'Revisa los cambios de la tarea.',
 conflict:'La tarea cambió. Actualiza y revisa la edición antes de continuar.',
 unavailable:'No se pudo cargar o guardar el trabajo. Actualiza antes de continuar.',
 confirmation_unknown:'No se pudo confirmar el guardado. Actualiza y revisa la tarea antes de volver a editarla.',
 reload_required:'Actualiza y revisa las tareas antes de volver a editarlas.',
 not_loaded:'Carga las tareas antes de editar.',
 busy:'Espera a que termine la operación actual.',
 stale:'La sesión cambió. Esta instancia ya no puede continuar.',
 disposed:'Esta instancia está cerrada.',
};
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const id=value=>typeof value==='string'&&value.length>0;
const revision=value=>Number.isSafeInteger(value)&&value>=1&&value<=2147483647;
const nullableText=value=>value===null||typeof value==='string';
function failure(code,requiresReload=false){
 const safe=Object.hasOwn(messages,code)?code:'unavailable';
 const error=new Error(messages[safe]);error.code=safe;error.requiresReload=requiresReload;return error;
}
function freeze(value,seen=new WeakSet()){
 if(value&&typeof value==='object'&&!seen.has(value)){
  seen.add(value);for(const child of Object.values(value))freeze(child,seen);Object.freeze(value);
 }return value;
}
function canonicalData(raw){
 if(!object(raw)||collections.some(name=>!Array.isArray(raw[name])))throw failure('unavailable',true);
 const data=structuredClone(raw);
 for(const name of collections){
  const ids=new Set();
  for(const row of data[name]){
   if(!object(row)||!id(row.id)||ids.has(row.id))throw failure('unavailable',true);
   ids.add(row.id);
   if(name==='tasks'&&(!revision(row.revision)||!id(row.stage_id)||typeof row.status!=='string'||!Object.hasOwn(STATUSES,row.status)||!nullableText(row.due_on)||!nullableText(row.assignee_label)))throw failure('unavailable',true);
  }
 }
 // Additional authorized host core data (e.g. sharing) survives each refresh.
 return freeze(data);
}
function hierarchy(data,taskId){
 const task=data.tasks.find(row=>row.id===taskId);
 const stage=task&&data.stages.find(row=>row.id===task.stage_id);
 const service=stage&&data.services.find(row=>row.id===stage.service_id);
 const project=service&&data.projects.find(row=>row.id===service.project_id);
 if(!task||!stage||!service||!project||service.active!==true||project.status!=='active')return null;
 return {task,stage,service,project};
}
const sameFields=(a,b)=>fields.every(field=>Object.hasOwn(a,field)&&a[field]===b[field]);
function ackMatches(ack,previous,expected){
 return object(ack)&&ack.id===previous.id&&ack.revision===previous.revision+1&&
  (!Object.hasOwn(ack,'stage_id')||ack.stage_id===previous.stage_id)&&sameFields(ack,expected);
}

export function createWorkTaskController({adapter,isCurrent=()=>true}={}){
 if(typeof adapter?.loadCore!=='function'||typeof adapter?.updateTask!=='function'||typeof isCurrent!=='function')throw failure('validation');
 let disposed=false,loaded=false,writing=false,readGeneration=0,writeGeneration=0;
 let state=freeze({status:'idle',data:empty(),error:null,message:null,requiresReload:false});
 const listeners=new Set();
 const current=()=>{if(disposed)return false;try{return isCurrent()===true;}catch{return false;}};
 const active=()=>{if(disposed)throw failure('disposed');if(!current())throw failure('stale');};
 function emit(patch){state=freeze({...state,...patch});for(const listener of listeners)try{listener(state);}catch{}return state;}
 function report(error){if(error.requiresReload)loaded=false;return emit({status:'error',error:{code:error.code,message:error.message,requiresReload:error.requiresReload},message:null,requiresReload:error.requiresReload});}

 async function load(){
  active();if(writing)throw failure('busy');
  const ticket=++readGeneration;emit({status:'loading',error:null,message:null});
  try{
   if(!current()||ticket!==readGeneration)return state;
   const raw=await adapter.loadCore();
   if(!current()||ticket!==readGeneration)return state;
   const data=canonicalData(raw);loaded=true;
   return emit({status:'idle',data,error:null,message:'Trabajo actualizado.',requiresReload:false});
  }catch(cause){
   if(!current()||ticket!==readGeneration)return state;
   const error=failure('unavailable',true);report(error);throw error;
  }
 }

 async function updateTask(input){
  active();if(writing||state.status==='loading')throw failure('busy');
  if(state.requiresReload)throw failure('reload_required',true);
  if(!loaded)throw failure('not_loaded',true);
  let scope,patch,expected;
  try{
   if(!object(input)||Object.keys(input).some(key=>!['taskId','expectedRevision','patch'].includes(key))||!id(input.taskId)||!revision(input.expectedRevision))throw failure('validation');
   scope=hierarchy(state.data,input.taskId);
   if(!scope)throw failure('validation');
   if(scope.task.revision!==input.expectedRevision)throw failure('conflict',true);
   if(!object(input.patch)||Object.keys(input.patch).some(key=>!fields.includes(key)))throw failure('validation');
   patch=validateWorkTaskPatch(scope.task,input.patch);
   if(!object(patch)||Object.keys(patch).some(key=>!fields.includes(key)))throw failure('validation');
   expected={...Object.fromEntries(fields.map(field=>[field,scope.task[field]])),...patch};
   // A normalized no-op does not create a revision or issue a request.
   patch=Object.fromEntries(Object.entries(patch).filter(([field,value])=>value!==scope.task[field]));
   if(!Object.keys(patch).length)return emit({status:'idle',error:null,message:'Sin cambios.',requiresReload:false});
   if(scope.task.revision===2147483647)throw failure('unavailable',true);
  }catch(cause){
   const error=cause?.code==='conflict'?failure('conflict',true):cause?.code==='unavailable'?failure('unavailable',true):failure('validation');report(error);throw error;
  }
  const ticket=++writeGeneration;++readGeneration;writing=true;
  emit({status:'saving',error:null,message:'Guardando…'});
  let confirming=false;
  try{
   if(!current()||ticket!==writeGeneration)return state;
   const ack=await adapter.updateTask({taskId:scope.task.id,expectedRevision:scope.task.revision,patch:structuredClone(patch)});
   if(!current()||ticket!==writeGeneration)return state;
   confirming=true;
   if(!ackMatches(ack,scope.task,expected))throw failure('confirmation_unknown',true);
   const readTicket=++readGeneration,raw=await adapter.loadCore();
   if(!current()||ticket!==writeGeneration||readTicket!==readGeneration)return state;
   const data=canonicalData(raw),fresh=hierarchy(data,scope.task.id);
   if(!fresh||fresh.project.id!==scope.project.id||fresh.service.id!==scope.service.id||fresh.stage.id!==scope.stage.id||!ackMatches(fresh.task,scope.task,expected))throw failure('confirmation_unknown',true);
   loaded=true;return emit({status:'saved',data,error:null,message:'Guardado y confirmado.',requiresReload:false});
  }catch(cause){
   if(!current()||ticket!==writeGeneration)return state;
   const code=confirming?'confirmation_unknown':cause?.code==='conflict'?'conflict':'unavailable';
   const error=failure(code,true);report(error);throw error;
  }finally{writing=false;}
 }

 return Object.freeze({getState:()=>state,load,updateTask,
  subscribe(listener){active();if(typeof listener!=='function')throw failure('validation');listeners.add(listener);try{listener(state);}catch{}return ()=>listeners.delete(listener);},
  dispose(){if(disposed)return;disposed=true;loaded=false;++readGeneration;++writeGeneration;listeners.clear();state=freeze({status:'disposed',data:empty(),error:null,message:null,requiresReload:false});},
 });
}
