// Private phase-56 transport. Ordinary authenticated RPCs only; never change Auth identities.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const KNOWN_REJECTIONS=new Set(['42501','22023','23503','23505','23514','40P01','P0001','PT409','PGRST202']);
export class MergeTransportError extends Error{
 constructor(code,message,{attempted=false,confirmed=false}={}){super(message);this.name='MergeTransportError';this.code=code;this.notAttempted=!attempted;this.confirmedRejection=confirmed;this.uncertain=attempted&&!confirmed;this.denied=code==='42501';}
}
export function createMergeTransport(client,{waitForAuthorization}={}){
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
   if(response?.error){const code=String(response.error.code||'rpc'),confirmed=KNOWN_REJECTIONS.has(code);throw error(code,code==='40001'?'La confirmación quedó pendiente. Conserva la referencia y consulta su estado.':code==='PT409'?'Las fichas o el plan cambiaron. Vuelve a consultar el impacto.':code==='42501'?'La sesión o los permisos cambiaron. Comprueba el acceso.':code==='PGRST202'?'Esta función de CRM todavía no está instalada.':'El servidor rechazó o no pudo confirmar la operación. Consulta su estado.',confirmed);}
   await own();guard();return response.data;
  }catch(cause){if(cause instanceof MergeTransportError)throw cause;throw error('transport','No se pudo completar la comunicación. Consulta el estado antes de continuar.');}
  finally{clearTimeout(timer);}
 }
 return Object.freeze({
  capabilities:(owner,current)=>call('unara_v1_crm_merge_capabilities',{},owner,current),
  read:(owner,current)=>call('unara_v1_crm_read_v2',{},owner,current),
  preview:(selection,owner,current)=>call('unara_v1_crm_merge_preview',{p_kind:selection.kind,p_source_ids:selection.sourceIds,p_survivor_id:selection.survivorId},owner,current),
  prepare:(intent,owner,current)=>call('unara_v1_crm_merge_prepare',{p_request_id:intent.requestId,p_kind:intent.kind,p_source_ids:intent.sourceIds,p_survivor_id:intent.survivorId,p_snapshot_digest:intent.snapshotDigest,p_resolutions:intent.resolutions,p_reason:intent.reason},owner,current,{mutating:true}),
  confirm:(plan,owner,current)=>call('unara_v1_crm_merge_confirm',{p_request_id:plan.request_id,p_plan_digest:plan.plan_digest},owner,current,{mutating:true}),
  status:(reference,owner,current)=>call('unara_v1_crm_merge_status',{p_request_id:reference.request_id},owner,current)
 });
}
