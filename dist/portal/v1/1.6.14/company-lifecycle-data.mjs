// Private phase-56 transport. Ordinary authenticated RPCs only; never change Auth identities.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const KNOWN_REJECTIONS=new Set(['42501','22023','23503','23505','23514','40P01','P0001','PT409','PT422','PGRST202']);
export class MergeTransportError extends Error{
 constructor(code,message,{attempted=false,confirmed=false}={}){super(message);this.name='MergeTransportError';this.code=code;this.notAttempted=!attempted;this.confirmedRejection=confirmed;this.uncertain=attempted&&!confirmed;this.denied=code==='42501';}
}
export function createCompanyLifecycleData(client,{waitForAuthorization}={}){
 if(typeof client?.rpc!=='function'||typeof client?.auth?.getUser!=='function')throw TypeError('Falta el cliente autenticado de CRM.');
 async function call(name,args,ownerId,current,{mutating=false}={}){
  if(typeof ownerId!=='string'||!UUID.test(ownerId)||typeof current!=='function')throw new MergeTransportError('context','Falta comprobar la sesión de CRM.');
  let attempted=false,closed=false,timer;const abort=new AbortController();
  const error=(code,message,confirmed=false)=>new MergeTransportError(code,message,{attempted,confirmed});
  const guard=()=>{if(closed||!current())throw error('stale','La sesión o la vista cambió. Vuelve a consultar.');};
  const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{closed=true;abort.abort();reject(error('timeout','La respuesta tardó demasiado. Consulta el estado antes de continuar.'));},mutating?45000:30000);});
  const own=async()=>{guard();const response=await Promise.race([client.auth.getUser(),deadline]);guard();if(response?.error||response?.data?.user?.id!==ownerId||response.data.user.is_anonymous!==false)throw error('42501','No se pudo confirmar tu sesión de CRM.');};
  try{
   await own();if(typeof waitForAuthorization==='function'&&await Promise.race([waitForAuthorization(ownerId,current),deadline])!==true)throw error('stale','La sesión se está actualizando. Vuelve a consultar.');guard();
   if(mutating)attempted=true;const request=client.rpc(name,args),response=await Promise.race([typeof request?.abortSignal==='function'?request.abortSignal(abort.signal):request,deadline]);guard();
   if(response?.error){const code=String(response.error.code||'rpc'),confirmed=KNOWN_REJECTIONS.has(code);throw error(code,code==='40001'?'La confirmación quedó pendiente. Conserva la referencia y consulta su estado.':code==='PT422'?'No se puede archivar mientras existan tareas pendientes, en curso o bloqueadas.':code==='PT409'?'Las fichas o el plan cambiaron. Vuelve a consultar el impacto.':code==='42501'?'La sesión o los permisos cambiaron. Comprueba el acceso.':code==='PGRST202'?'Esta función de CRM todavía no está instalada.':'El servidor rechazó o no pudo confirmar la operación. Consulta su estado.',confirmed);}
   await own();guard();return response.data;
  }catch(cause){if(cause instanceof MergeTransportError)throw cause;throw error('transport','No se pudo completar la comunicación. Consulta el estado antes de continuar.');}
  finally{clearTimeout(timer);}
 }
 const firms=new Set(['vision_accounts','legalkey','northreach','amplify','umber','smartketing']);
 const prefix='unara_v1_company_crm_lifecycle_';
 const ensure=(ok)=>{if(!ok)throw new MergeTransportError('contract','No se confirmó el alcance CRM.');};
 function context(scope){ensure(scope&&firms.has(scope.firmKey)&&UUID.test(scope.owner)&&typeof scope.fingerprint==='string'&&/^[a-f0-9]{64}$/.test(scope.fingerprint));return{p_firm_key:scope.firmKey,p_permission_fingerprint:scope.fingerprint};}
 async function read(method,firm,owner,current){
  ensure(firms.has(firm));const value=await call(prefix+method+'_v1',{p_firm_key:firm},owner,current);
  ensure(value?.schema_version===1&&value.owner_id===owner&&value.firm_key===firm&&/^[a-f0-9]{64}$/.test(value.permission_fingerprint));return value;
 }
 async function action(method,args,scope,current,mutating=false){
  const binding=context(scope);const value=await call(prefix+method+'_v1',{...args,...binding},scope.owner,current,{mutating});
  if(!(value?.owner_id===scope.owner&&value.firm_key===scope.firmKey&&value.permission_fingerprint===scope.fingerprint))throw new MergeTransportError('contract','No se confirmó el alcance del resultado CRM.',{attempted:mutating});
  const {firm_key,permission_fingerprint,...payload}=value;return payload;
 }
 const kind=k=>ensure(['client','person'].includes(k));const id=i=>ensure(typeof i==='string'&&UUID.test(i));
 const selection=x=>{kind(x.kind);ensure(Array.isArray(x.sourceIds)&&x.sourceIds.length>=2&&x.sourceIds.length<=10&&new Set(x.sourceIds).size===x.sourceIds.length);x.sourceIds.forEach(id);id(x.survivorId);ensure(x.sourceIds.includes(x.survivorId));return{p_kind:x.kind,p_source_ids:[...x.sourceIds],p_survivor_id:x.survivorId};};
 return Object.freeze({
  manifest:(firm,owner,current)=>read('manifest',firm,owner,current),
  directory:(firm,owner,current)=>read('directory',firm,owner,current),
  mergeRead:(firm,owner,current)=>read('merge_read',firm,owner,current),
  archiveRead:(firm,owner,current)=>read('merge_archive_read',firm,owner,current),
  async details(kindValue,recordId,scope,current){kind(kindValue);id(recordId);const binding=context(scope);const value=await call(prefix+'details_v1',{p_firm_key:binding.p_firm_key,p_kind:kindValue,p_id:recordId},scope.owner,current);ensure(value?.owner_id===scope.owner&&value.firm_key===scope.firmKey&&value.permission_fingerprint===scope.fingerprint&&value.record?.kind===kindValue&&value.record?.id===recordId);return value;},
  preview:(value,scope,current)=>action('merge_preview',selection(value),scope,current),
  prepare:(value,scope,current)=>{id(value.requestId);return action('merge_prepare',{...selection(value),p_request_id:value.requestId,p_snapshot_digest:value.snapshotDigest,p_resolutions:value.resolutions,p_reason:value.reason},scope,current,true);},
  confirm:(value,scope,current)=>{id(value.requestId);return action('merge_confirm',{p_request_id:value.requestId,p_plan_digest:value.planDigest},scope,current,true);},
  mergeStatus:(requestId,scope,current)=>{id(requestId);return action('merge_status',{p_request_id:requestId},scope,current);},
  archive:(value,scope,current)=>{id(value.requestId);kind(value.kind);id(value.id);ensure(typeof value.archived==='boolean'&&Number.isSafeInteger(value.canonicalRevision)&&value.canonicalRevision>0&&Number.isSafeInteger(value.archiveRevision)&&value.archiveRevision>=0&&/^[a-f0-9]{64}$/.test(value.scopeDigest));return action('archive_set',{p_request_id:value.requestId,p_kind:value.kind,p_id:value.id,p_expected_canonical_revision:value.canonicalRevision,p_expected_archive_revision:value.archiveRevision,p_expected_scope_digest:value.scopeDigest,p_archived:value.archived},scope,current,true);},
  archiveStatus:(requestId,scope,current)=>{id(requestId);return action('archive_status',{p_request_id:requestId},scope,current);}
 });
}
