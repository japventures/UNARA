/** PRIVATE adapter for the reviewed canonical project RPC contract. This
 * source is not activated until the exact migration and host wiring are
 * accepted. Ordinary authenticated Supabase client only. No legacy fallback.
 */
import {canonicalProjectWireArgs,validateCanonicalProjectReceipt,validateCanonicalProjectRequestStatus} from './project-canonical-adapter.mjs?v=1.3.12.3';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const id=v=>typeof v==='string'&&UUID.test(v);
// PT409 is the reviewed application CAS rejection. A bare 40001 stays
// unconfirmed until the exact server retry/transaction outcome is known.
const DEFINITE=new Set(['42501','PT409','22023','23503','23505','23514','40P01','PGRST202']);
function failure(code,copy,{attempted=false,confirmed=false}={}){
 const error=Error(copy);error.code=code;error.denied=code==='42501';error.notInstalled=code==='PGRST202'||code==='not_installed';error.notAttempted=!attempted;error.confirmedRejection=confirmed;error.unconfirmed=attempted&&!confirmed;return error;
}
const copyFor=code=>code==='23505'?'Ya existe un registro con esos datos. Revisa el nombre o el correo antes de guardar.':code==='42501'?'No se pudo confirmar el acceso de administración.':code==='PT409'?'El proyecto, cliente, contacto o vínculo cambió. Actualiza antes de continuar.':code==='40001'?'No se pudo confirmar el cambio. Conserva la referencia y actualiza antes de continuar.':code==='PGRST202'?'La gestión canónica de proyectos todavía no está instalada.':'No se pudo confirmar la operación. Actualiza antes de volver a intentar.';
export function createCanonicalProjectData(client,{isInstalled,waitForAuthorization}={}){
 if(typeof client?.rpc!=='function'||typeof client?.auth?.getUser!=='function'||typeof isInstalled!=='function')throw TypeError('Falta la conexión o confirmación del módulo canónico.');
 async function call(kind,intent,owner,current){
  if(!id(owner)||typeof current!=='function'||intent?.owner_id!==owner)throw failure('invalid','La solicitud no pertenece a esta cuenta.');
  // Validates that the exact immutable intent originated in the pure adapter.
  const args=canonicalProjectWireArgs(intent);
  const mutating=kind==='save';let attempted=false,closed=false,timer;
  const abort=new AbortController();
  const guard=()=>{if(closed||current()!==true)throw failure('stale','La sesión o el contexto cambió. Consulta antes de continuar.',{attempted});};
  const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{closed=true;abort.abort();reject(failure('timeout','La consulta tardó demasiado. Conserva la referencia y actualiza antes de continuar.',{attempted}));},45000);});
  const own=async()=>{guard();const r=await Promise.race([client.auth.getUser(),deadline]);guard();if(r?.error||r?.data?.user?.id!==owner||r.data.user.is_anonymous!==false)throw failure('42501','No se pudo confirmar tu identidad.',{attempted});};
  try{
   guard();
   // An explicit host-supplied installation check is required; no speculative
   // calls to a missing RPC and no fallback to a legacy raw project writer.
   if(isInstalled(owner)!==true)throw failure('not_installed','La gestión canónica de proyectos no está habilitada.');
   await own();
   if(typeof waitForAuthorization==='function'&&await Promise.race([waitForAuthorization(owner,current),deadline])!==true)throw failure('stale','La sesión está cambiando. Vuelve a consultar.');
   guard();if(isInstalled(owner)!==true)throw failure('not_installed','La gestión canónica de proyectos no está habilitada.');
   if(mutating)attempted=true;
   const query=kind==='save'?client.rpc('unara_v1_crm_project_save_v2',args):client.rpc('unara_v1_crm_project_request_status_v2',{p_request_id:intent.request_id});
   const r=await Promise.race([typeof query?.abortSignal==='function'?query.abortSignal(abort.signal):query,deadline]);guard();
   if(r?.error){const code=r.error.code||'read';throw failure(code,copyFor(code),{attempted,confirmed:mutating&&DEFINITE.has(code)});}
   await own();guard();
   // A malformed acknowledgement after dispatch is an UNKNOWN outcome, not
   // a pre-dispatch error. Preserve the exact request in the host journal.
   try{return kind==='save'?validateCanonicalProjectReceipt(r.data,intent):validateCanonicalProjectRequestStatus(r.data,intent);}
   catch{throw failure('read','La respuesta no quedó confirmada. Conserva la referencia y vuelve a consultar.',{attempted});}
  }finally{clearTimeout(timer);}
 }
 return Object.freeze({save:(intent,owner,current)=>call('save',intent,owner,current),status:(intent,owner,current)=>call('status',intent,owner,current)});
}
