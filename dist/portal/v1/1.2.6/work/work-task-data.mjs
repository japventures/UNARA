import {STATUSES} from './model.mjs';
import {validateWorkTaskPatch} from './work-index.mjs';

const TABLE='unara_v1_tasks';
const FIELDS='id,stage_id,title,position,status,due_on,assignee_label,revision';
const MAX_REVISION=2147483647;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const messages={validation:'Revisa el estado, fecha y responsable de la tarea.',conflict:'La tarea cambió. Actualiza antes de guardar.',unavailable:'No se pudo confirmar la operación. Actualiza antes de volver a editar.',confirmation_unknown:'No se pudo confirmar el guardado de la tarea. Actualiza antes de volver a editar.'};
function failure(code){const error=new Error(messages[code]);error.code=code;error.requiresReload=code!=='validation';return error;}
function calendar(value){if(value===null)return true;if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const day=new Date(value+'T00:00:00Z');return !Number.isNaN(day.valueOf())&&day.getUTCFullYear()>0&&day.toISOString().slice(0,10)===value;}
function acknowledgement(raw,taskId,expectedRevision,patch){
 if(!object(raw)||raw.id!==taskId||!UUID.test(raw.stage_id)||typeof raw.title!=='string'||!raw.title.trim()||raw.title.length>500||!Number.isSafeInteger(raw.position)||raw.position<0||!Object.hasOwn(STATUSES,raw.status)||!calendar(raw.due_on)||!(raw.assignee_label===null||typeof raw.assignee_label==='string'&&raw.assignee_label.trim()&&raw.assignee_label.length<=240)||raw.revision!==expectedRevision+1||Object.entries(patch).some(([field,value])=>raw[field]!==value))throw failure('confirmation_unknown');
 return Object.freeze(Object.fromEntries(FIELDS.split(',').map(field=>[field,raw[field]])));
}

/** Ordinary existing-table adapter, not an authorization layer or migration.
 * The host retains the published api.load() for core reads and the existing
 * verified Auth/MFA/Admin lifecycle. One UPDATE includes all task changes and
 * revision CAS; the Work controller then confirms by its own normal re-read.
 */
export function createWorkTaskData(client,{isCurrent=()=>true}={}){
 if(typeof client?.from!=='function'||typeof isCurrent!=='function')throw failure('validation');
 const current=()=>{try{return isCurrent()===true;}catch{return false;}};
 return Object.freeze({async updateTask(input){
  if(!current())throw failure('unavailable');let patch;
  try{
   if(!object(input)||Object.keys(input).some(key=>!['taskId','expectedRevision','patch'].includes(key))||typeof input.taskId!=='string'||!UUID.test(input.taskId)||!Number.isSafeInteger(input.expectedRevision)||input.expectedRevision<1||input.expectedRevision>=MAX_REVISION)throw failure('validation');
   patch=validateWorkTaskPatch({id:input.taskId},input.patch);
   if(!Object.keys(patch).length||Object.hasOwn(patch,'due_on')&&!calendar(patch.due_on))throw failure('validation');
  }catch{throw failure('validation');}
  if(!current())throw failure('unavailable');let result;
  try{result=await client.from(TABLE).update({...patch,revision:input.expectedRevision+1}).eq('id',input.taskId).eq('revision',input.expectedRevision).select(FIELDS).maybeSingle();}
  catch{throw failure('unavailable');}
  if(!current())throw failure('confirmation_unknown');
  if(!object(result)||result.error)throw failure('unavailable');
  if(result.data===null)throw failure('conflict');
  return acknowledgement(result.data,input.taskId,input.expectedRevision,patch);
 }});
}
